import { asUser, sys, type Sql, type Tx } from "./db";
import { AppError, bad, notFound } from "./errors";
import type { Viewer } from "./auth";
import { nextBookingState, STATE_LABEL, type BookingAction, type BookingState, type Side } from "./machines";
import { bps, money } from "./money";
import { needPayments, paymentProvider, paymentsOpen, type ProviderEvent } from "./payments";
import { conversationFor, systemMessage } from "./chat";
import { notifyAdmin, notifyOrg, syncSheet } from "./notify";
import { enqueue } from "./jobs";
import { audit } from "./audit";
import { env } from "./env";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type B = Record<string, any>;
const load = async (sql: Sql, id: string, lock = false): Promise<B | undefined> => (await sql`select b.*, c.org_id as creator_org_id, c.display_name as creator_name, o.name as brand_name, f.currency, f.brand_total_minor, f.creator_net_minor, f.subtotal_minor, f.brand_fee_minor, f.creator_fee_minor, f.platform_fee_minor, f.brand_fee_bps, f.creator_fee_bps
  from bookings b join creators c on c.id = b.creator_id join orgs o on o.id = b.brand_org_id join fee_snapshots f on f.id = b.fee_id where b.id = ${id} ${lock ? sql`for update of b` : sql``}`)[0];
export async function bookingSide(v: Viewer, id: string, sql: Sql = sys, lock = false) {
  const b = await load(sql, id, lock);
  const side: Side | null = !b || !v.org ? null : b.brand_org_id === v.org.id ? "brand" : b.creator_org_id === v.org.id ? "creator" : null;
  if (!side) throw notFound("That booking");
  return { b: b!, side };
}
async function move(sql: Tx, b: B, action: BookingAction, by: Side | "system" | "staff", userId: string | null, note = "", override?: BookingState) {
  let to: BookingState;
  try { to = nextBookingState(b.state, action, by); } catch (e) { throw new AppError(409, "bad_state", (e as Error).message + "."); }
  if (override) to = override;
  await sql`update bookings set state = ${to}, updated_at = now(), completed_at = case when ${to === "completed"} then now() else completed_at end, state_before_dispute = ${action === "dispute" ? b.state : null} where id = ${b.id}`;
  await sql`insert into booking_events (booking_id, actor, user_id, from_state, to_state, note) values (${b.id}, ${by}, ${userId}, ${b.state}, ${to}, ${note})`;
  const c = await conversationFor(sql, b.brand_org_id, b.creator_id, b.campaign_id);
  await systemMessage(sql, c.id, `Booking ${b.public_id}: ${STATE_LABEL[to]}.`);
  await syncSheet("Bookings", b.id, sql);
  b.state = to;
}
const tell = (b: B, side: Side, title: string, sql?: Sql, priority: "normal" | "high" = "normal") => notifyOrg(side === "brand" ? b.brand_org_id : b.creator_org_id, { category: "booking", priority, title, body: `Booking ${b.public_id}`, link: `/bookings/${b.id}`, sql });

export async function signContract(v: Viewer, id: string, seenHash: string) {
  return sys.begin(async (sql) => {
    const { b, side } = await bookingSide(v, id, sql, true);
    if (b.state !== "awaiting_contract") throw new AppError(409, "bad_state", "This agreement is already complete.");
    if (b.contract_hash !== seenHash) throw new AppError(409, "contract_changed", "Please read the agreement again before signing.");
    const col = side === "brand" ? "brand_signed_at" : "creator_signed_at";
    if (b[col]) throw bad("You have already signed.");
    await sql`update bookings set ${sql(col)} = now() where id = ${id}`;
    await audit("user", v.userId, "contract.signed", id, { side, hash: seenHash }, sql);
    if (b[side === "brand" ? "creator_signed_at" : "brand_signed_at"]) {
      await move(sql, b, "contract_signed", "system", v.userId, "Both sides signed");
      await tell(b, "brand", paymentsOpen ? "Agreement signed. Pay to start work" : "Agreement signed. We will open payments soon", sql, "high");
    } else await tell(b, side === "brand" ? "creator" : "brand", `${side === "brand" ? b.brand_name : b.creator_name} signed. Your signature is next`, sql, "high");
  });
}

