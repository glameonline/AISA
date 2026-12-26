import { z } from "zod";
import { asUser, sys, type Sql, type Tx } from "./db";
import { publicId, sha256 } from "./crypto";
import { AppError, bad, forbidden, notFound } from "./errors";
import { isBrand, isCreator, type Viewer } from "./auth";
import { offerAction, type OfferAction, type Side } from "./machines";
import { calculateFees, CURRENCIES, money } from "./money";
import { ratesFor, snapshotFees } from "./fees";
import { conversationFor, systemMessage } from "./chat";
import { notifyAdmin, notifyOrg, syncSheet } from "./notify";
import { audit } from "./audit";

const minor = z.number().int().nonnegative().max(1e9);
export const termsSchema = z.object({
  currency: z.enum(CURRENCIES), priceMinor: minor.positive("Enter a price."), travelMinor: minor.default(0), licenceMinor: minor.default(0), exclusivityMinor: minor.default(0),
  deliverables: z.string().trim().min(3, "Describe what will be delivered.").max(3000), dueDate: z.iso.date().nullish(), usageRights: z.string().trim().max(1000).default(""), exclusivity: z.string().trim().max(1000).default(""),
  revisions: z.number().int().min(0).max(20).default(1), message: z.string().trim().max(1000).default(""), expiresInDays: z.number().int().min(1).max(30).default(7),
});
export type Terms = z.output<typeof termsSchema>;
export const subtotal = (o: { price_minor: number; travel_minor: number; licence_minor: number; exclusivity_minor: number }) => o.price_minor + o.travel_minor + o.licence_minor + o.exclusivity_minor;
const hashTerms = (dealId: string, version: number, t: Terms) => sha256(JSON.stringify([dealId, version, t.currency, t.priceMinor, t.travelMinor, t.licenceMinor, t.exclusivityMinor, t.deliverables, t.dueDate ?? null, t.usageRights, t.exclusivity, t.revisions]));

async function addOffer(sql: Tx, dealId: string, side: Side, userId: string, t: Terms, msg = true) {
  if (t.dueDate && t.dueDate < new Date().toISOString().slice(0, 10)) throw bad("Choose a delivery date in the future.");
  const [{ v }] = await sql`select coalesce(max(version), 0) + 1 as v from offers where deal_id = ${dealId}`;
  const [o] = await sql`insert into offers (deal_id, version, made_by, user_id, currency, price_minor, travel_minor, licence_minor, exclusivity_minor, deliverables, due_date, usage_rights, exclusivity, revisions, message, terms_hash, expires_at)
    values (${dealId}, ${v}, ${side}, ${userId}, ${t.currency}, ${t.priceMinor}, ${t.travelMinor}, ${t.licenceMinor}, ${t.exclusivityMinor}, ${t.deliverables}, ${t.dueDate ?? null}, ${t.usageRights}, ${t.exclusivity}, ${t.revisions}, ${t.message}, ${hashTerms(dealId, v, t)}, now() + make_interval(days => ${t.expiresInDays})) returning *`;
  await sql`update deals set updated_at = now() where id = ${dealId}`;
  if (msg) {
    const [d] = await sql`select brand_org_id, creator_id, campaign_id from deals where id = ${dealId}`;
    const c = await conversationFor(sql, d.brand_org_id, d.creator_id, d.campaign_id);
    if (c.blocked_by) throw new AppError(403, "blocked", "This conversation is closed, so offers cannot be sent.");
    await systemMessage(sql, c.id, `${side === "brand" ? "The brand" : "The creator"} sent ${v === 1 ? "an offer" : `offer ${v}`}: ${money(subtotal(o as never), t.currency)}`, o.id);
  }
  return o;
}
/** Which side of a deal this person is on, using only accounts they belong to. */
export async function dealSide(v: Viewer, dealId: string, sql: Sql = sys) {
  const [d] = await sql`select d.*, c.org_id as creator_org_id, c.display_name, c.slug, o.name as brand_name from deals d join creators c on c.id = d.creator_id join orgs o on o.id = d.brand_org_id where d.id = ${dealId}`;
  const side: Side | null = !d || !v.org ? null : d.brand_org_id === v.org.id ? "brand" : d.creator_org_id === v.org.id ? "creator" : null;
  if (!side) throw notFound("That deal");
  return { deal: d, side };
}

