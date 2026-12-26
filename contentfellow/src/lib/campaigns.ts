import { z } from "zod";
import { asUser, sys, type Who } from "./db";
import { publicId } from "./crypto";
import { categories, flags, fx, nicheMap, settings, toGbp } from "./config";
import { countKeyword, nicheAffinity, normalise } from "./classify";
import { FORMATS, MILE, PLATFORMS } from "./units";
import { CURRENCIES } from "./money";
import { isDemo } from "./env";
import { bad, notFound } from "./errors";
import { notifyAdmin, notifyOrg, syncSheet } from "./notify";
import { audit } from "./audit";
import { midSentence } from "./matching";

export const OBJECTIVES: Record<string, string> = { awareness: "Get noticed", visits: "Bring people in", sales: "Sell more", content: "Get content to use", launch: "Launch something new" };
export const campaignSchema = z.object({
  title: z.string().trim().min(5, "Give your campaign a title of at least 5 characters.").max(120), summary: z.string().trim().max(2000).default(""), product: z.string().trim().max(200).default(""),
  objective: z.enum(Object.keys(OBJECTIVES) as [string, ...string[]]).default("awareness"), businessId: z.uuid().nullish(), industry: z.string().max(40).nullish(), niches: z.array(z.string().max(40)).max(6).default([]),
  mode: z.enum(["onsite", "remote", "hybrid"]), visibility: z.enum(["public", "private", "invite"]).default("public"), pricing: z.enum(["fixed", "quote", "affiliate"]).default("fixed"), recurring: z.boolean().default(false),
  platforms: z.array(z.enum(PLATFORMS)).max(8).default([]), formats: z.array(z.enum(Object.keys(FORMATS) as [string, ...string[]])).max(8).default([]),
  deliverables: z.string().trim().min(3, "Say what you would like creators to make.").max(2000), usageRights: z.string().trim().max(500).default(""), exclusivity: z.string().trim().max(500).default(""),
  targetCountries: z.array(z.string().length(2)).max(20).default([]), targetAudience: z.string().trim().max(300).default(""), currency: z.enum(CURRENCIES).default("GBP"),
  totalBudgetMinor: z.number().int().positive("Enter your total budget.").max(1e9), payMinMinor: z.number().int().nonnegative(), payMaxMinor: z.number().int().positive(), creatorsWanted: z.number().int().min(1).max(500).default(1),
  deadline: z.iso.date().nullish(), placeId: z.number().int().nullish(), submit: z.boolean().default(false),
}).refine((c) => c.payMaxMinor >= c.payMinMinor, { message: "The highest payment must be at least the lowest.", path: ["payMaxMinor"] })
  .refine((c) => c.payMinMinor * c.creatorsWanted <= c.totalBudgetMinor, { message: "Your total budget does not cover the lowest payment for every creator.", path: ["totalBudgetMinor"] });
export type CampaignInput = z.output<typeof campaignSchema>;

