import { runJobs } from "./jobs";
import { sendEmail } from "./email";
import { syncRecord } from "./sheets";
import { autoProgress, releasePayout } from "./bookings";
import { expireOffers } from "./deals";
import { purgeExpiredCoordinates } from "./business";
import { sys } from "./db";
import { settings } from "./config";
import { notifyAdmin, notifyOrg } from "./notify";
import { classifyCreator } from "./understand";

export const handlers = {
  email: (p: any) => sendEmail(p), sheet_sync: (p: any) => syncRecord(p.sheet, p.id), payout: (p: any) => releasePayout(p.bookingId), // eslint-disable-line @typescript-eslint/no-explicit-any
  classify_creator: async (p: any) => { await reclassify(p.creatorId); }, // eslint-disable-line @typescript-eslint/no-explicit-any
};
export async function reclassify(creatorId: string) {
  const [c] = await sys`select display_name, headline, bio, (select array_agg(title) from content_items i join channels h on h.id = i.channel_id where h.creator_id = c.id) as titles, exists (select 1 from creator_niches where creator_id = c.id and source = 'creator') as chosen from creators c where id = ${creatorId}`;
  if (!c || c.chosen) return; // the creator's own choice always wins
  const r = await classifyCreator({ name: c.display_name, headline: c.headline, bio: c.bio, titles: c.titles ?? [] }, creatorId);
  if (!r.niches.length) return;
  await sys.begin(async (sql) => {
    await sql`delete from creator_niches where creator_id = ${creatorId}`;
    for (const [i, n] of r.niches.entries()) await sql`insert into creator_niches (creator_id, niche, is_primary, confidence, source) values (${creatorId}, ${n.niche}, ${i === 0}, ${n.confidence}, ${n.source}) on conflict do nothing`;
  });
}
export const tick = () => runJobs(handlers);

/** Runs about once a minute. Every step is safe to repeat. */
export async function maintenance() {
  await expireOffers(); await autoProgress(); await purgeExpiredCoordinates();
  const r = (await settings()).retention;
  await sys`delete from sessions where expires_at < now() - make_interval(days => ${r.sessions_days ?? 30})`;
  await sys`delete from rate_limits where window_start < now() - interval '2 days'`;
  await sys`delete from auth_tokens where expires_at < now() - interval '7 days'`;
  await sys`delete from email_outbox where created_at < now() - make_interval(days => ${r.outbox_days ?? 90})`;
  await sys`delete from jobs where status = 'done' and finished_at < now() - interval '14 days'`;
  await sys`delete from ai_cache where expires_at < now()`;
  await sys`select app.purge_audit(${r.audit_months ?? 24})`;
  await sys`update campaigns set status = 'closed' where status = 'live' and deadline < current_date`;
  await sys`delete from creators where claim = 'unclaimed' and not is_demo and created_at < now() - make_interval(months => ${r.unclaimed_import_months ?? 12}) and not exists (select 1 from deals d where d.creator_id = creators.id)`;
  for (const c of await sys`select b.id, b.public_id, b.due_date, cr.org_id from bookings b join creators cr on cr.id = b.creator_id where b.state = 'in_production' and b.due_date <= current_date + 2`) await notifyOrg(c.org_id, { category: "deadline", title: `Due ${c.due_date}: booking ${c.public_id}`, link: `/bookings/${c.id}`, dedupe: `due:${c.id}:${c.due_date}` });
  const day = new Date().toISOString().slice(0, 10);
  if (new Date().getUTCHours() >= 7) {
    const [s] = await sys`select (select count(*)::int from orgs where kind in ('brand','agency') and created_at > now() - interval '1 day' and not is_demo) as brands, (select count(*)::int from orgs where kind in ('creator','network') and created_at > now() - interval '1 day' and not is_demo) as creators, (select count(*)::int from bookings where created_at > now() - interval '1 day' and not is_demo) as bookings, (select count(*)::int from disputes where status in ('open','proposed')) as disputes`;
    await notifyAdmin({ category: "daily_summary", priority: "low", title: "Daily summary", body: `Last 24 hours: ${s.brands} new brands, ${s.creators} new creators, ${s.bookings} bookings. Open disputes: ${s.disputes}.`, link: "/admin", dedupe: `daily:${day}` });
  }
}