export async function startCheckout(v: Viewer, id: string) {
  const { b, side } = await bookingSide(v, id);
  if (side !== "brand") throw bad("Only the brand pays for a booking.");
  if (b.state !== "awaiting_payment") throw new AppError(409, "bad_state", b.state === "awaiting_contract" ? "Both sides need to sign before payment." : "This booking is already paid.");
  needPayments();
  const provider = paymentProvider();
  let [p] = await sys`select * from payments where booking_id = ${id} and kind = 'charge' and status = 'pending'`;
  if (!p) {
    const [{ n }] = await sys`select count(*)::int as n from payments where booking_id = ${id} and kind = 'charge'`;
    [p] = await sys`insert into payments (booking_id, org_id, provider, kind, amount_minor, currency, idempotency_key) values (${id}, ${b.brand_org_id}, ${provider.id}, 'charge', ${b.brand_total_minor}, ${b.currency}, ${`charge:${id}:${n + 1}`}) on conflict do nothing returning *`;
    if (!p) [p] = await sys`select * from payments where booking_id = ${id} and kind = 'charge' and status = 'pending'`; // someone else clicked first
  }
  const c = await provider.checkout({ paymentId: p.id, bookingPublicId: b.public_id, amount: b.brand_total_minor, currency: b.currency, title: `${b.public_id}: ${b.creator_name}`, back: `/bookings/${id}` });
  await sys`update payments set provider_ref = ${c.ref} where id = ${p.id}`;
  return c.url;
}

/** Applies a verified provider event exactly once, however often it is delivered. */
export async function applyProviderEvent(provider: string, e: ProviderEvent) {
  return sys.begin(async (sql) => {
    const [fresh] = await sql`insert into webhook_events (provider, event_id, type) values (${provider}, ${e.id}, ${e.type}) on conflict do nothing returning event_id`;
    if (!fresh) return "duplicate" as const;
    if (e.type === "charge.succeeded" || e.type === "charge.failed") await settleCharge(sql, provider, e);
    if (e.type === "account.updated") {
      const [o] = await sql`update orgs set payout_ready = ${!!e.ready} where payout_ref = ${e.ref} returning id, name`;
      if (o && e.ready) for (const b of await sql`select b.id from bookings b join creators c on c.id = b.creator_id where c.org_id = ${o.id} and b.state = 'completed' and not exists (select 1 from payments p where p.booking_id = b.id and p.kind = 'payout')`) await enqueue("payout", { bookingId: b.id }, { sql });
    }
    if (e.type === "refund.updated" && e.status) await sql`update payments set status = ${e.status}, settled_at = now() where provider = ${provider} and provider_ref = ${e.ref} and kind = 'refund'`;
    if (e.type === "dispute.opened") await notifyAdmin({ category: "dispute", priority: "critical", title: "The brand's bank opened a payment dispute", body: e.ref, link: "/admin/finance", dedupe: `chargeback:${e.id}`, sql });
    await sql`update webhook_events set processed_at = now() where provider = ${provider} and event_id = ${e.id}`;
    return "processed" as const;
  });
}
async function settleCharge(sql: Tx, provider: string, e: ProviderEvent) {
  const [p] = await sql`select * from payments where provider = ${provider} and provider_ref = ${e.ref} and kind = 'charge' for update`;
  if (!p) { await notifyAdmin({ category: "payment_failed", priority: "critical", title: "A payment arrived that matches no booking", body: e.ref, link: "/admin/finance", dedupe: `orphan:${e.ref}`, sql }); return; }
  const b = (await load(sql, p.booking_id, true))!;
  if (e.type === "charge.failed") {
    if (p.status !== "pending") return;
    await sql`update payments set status = 'failed', settled_at = now() where id = ${p.id}`;
    await tell(b, "brand", "Your payment did not go through", sql, "high");
    await notifyAdmin({ category: "payment_failed", priority: "high", title: `Payment failed for ${b.public_id}`, body: money(p.amount_minor, p.currency), link: `/admin/bookings/${b.id}`, dedupe: `payfail:${p.id}`, sql });
    return;
  }
  if (p.status === "succeeded") return;
  if (e.amount !== p.amount_minor || e.currency !== p.currency || b.state !== "awaiting_payment") {
    await notifyAdmin({ category: "payment_failed", priority: "critical", title: `Payment needs checking for ${b.public_id}`, body: `Received ${e.amount} ${e.currency}, expected ${p.amount_minor} ${p.currency}, booking is ${b.state}`, link: `/admin/bookings/${b.id}`, dedupe: `mismatch:${p.id}`, sql });
    return;
  }
  await sql`update payments set status = 'succeeded', settled_at = now(), provider_ref = ${e.paymentIntent ?? p.provider_ref} where id = ${p.id}`;
  await move(sql, b, "payment_received", "system", null, "Payment received");
  const [{ n }] = await sql`select nextval('invoice_seq') as n`;
  await sql`insert into invoices (number, booking_id, to_org_id, kind, lines, total_minor, currency, tax_note) values (${`CF-${new Date().getFullYear()}-${n}`}, ${b.id}, ${b.brand_org_id}, 'brand_invoice',
    ${sql.json([{ label: `Creator services, ${b.creator_name}`, minor: b.subtotal_minor }, { label: `ContentFellow booking fee (${b.brand_fee_bps / 100}%)`, minor: b.brand_fee_minor }])}, ${b.brand_total_minor}, ${b.currency}, 'Tax treatment not configured. To be set with an accountant before live payments.')`;
  await tell(b, "creator", "Payment received. You can start work", sql, "high");
  await tell(b, "brand", "Payment received. Your creator can start work", sql);
  await notifyAdmin({ category: "payment_confirmed", title: `Payment confirmed for ${b.public_id}`, body: money(p.amount_minor, p.currency), link: `/admin/bookings/${b.id}`, dedupe: `paid:${p.id}`, sql });
  await syncSheet("Revenue", b.id, sql);
}