export async function saveCampaign(who: Who & { orgId: string; userId: string }, i: CampaignInput, id?: string) {
  if (i.deadline && i.deadline < new Date().toISOString().slice(0, 10)) throw bad("Choose a deadline in the future.");
  const all = await nicheMap();
  const cfg = await settings();
  const risky = cfg.restricted.filter((w) => countKeyword(normalise(`${i.title} ${i.summary} ${i.product} ${i.deliverables}`), w) > 0);
  const [org] = await sys`select name, country_code, is_demo from orgs where id = ${who.orgId}`;
  const row = { title: i.title, summary: i.summary, product: i.product, objective: i.objective, business_id: i.businessId ?? null, industry: i.industry ?? null, niches: i.niches.filter((n) => all.has(n)), mode: i.mode, visibility: i.visibility, pricing: i.pricing, recurring: i.recurring,
    platforms: i.platforms, formats: i.formats, deliverables: i.deliverables, usage_rights: i.usageRights, exclusivity: i.exclusivity, target_countries: i.targetCountries, target_audience: i.targetAudience, currency: i.currency,
    total_budget_minor: i.totalBudgetMinor, pay_min_minor: i.payMinMinor, pay_max_minor: i.payMaxMinor, creators_wanted: i.creatorsWanted, deadline: i.deadline ?? null, place_id: i.placeId ?? null, status: i.submit ? "pending" : "draft" };
  const saved = await asUser(who, async (sql) => {
    if (i.businessId && !(await sql`select 1 from businesses where id = ${i.businessId}`).length) throw notFound("That business");
    const [c] = id ? await sql`update campaigns set ${sql(row)} where id = ${id} returning id, public_id` : await sql`insert into campaigns ${sql({ ...row, org_id: who.orgId, public_id: publicId("CA"), is_demo: org.is_demo })} returning id, public_id`;
    if (!c) throw notFound("That campaign");
    await sql`update campaigns c set country_code = coalesce(p.country_code, ${org.country_code}), geog = coalesce((select geog from businesses where id = c.business_id), p.geog) from (select 1) x left join places p on p.id = ${i.placeId ?? null} where c.id = ${c.id}`;
    return c as unknown as { id: string; public_id: string };
  });
  if (i.submit) {
    await notifyAdmin({ category: "new_campaign", priority: risky.length ? "high" : "normal", title: `New campaign to review: ${i.title}`, body: `${org.name}${risky.length ? `. Mentions restricted topics: ${risky.join(", ")}` : ""}`, link: "/admin/campaigns" });
    await syncSheet("Campaign status", saved.id);
  }
  return saved;
}
/** Moderation. Only live campaigns are visible to creators. */
export async function moderateCampaign(staffId: string, id: string, approve: boolean, note: string) {
  const [c] = await sys`update campaigns set status = ${approve ? "live" : "rejected"}, published_at = case when ${approve} then now() end where id = ${id} and status = 'pending' returning org_id, title`;
  if (!c) throw notFound("That campaign");
  await audit("staff", staffId, approve ? "campaign.approved" : "campaign.rejected", id, { note });
  await notifyOrg(c.org_id, { category: "campaign", title: approve ? `Your campaign is live: ${c.title}` : `Your campaign needs changes: ${c.title}`, body: note || (approve ? "Creators can now find it and apply." : "Edit it and send it again."), link: `/brand/campaigns/${id}` });
  await syncSheet("Campaign status", id);
}

const list = z.string().transform((s) => s.split(",").filter(Boolean).slice(0, 10));
const n0 = z.coerce.number().nonnegative();
export const listingSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(), lon: z.coerce.number().min(-180).max(180).optional(), miles: n0.max(12_500).optional(), country: z.string().length(2).toUpperCase().optional(), bbox: z.string().regex(/^-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+$/).optional(),
  niches: list.optional(), platforms: list.optional(), mode: z.enum(["onsite", "remote", "hybrid"]).optional(), minPay: n0.optional(), currency: z.enum(CURRENCIES).default("GBP"), pricing: z.enum(["fixed", "quote", "affiliate"]).optional(), offset: n0.default(0), limit: n0.max(48).default(12), sort: z.enum(["match", "pay", "distance", "deadline", "new"]).default("match"),
});
export interface CampaignCard { id: string; publicId: string; title: string; summary: string; brand: string; brandVerified: boolean; industry: string | null; niches: { slug: string; label: string }[]; mode: string; pricing: string; platforms: string[]; formats: string[]; deliverables: string; usageRights: string; exclusivity: string; payMinMinor: number; payMaxMinor: number; currency: string; creatorsWanted: number; deadline: string | null; city: string | null; countryCode: string | null; lat: number | null; lon: number | null; distanceMiles: number | null; isDemo: boolean; mine: boolean; recurring: boolean; targetAudience: string; score: number; reason: string; saved: boolean; applied: string | null }