/** First offer. Brands offer to a creator; creators propose to a brand they have applied to, or bring their own client. */
export async function openDeal(v: Viewer, i: { creatorId?: string; campaignId?: string | null; brandPublicId?: string; terms: Terms }) {
  const side: Side = isBrand(v.org) ? "brand" : isCreator(v.org) ? "creator" : (() => { throw forbidden(); })();
  let brandOrg: string, creatorId: string, origin: "marketplace" | "creator" = "marketplace";
  if (side === "brand") {
    brandOrg = v.org!.id;
    const [c] = await sys`select id, org_id, claim from creators where id = ${i.creatorId ?? null} and status = 'approved'`;
    if (!c) throw notFound("That creator");
    if (!c.org_id || c.claim === "unclaimed") throw bad("This profile has not been claimed by its creator yet, so it cannot be booked.", "unclaimed");
    if (c.org_id === brandOrg || v.orgs.some((o) => o.id === c.org_id)) throw bad("You cannot book your own creator account.");
    creatorId = c.id;
    if (i.campaignId && !(await sys`select 1 from campaigns where id = ${i.campaignId} and org_id = ${brandOrg}`).length) throw notFound("That campaign");
  } else {
    creatorId = v.org!.creatorId!;
    if (i.campaignId) {
      const [a] = await sys`select c.org_id from campaign_creators a join campaigns c on c.id = a.campaign_id where a.campaign_id = ${i.campaignId} and a.creator_id = ${creatorId} and a.status in ('pending','shortlisted','accepted')`;
      if (!a) throw bad("Apply to the campaign first.");
      brandOrg = a.org_id;
    } else {
      const [b] = await sys`select id from orgs where public_id = ${i.brandPublicId?.toUpperCase() ?? ""} and kind in ('brand','agency') and status = 'active'`;
      if (!b) throw bad("We could not find that brand ID. Ask the brand for the ID shown in their settings.", "no_brand");
      brandOrg = b.id;
      // The lower fee is for clients a creator brings, so it stops applying once the pair have met on the marketplace.
      const [met] = await sys`select exists (select 1 from deals where brand_org_id = ${brandOrg} and creator_id = ${creatorId} and origin = 'marketplace') or exists (select 1 from campaign_creators a join campaigns c on c.id = a.campaign_id where c.org_id = ${brandOrg} and a.creator_id = ${creatorId}) as yes`;
      origin = met.yes ? "marketplace" : "creator";
    }
    if (v.orgs.some((o) => o.id === brandOrg)) throw bad("You cannot make a deal with your own account.");
  }
  const id = await sys.begin(async (sql) => {
    const [open] = await sql`select id from deals where brand_org_id = ${brandOrg} and creator_id = ${creatorId} and campaign_id is not distinct from ${i.campaignId ?? null} and status = 'negotiating'`;
    if (open) throw new AppError(409, "deal_open", "You are already negotiating with this account. Open that deal to change the offer.", { dealId: open.id });
    const [d] = await sql`insert into deals (public_id, brand_org_id, creator_id, campaign_id, origin) values (${publicId("DL")}, ${brandOrg}, ${creatorId}, ${i.campaignId ?? null}, ${origin}) returning id`;
    await addOffer(sql, d.id, side, v.userId, i.terms);
    return d.id as string;
  });
  const { deal } = await dealSide(v, id);
  await notifyOrg(side === "brand" ? deal.creator_org_id : brandOrg, { category: "offer", priority: "high", title: `New offer from ${side === "brand" ? deal.brand_name : deal.display_name}`, body: money(i.terms.priceMinor, i.terms.currency), link: `/deals/${id}` });
  return id;
}