export async function act(v: Viewer, id: string, action: BookingAction, i: { url?: string; note?: string; uploadId?: string | null; report?: Record<string, number | string> | null }) {
  await sys.begin(async (sql) => {
    const { b, side } = await bookingSide(v, id, sql, true);
    const other: Side = side === "brand" ? "creator" : "brand", me = side === "brand" ? b.brand_name : b.creator_name;
    if (action === "submit") {
      if (!i.url && !i.uploadId) throw bad("Add a link or a file so the brand can review your work.");
      if (i.uploadId && !(await sql`select 1 from uploads where id = ${i.uploadId} and org_id = ${v.org!.id}`).length) throw notFound("That file");
      await move(sql, b, "submit", side, v.userId, i.note);
      await sql`insert into submissions (booking_id, url, upload_id, note) values (${id}, ${i.url ?? null}, ${i.uploadId ?? null}, ${i.note ?? ""})`;
      await tell(b, other, `${me} sent work for your review`, sql, "high");
    } else if (action === "request_revision") {
      if (!i.note?.trim()) throw bad("Tell the creator what to change.");
      if (b.revisions_used >= b.contract.revisions) throw bad(`This booking includes ${b.contract.revisions} ${b.contract.revisions === 1 ? "revision" : "revisions"}, and they are all used. Message the creator to agree extra work, or open a dispute.`, "no_revisions");
      await move(sql, b, "request_revision", side, v.userId, i.note);
      await sql`update bookings set revisions_used = revisions_used + 1 where id = ${id}`;
      await sql`update submissions set feedback = ${i.note} where id = (select id from submissions where booking_id = ${id} order by created_at desc limit 1)`;
      await tell(b, other, `${me} asked for changes`, sql, "high");
    } else if (action === "approve") {
      await move(sql, b, "approve", side, v.userId, i.note);
      await tell(b, other, `${me} approved your work. Publish it and add the link`, sql, "high");
    } else if (action === "publish") {
      if (!i.url) throw bad("Add the link to the published content.");
      await move(sql, b, "publish", side, v.userId, i.note);
      await sql`update bookings set published_url = ${i.url}, report = ${i.report ? sql.json({ ...i.report, source: "self_reported", at: new Date().toISOString() }) : null} where id = ${id}`;
      await syncSheet("Performance", id, sql);
      await tell(b, other, `${me} published your content`, sql, "high");
    } else if (action === "complete") {
      await move(sql, b, "complete", side, v.userId, i.note);
      await completed(sql, b);
    } else if (action === "cancel") {
      await move(sql, b, "cancel", side, v.userId, i.note);
      await sql`update payments set status = 'cancelled' where booking_id = ${id} and status = 'pending'`;
      if (side === "creator") await sql`update creators set cancelled_bookings = cancelled_bookings + 1 where id = ${b.creator_id}`;
      await tell(b, other, `${me} cancelled the booking`, sql, "high");
    } else if (action === "dispute") {
      if (!i.note || i.note.trim().length < 10) throw bad("Explain what went wrong in a sentence or two.");
      await move(sql, b, "dispute", side, v.userId, i.note);
      await sql`insert into disputes (booking_id, opened_by, kind, reason) values (${id}, ${v.org!.id}, ${side === "brand" ? "refund_request" : "dispute"}, ${i.note})`;
      await tell(b, other, `${me} opened a dispute`, sql, "high");
      await notifyAdmin({ category: side === "brand" ? "refund_requested" : "dispute", priority: "critical", title: `Dispute opened on ${b.public_id}`, body: i.note.slice(0, 200), link: `/admin/bookings/${id}`, sql });
    } else throw bad("That step is not available.");
  });
}
async function completed(sql: Tx, b: B) {
  await sql`update creators set completed_bookings = completed_bookings + 1 where id = ${b.creator_id}`;
  await enqueue("payout", { bookingId: b.id }, { dedupe: `payout:${b.id}`, sql });
  await tell(b, "creator", "Booking complete. Your payout is on its way", sql, "high");
  await notifyAdmin({ category: "campaign_completed", title: `Booking ${b.public_id} completed`, link: `/admin/bookings/${b.id}`, dedupe: `done:${b.id}`, sql });
  await syncSheet("Revenue", b.id, sql);
}