/** Sponsorship opportunities, optionally ranked for one creator. */
export async function searchCampaigns(q: z.output<typeof listingSchema>, who: Who | null, creatorId: string | null, onlyId?: string) {
  const [all, rates, cats] = await Promise.all([nicheMap(), fx(), categories()]);
  const label = new Map(cats.filter((c) => c.kind === "niche").map((c) => [c.slug, c.label]));
  const box = q.bbox?.split(",").map(Number);
  const { rows, me } = await asUser(who, async (sql) => {
    const [me] = creatorId ? await sql`select c.*, st_y(c.geog::geometry) as lat, st_x(c.geog::geometry) as lon, (select array_agg(niche order by is_primary desc, confidence desc) from creator_niches where creator_id = c.id) as niches, (select array_agg(platform) from channels where creator_id = c.id) as platforms from creators c where id = ${creatorId}` : [];
    const lat = q.lat ?? me?.lat, lon = q.lon ?? me?.lon;
    const pt = lat != null && lon != null ? sql`st_setsrid(st_makepoint(${lon}, ${lat}), 4326)::geography` : null;
    const rows = await sql`select l.*, st_y(l.geog::geometry) as lat, st_x(l.geog::geometry) as lon, ${pt ? sql`st_distance(l.geog, ${pt})` : sql`null::float8`} as dist,
        ${creatorId ? sql`exists (select 1 from saved_campaigns s where s.campaign_id = l.id and s.creator_id = ${creatorId})` : sql`false`} as saved,
        ${creatorId ? sql`(select status from campaign_creators a where a.campaign_id = l.id and a.creator_id = ${creatorId})` : sql`null::text`} as applied
      from campaign_listings l where l.is_demo = ${isDemo} ${onlyId ? sql`and l.id = ${onlyId}` : sql``}
      ${pt && q.miles ? sql`and (l.mode = 'remote' or st_dwithin(l.geog, ${pt}, ${q.miles * MILE}))` : sql``}
      ${box ? sql`and l.geog::geometry && st_makeenvelope(${box[0]}, ${box[1]}, ${box[2]}, ${box[3]}, 4326)` : sql``}
      ${q.country ? sql`and l.country_code = ${q.country}` : sql``} ${q.niches?.length ? sql`and l.niches && ${q.niches}` : sql``} ${q.platforms?.length ? sql`and l.platforms && ${q.platforms}` : sql``}
      ${q.mode ? sql`and l.mode = ${q.mode}` : sql``} ${q.pricing ? sql`and l.pricing = ${q.pricing}` : sql``}
      ${q.minPay ? sql`and l.pay_max_minor / (select per_gbp from fx_rates where currency = l.currency) >= ${toGbp(q.minPay, q.currency, rates)}` : sql``}
      order by l.published_at desc limit 500`;
    return { rows, me };
  });
  const cards: CampaignCard[] = rows.map((r) => {
    const reasons: string[] = [];
    let score = 40;
    if (me) {
      const mine: string[] = me.niches ?? [];
      let best = 0, topic = "";
      for (const w of r.niches) for (const h of mine) { const a = nicheAffinity(w, h, all); if (a > best) { best = a; topic = w; } }
      const fits = !r.platforms.length || r.platforms.some((p: string) => (me.platforms ?? []).includes(p));
      const pay = toGbp(r.pay_max_minor, r.currency, rates), ask = me.starting_minor == null ? null : toGbp(me.starting_minor, me.currency, rates);
      const close = r.mode === "remote" || (r.dist != null && r.dist <= me.travel_radius_km * 1000);
      score = Math.round(100 * (0.45 * best + 0.2 * (fits ? 1 : 0) + 0.2 * (ask == null ? 0.5 : pay >= ask ? 1 : pay / ask) + 0.15 * (close ? 1 : 0)) * (r.mode === "onsite" && !close ? 0.4 : 1)); // cannot attend in person
      if (best >= 0.7) reasons.push(`matches your ${midSentence(label.get(topic) ?? topic)} content`);
      if (ask != null && pay >= ask) reasons.push("pays at or above your starting price");
      if (r.mode === "remote") reasons.push("can be done from home"); else if (close) reasons.push("is within the distance you travel");
    }
    return { id: r.id, publicId: r.public_id, title: r.title, summary: r.summary, brand: r.brand_name, brandVerified: r.brand_verification === "verified", industry: r.industry, niches: r.niches.map((s: string) => ({ slug: s, label: label.get(s) ?? s })), mode: r.mode, pricing: r.pricing, platforms: r.platforms, formats: r.formats, deliverables: r.deliverables, usageRights: r.usage_rights, exclusivity: r.exclusivity,
      payMinMinor: r.pay_min_minor, payMaxMinor: r.pay_max_minor, currency: r.currency, creatorsWanted: r.creators_wanted, deadline: r.deadline, city: r.city, countryCode: r.country_code, lat: r.lat, lon: r.lon, distanceMiles: r.dist == null ? null : Math.max(1, Math.round(r.dist / MILE)), isDemo: r.is_demo, mine: r.mine, recurring: r.recurring, targetAudience: r.target_audience, score, saved: r.saved, applied: r.applied,
      reason: reasons.length ? `This ${reasons.slice(0, 2).join(" and ")}.` : "" };
  });
  const cmp: Record<string, (a: CampaignCard, b: CampaignCard) => number> = { match: (a, b) => b.score - a.score, pay: (a, b) => toGbp(b.payMaxMinor, b.currency, rates) - toGbp(a.payMaxMinor, a.currency, rates), distance: (a, b) => (a.distanceMiles ?? 1e9) - (b.distanceMiles ?? 1e9), deadline: (a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"), new: () => 0 };
  cards.sort(cmp[q.sort]);
  return { total: cards.length, campaigns: cards.slice(q.offset, q.offset + q.limit) };
}
export async function applyToCampaign(who: Who & { orgId: string; userId: string }, creatorId: string, campaignId: string, message: string, proposedMinor: number | null) {
  const [cr] = await sys`select status from creators where id = ${creatorId}`;
  if (cr.status !== "approved") throw bad("Your profile must be approved before you can apply. Finish your profile and send it for review.", "not_approved");
  const c = await asUser(who, async (sql) => {
    const [l] = await sql`select id, title from campaign_listings where id = ${campaignId}`;
    if (!l) throw notFound("That campaign");
    const [a] = await sql`insert into campaign_creators (campaign_id, creator_id, origin, message, proposed_minor) values (${campaignId}, ${creatorId}, 'application', ${message}, ${proposedMinor}) on conflict (campaign_id, creator_id) do nothing returning id`;
    if (!a) throw bad("You have already applied to this campaign, or were invited to it.", "duplicate");
    return l;
  });
  const [o] = await sys`select c.org_id, cr.display_name from campaigns c, creators cr where c.id = ${campaignId} and cr.id = ${creatorId}`;
  await notifyOrg(o.org_id, { category: "application", title: `${o.display_name} applied to ${c.title}`, body: message.slice(0, 200), link: `/brand/campaigns/${campaignId}`, dedupe: `apply:${campaignId}:${creatorId}` });
}
export async function inviteToCampaign(who: Who & { orgId: string; userId: string }, campaignId: string, creatorId: string, message: string) {
  const c = await asUser(who, async (sql) => {
    const [c] = await sql`select title, status from campaigns where id = ${campaignId}`;
    if (!c) throw notFound("That campaign");
    if (c.status !== "live") throw bad("This campaign must be live before you invite creators.");
    const [a] = await sql`insert into campaign_creators (campaign_id, creator_id, origin, message) values (${campaignId}, ${creatorId}, 'invite', ${message}) on conflict (campaign_id, creator_id) do nothing returning id`;
    if (!a) throw bad("This creator was already invited or has applied.", "duplicate");
    return c;
  });
  const [o] = await sys`select org_id from creators where id = ${creatorId}`;
  await notifyOrg(o.org_id, { category: "invitation", title: `You are invited to ${c.title}`, body: message.slice(0, 200), link: `/sponsorships/${campaignId}`, dedupe: `invite:${campaignId}:${creatorId}` });
}
export const planEnabled = async () => (await flags()).campaign_planner;