export async function respond(v: Viewer, dealId: string, action: OfferAction, seenHash: string, counter?: Terms): Promise<{ bookingId?: string }> {
  const { deal, side } = await dealSide(v, dealId);
  let expired = false;
  const res = await sys.begin(async (sql) => {
    await sql`select 1 from deals where id = ${dealId} for update`;
    const [o] = await sql`select * from offers where deal_id = ${dealId} order by version desc limit 1`;
    const check = offerAction({ status: o.status, madeBy: o.made_by, expiresAt: o.expires_at, termsHash: o.terms_hash }, side, action, seenHash);
    if (!check.ok) {
      if (check.code === "offer_expired") { expired = true; await sql`update offers set status = 'expired', decided_at = now() where id = ${o.id}`; return { error: check }; }
      throw new AppError(409, check.code, check.message);
    }
    if (action === "counter") {
      if (!counter) throw bad("Enter your new terms.");
      if (counter.currency !== o.currency) throw bad("Keep the same currency as the first offer.");
      await sql`update offers set status = 'countered', decided_at = now() where id = ${o.id}`;
      await addOffer(sql, dealId, side, v.userId, counter);
      return {};
    }
    const status = { accept: "accepted", decline: "declined", withdraw: "withdrawn" }[action];
    await sql`update offers set status = ${status}, decided_at = now() where id = ${o.id}`;
    if (action !== "accept") {
      await sql`update deals set status = ${action === "decline" ? "declined" : "withdrawn"}, updated_at = now() where id = ${dealId}`;
      const c = await conversationFor(sql, deal.brand_org_id, deal.creator_id, deal.campaign_id);
      await systemMessage(sql, c.id, action === "decline" ? "The offer was declined." : "The offer was withdrawn.");
      return {};
    }
    return { bookingId: await createBooking(sql, deal, o, null) };
  });
  if (expired) throw new AppError(409, "offer_expired", "This offer has expired. Send a new one to continue.");
  await audit("user", v.userId, `offer.${action}`, dealId);
  const other = side === "brand" ? deal.creator_org_id : deal.brand_org_id, me = side === "brand" ? deal.brand_name : deal.display_name;
  const title = { accept: `${me} accepted your offer`, decline: `${me} declined your offer`, counter: `${me} sent a counter-offer`, withdraw: `${me} withdrew their offer` }[action];
  await notifyOrg(other, { category: "offer", priority: "high", title, link: res.bookingId ? `/bookings/${res.bookingId}` : `/deals/${dealId}` });
  return { bookingId: res.bookingId };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function createBooking(sql: Tx, deal: any, o: any, creatorSignedAt: Date | null) {
  const total = subtotal(o), fee = await snapshotFees(sql, deal.brand_org_id, deal.origin, total, o.currency);
  const contract = { deal: deal.public_id, brand: deal.brand_name, creator: deal.display_name, currency: o.currency, priceMinor: o.price_minor, travelMinor: o.travel_minor, licenceMinor: o.licence_minor, exclusivityMinor: o.exclusivity_minor, brandTotalMinor: fee.fees.brandTotal, creatorNetMinor: fee.fees.creatorNet,
    deliverables: o.deliverables, dueDate: o.due_date, usageRights: o.usage_rights, exclusivity: o.exclusivity, revisions: o.revisions, disclosure: "The creator must clearly label the content as advertising, following the rules of the platform and of the countries it targets.", termsVersion: "draft-1", termsHash: o.terms_hash };
  const pid = publicId("BK");
  const [org] = await sql`select is_demo from orgs where id = ${deal.brand_org_id}`;
  const [b] = await sql`insert into bookings (public_id, deal_id, offer_id, brand_org_id, creator_id, campaign_id, fee_id, contract, contract_hash, due_date, creator_signed_at, is_demo)
    values (${pid}, ${deal.id}, ${o.id}, ${deal.brand_org_id}, ${deal.creator_id}, ${deal.campaign_id}, ${fee.id}, ${sql.json(contract)}, ${sha256(JSON.stringify(contract))}, ${o.due_date}, ${creatorSignedAt}, ${org.is_demo}) returning id`;
  await sql`update deals set status = 'agreed', updated_at = now() where id = ${deal.id}`;
  if (deal.campaign_id) await sql`update campaign_creators set status = 'accepted' where campaign_id = ${deal.campaign_id} and creator_id = ${deal.creator_id}`;
  await sql`insert into booking_events (booking_id, actor, to_state, note) values (${b.id}, 'system', 'awaiting_contract', 'Offer accepted')`;
  const c = await conversationFor(sql, deal.brand_org_id, deal.creator_id, deal.campaign_id);
  await systemMessage(sql, c.id, `Offer accepted. Booking ${pid} is ready to sign.`);
  await notifyAdmin({ category: "booking_created", title: `New booking ${pid}`, body: `${deal.brand_name} and ${deal.display_name}, ${money(total, o.currency)}`, link: `/admin/bookings/${b.id}`, dedupe: `booking:${b.id}`, sql });
  await syncSheet("Bookings", b.id, sql);
  return b.id as string;
}

/** A creator who switched on instant booking has already agreed to the published package terms. */
export async function instantBook(v: Viewer, packageId: string, dueDate: string | null) {
  if (!isBrand(v.org)) throw forbidden("Switch to a brand account to book.");
  const [p] = await sys`select k.*, c.org_id, c.instant_book, c.status, c.availability, c.display_name, c.id as cid from packages k join creators c on c.id = k.creator_id where k.id = ${packageId} and k.active`;
  if (!p || p.status !== "approved" || !p.org_id) throw notFound("That package");
  if (!p.instant_book || p.price_type !== "fixed" || !p.price_minor) throw bad("This package needs an offer first.");
  if (p.availability === "unavailable") throw bad("This creator is not taking bookings right now.");
  if (v.orgs.some((o) => o.id === p.org_id)) throw bad("You cannot book your own creator account.");
  const min = new Date(Date.now() + p.delivery_days * 86_400_000).toISOString().slice(0, 10);
  const due = dueDate ?? min;
  if (due < min) throw bad(`This creator needs at least ${p.delivery_days} days.`);
  if ((await sys`select 1 from unavailable_dates where creator_id = ${p.cid} and ${due}::date between starts and ends`).length) throw bad("The creator is away on that date. Choose another.");
  return sys.begin(async (sql) => {
    const [d] = await sql`insert into deals (public_id, brand_org_id, creator_id) values (${publicId("DL")}, ${v.org!.id}, ${p.cid}) returning *`;
    const o = await addOffer(sql, d.id, "creator", v.userId, { currency: p.currency, priceMinor: p.price_minor, travelMinor: 0, licenceMinor: 0, exclusivityMinor: 0, deliverables: `${p.title}. ${p.description}`.trim(), dueDate: due, usageRights: p.usage_rights, exclusivity: "", revisions: p.revisions, message: "Instant booking", expiresInDays: 1 }, false);
    await sql`update offers set status = 'accepted', decided_at = now() where id = ${o.id}`;
    const id = await createBooking(sql, { ...d, brand_name: v.org!.name, display_name: p.display_name }, o, new Date());
    await notifyOrg(p.org_id, { category: "offer", priority: "high", title: `${v.org!.name} booked ${p.title}`, link: `/bookings/${id}`, sql });
    return id;
  });
}

export async function viewDeal(v: Viewer, dealId: string) {
  const { deal, side } = await dealSide(v, dealId);
  const offers = await asUser({ userId: v.userId, orgId: v.org!.id }, (sql) => sql`select id, version, made_by, currency, price_minor, travel_minor, licence_minor, exclusivity_minor, deliverables, due_date, usage_rights, exclusivity, revisions, message, terms_hash, status, expires_at, created_at from offers where deal_id = ${dealId} order by version desc`);
  const last = offers[0], r = await ratesFor(deal.brand_org_id, deal.origin), fees = calculateFees(subtotal(last as never), r);
  const [b] = await sys`select id from bookings where deal_id = ${dealId}`;
  const [priv] = side === "creator" ? await asUser({ userId: v.userId, orgId: v.org!.id }, (sql) => sql`select min_acceptable_minor from creator_private where creator_id = ${deal.creator_id}`) : [];
  const [conv] = await sys`select id from conversations where brand_org_id = ${deal.brand_org_id} and creator_id = ${deal.creator_id} and campaign_id is not distinct from ${deal.campaign_id}`;
  return { deal, side, offers, bookingId: (b?.id ?? null) as string | null, conversationId: (conv?.id ?? null) as string | null, rates: r,
    // each side sees only its own fee
    brandTotal: side === "brand" ? fees.brandTotal : null, brandFee: side === "brand" ? fees.brandFee : null, creatorNet: side === "creator" ? fees.creatorNet : null, creatorFee: side === "creator" ? fees.creatorFee : null, belowMinimum: !!priv && priv.min_acceptable_minor > last.price_minor };
}
export const expireOffers = async () => {
  const rows = await sys`update offers set status = 'expired', decided_at = now() where status = 'open' and expires_at <= now() returning deal_id`;
  for (const r of rows) await sys`update deals set status = 'expired', updated_at = now() where id = ${r.deal_id} and status = 'negotiating'`;
  return rows.length;
};