/** What the creator is owed after any partial refund, which is shared in proportion. */
export const payoutAmount = (b: { creator_net_minor: number; brand_total_minor: number }, refunded: number) => refunded <= 0 ? b.creator_net_minor : Math.max(0, b.creator_net_minor - Math.round((b.creator_net_minor * refunded) / b.brand_total_minor));

export async function releasePayout(bookingId: string) {
  const b = await load(sys, bookingId);
  if (!b || b.state !== "completed") return;
  const [org] = await sys`select id, payout_ref, payout_ready, payout_changed_at from orgs where id = ${b.creator_org_id}`;
  if (!org?.payout_ready || !org.payout_ref) {
    await notifyOrg(b.creator_org_id, { category: "payout", priority: "high", title: "Set up payouts to receive your money", body: `Booking ${b.public_id} is ready to pay out.`, link: "/creator/earnings", dedupe: `payout-setup:${bookingId}` });
    return; // the account.updated event queues this again
  }
  if (env.PAYMENTS_LIVE && org.payout_changed_at && Date.now() - org.payout_changed_at.getTime() < 72 * 3_600_000) { // stolen-account protection
    await enqueue("payout", { bookingId }, { dedupe: `payout-hold:${bookingId}`, runAt: new Date(org.payout_changed_at.getTime() + 72 * 3_600_000) });
    return;
  }
  const [{ r }] = await sys`select coalesce(sum(amount_minor), 0)::int as r from payments where booking_id = ${bookingId} and kind = 'refund' and status in ('pending','succeeded')`;
  const amount = payoutAmount(b as never, r), provider = paymentProvider(), key = `payout-${bookingId}`;
  if (amount <= 0) return;
  let [p] = await sys`insert into payments (booking_id, org_id, provider, kind, amount_minor, currency, idempotency_key) values (${bookingId}, ${org.id}, ${provider.id}, 'payout', ${amount}, ${b.currency}, ${key}) on conflict do nothing returning *`;
  if (!p) { [p] = await sys`select * from payments where idempotency_key = ${key}`; if (!p || p.status === "succeeded") return; }
  const out = await provider.payout({ account: org.payout_ref, amount, currency: b.currency, key, booking: b.public_id }); // same key on retry, so never paid twice
  await sys.begin(async (sql) => {
    await sql`update payments set status = ${out.status}, provider_ref = ${out.ref}, settled_at = now() where id = ${p.id}`;
    const [{ n }] = await sql`select nextval('invoice_seq') as n`;
    await sql`insert into invoices (number, booking_id, to_org_id, kind, lines, total_minor, currency, tax_note) values (${`CF-${new Date().getFullYear()}-${n}`}, ${bookingId}, ${org.id}, 'creator_statement',
      ${sql.json([{ label: "Agreed price", minor: b.subtotal_minor }, { label: `Marketplace commission (${b.creator_fee_bps / 100}%)`, minor: -b.creator_fee_minor }, ...(amount < b.creator_net_minor ? [{ label: "Share of refund", minor: amount - b.creator_net_minor }] : [])])}, ${amount}, ${b.currency}, 'You are responsible for your own tax on this income.') on conflict (booking_id, kind) do nothing`;
    await notifyOrg(org.id, { category: "payout", title: `Payout sent: ${money(amount, b.currency)}`, body: `Booking ${b.public_id}`, link: "/creator/earnings", dedupe: `paidout:${bookingId}`, sql });
  });
}

/** Refunds need two different members of staff: one proposes, another decides. */
export async function proposeRefund(staff: Viewer, disputeId: string, amountMinor: number, note: string) {
  const [d] = await sys`select d.*, b.brand_org_id, f.brand_total_minor from disputes d join bookings b on b.id = d.booking_id join fee_snapshots f on f.id = b.fee_id where d.id = ${disputeId} and d.status = 'open'`;
  if (!d) throw notFound("That dispute");
  if (amountMinor < 0 || amountMinor > d.brand_total_minor) throw bad("The refund must be between zero and the amount the brand paid.");
  await sys`update disputes set status = 'proposed', proposed_refund_minor = ${amountMinor}, proposed_by = ${staff.userId}, resolution = ${note} where id = ${disputeId}`;
  await audit("staff", staff.userId, "refund.proposed", disputeId, { amountMinor, note });
  await notifyAdmin({ category: "refund_requested", priority: "high", title: "A refund decision needs a second person", body: note.slice(0, 200), link: `/admin/bookings/${d.booking_id}`, dedupe: `propose:${disputeId}:${amountMinor}` });
}
export async function decideRefund(staff: Viewer, disputeId: string, approve: boolean) {
  const [d] = await sys`select * from disputes where id = ${disputeId} and status = 'proposed'`;
  if (!d) throw notFound("That proposal");
  if (d.proposed_by === staff.userId) throw new AppError(403, "two_person", "A different member of staff must approve this refund.");
  if (!approve) { await sys`update disputes set status = 'open', proposed_refund_minor = null, proposed_by = null where id = ${disputeId}`; await audit("staff", staff.userId, "refund.proposal_rejected", disputeId); return; }
  const refund = d.proposed_refund_minor as number, key = `refund-${disputeId}`;
  const [charge] = await sys`select * from payments where booking_id = ${d.booking_id} and kind = 'charge' and status = 'succeeded'`;
  if (!charge) throw bad("There is no completed payment to refund.");
  // Record first, call the provider with a fixed key, then settle: a crash in between can be retried safely.
  const claimed = await sys`update disputes set decided_by = ${staff.userId} where id = ${disputeId} and status = 'proposed' and (decided_by is null or decided_by = ${staff.userId}) returning id`;
  if (!claimed.length) throw new AppError(409, "in_progress", "Someone else is deciding this refund.");
  let ref: { ref: string; status: "succeeded" | "pending" } | null = null;
  if (refund > 0) {
    await sys`insert into payments (booking_id, org_id, provider, kind, amount_minor, currency, idempotency_key) values (${d.booking_id}, ${charge.org_id}, ${charge.provider}, 'refund', ${refund}, ${charge.currency}, ${key}) on conflict (idempotency_key) do nothing`;
    ref = await paymentProvider().refund({ chargeRef: charge.provider_ref, amount: refund, currency: charge.currency, key });
  }
  await sys.begin(async (sql) => {
    const b = (await load(sql, d.booking_id, true))!;
    if (b.state !== "disputed") throw new AppError(409, "bad_state", "This booking is no longer in dispute.");
    if (ref) await sql`update payments set status = ${ref.status}, provider_ref = ${ref.ref}, settled_at = now() where idempotency_key = ${key}`;
    await sql`update disputes set status = ${refund > 0 ? "resolved" : "rejected"}, resolved_at = now() where id = ${disputeId}`;
    if (refund === 0) await move(sql, b, "resume", "staff", staff.userId, "Dispute closed without a refund", b.state_before_dispute);
    else if (refund === b.brand_total_minor) await move(sql, b, "refund", "staff", staff.userId, "Full refund to the brand");
    else { await move(sql, b, "refund", "staff", staff.userId, `Partial refund of ${money(refund, b.currency)}`, "completed"); await completed(sql, b); }
    for (const s of ["brand", "creator"] as const) await tell(b, s, refund ? (s === "brand" ? `Dispute decided: ${money(refund, b.currency)} refunded` : "Dispute decided: the brand was refunded") : "Dispute closed without a refund", sql, "high");
    await audit("staff", staff.userId, "refund.decided", disputeId, { refund }, sql);
    await syncSheet("Revenue", b.id, sql);
  });
}

export async function leaveReview(v: Viewer, id: string, rating: number, body: string) {
  const { b, side } = await bookingSide(v, id);
  if (b.state !== "completed") throw bad("You can leave a review once the booking is complete.");
  const [r] = await sys`insert into reviews (booking_id, by_side, rating, body) values (${id}, ${side}, ${rating}, ${body}) on conflict (booking_id, by_side) do nothing returning id`;
  if (!r) throw bad("You have already reviewed this booking.", "duplicate");
  await tell(b, side === "brand" ? "creator" : "brand", "You received a review");
}
export async function viewBooking(v: Viewer, id: string) {
  const { b, side } = await bookingSide(v, id);
  const extra = await asUser({ userId: v.userId, orgId: v.org!.id }, async (sql) => ({
    events: await sql`select actor, from_state, to_state, note, created_at from booking_events where booking_id = ${id} order by id`,
    submissions: await sql`select s.id, s.url, s.upload_id, u.filename, s.note, s.feedback, s.created_at from submissions s left join uploads u on u.id = s.upload_id where booking_id = ${id} order by s.created_at desc`,
    payments: await sql`select kind, status, amount_minor, currency, created_at from payments where booking_id = ${id} order by created_at`,
    disputes: await sql`select status, kind, reason, created_at from disputes where booking_id = ${id} order by created_at desc`,
    reviews: await sql`select by_side, rating, body from reviews where booking_id = ${id}`,
    invoice: (await sql`select number, id from invoices where booking_id = ${id} and to_org_id = ${v.org!.id}`)[0] ?? null,
  }));
  const [conv] = await sys`select id from conversations where brand_org_id = ${b.brand_org_id} and creator_id = ${b.creator_id} and campaign_id is not distinct from ${b.campaign_id}`;
  const hide = side === "brand" ? { creator_net_minor: null, creator_fee_minor: null, creator_fee_bps: null, platform_fee_minor: null } : { brand_total_minor: null, brand_fee_minor: null, brand_fee_bps: null, platform_fee_minor: null };
  const contract = { ...b.contract }; delete contract[side === "brand" ? "creatorNetMinor" : "brandTotalMinor"];
  return { b: { ...b, ...hide, contract } as B, side, conversationId: conv?.id as string | null, ...extra };
}
export async function autoProgress(days = 14) {
  const due = await sys`select id from bookings where state = 'published' and updated_at < now() - make_interval(days => ${days}) limit 100`;
  for (const { id } of due) await sys.begin(async (sql) => { const b = (await load(sql, id, true))!; if (b.state !== "published") return; await move(sql, b, "complete", "system", null, `Completed automatically ${days} days after publishing`); await completed(sql, b); });
  for (const b of await sys`select id, public_id, brand_org_id from bookings where state = 'submitted' and updated_at < now() - interval '5 days'`) await notifyOrg(b.brand_org_id, { category: "booking", title: "A creator is waiting for your review", body: `Booking ${b.public_id}`, link: `/bookings/${b.id}`, dedupe: `nudge:${b.id}:${new Date().toISOString().slice(0, 10)}` });
  return due.length;
}
export const feeOn = bps;
