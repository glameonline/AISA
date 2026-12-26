import { asUser, sys } from "./db";
import type { Viewer } from "./auth";
/** Live admin totals, straight from the tables. Real and demo records are never mixed. */
export async function adminMetrics(demo: boolean) {
  const [m] = await sys`select
    (select count(*)::int from orgs where kind in ('brand','agency') and is_demo = ${demo}) as brands, (select count(*)::int from orgs where kind in ('creator','network') and is_demo = ${demo}) as creators,
    (select count(*)::int from creators where claim = 'unclaimed' and is_demo = ${demo}) as unclaimed, (select count(*)::int from creators where status = 'pending' and is_demo = ${demo}) as creators_pending,
    (select count(*)::int from campaigns where status = 'live' and is_demo = ${demo}) as campaigns_live, (select count(*)::int from campaigns where status = 'pending' and is_demo = ${demo}) as campaigns_pending,
    (select count(*)::int from bookings where is_demo = ${demo}) as bookings, (select count(*)::int from bookings where is_demo = ${demo} and state not in ('completed','cancelled','refunded')) as bookings_active,
    (select count(*)::int from disputes d join bookings b on b.id = d.booking_id where d.status in ('open','proposed') and b.is_demo = ${demo}) as disputes, (select count(*)::int from enquiries where status = 'open') as enquiries,
    (select count(*)::int from orgs where created_at > now() - interval '7 days' and is_demo = ${demo}) as new_accounts_7d, (select count(*)::int from orgs where verification = 'pending') as verifications`;
  // GMV is what brands agreed to pay creators; revenue is only the platform's share.
  const money = await sys`select f.currency, sum(f.subtotal_minor)::bigint as gmv, sum(f.brand_fee_minor)::bigint as brand_fees, sum(f.creator_fee_minor)::bigint as commission, sum(f.platform_fee_minor)::bigint as revenue,
      coalesce(sum((select sum(p.amount_minor) from payments p where p.booking_id = b.id and p.kind = 'refund' and p.status = 'succeeded')), 0)::bigint as refunds
    from bookings b join fee_snapshots f on f.id = b.fee_id where b.is_demo = ${demo} and exists (select 1 from payments p where p.booking_id = b.id and p.kind = 'charge' and p.status = 'succeeded') group by f.currency order by gmv desc`;
  const weekly = await sys`select to_char(w, 'YYYY-MM-DD') as week, (select count(*)::int from orgs where kind in ('brand','agency') and is_demo = ${demo} and date_trunc('week', created_at) = w) as brands, (select count(*)::int from orgs where kind in ('creator','network') and is_demo = ${demo} and date_trunc('week', created_at) = w) as creators
    from generate_series(date_trunc('week', now()) - interval '7 weeks', date_trunc('week', now()), interval '1 week') w`;
  return { ...(m as Record<string, number>), money, weekly } as Record<string, number> & { money: typeof money; weekly: typeof weekly };
}
export async function orgAnalytics(v: Viewer, limit = 100) {
  const brand = v.org!.kind === "brand" || v.org!.kind === "agency";
  return asUser({ userId: v.userId, orgId: v.org!.id }, async (sql) => ({
    totals: await sql`select f.currency, count(*)::int as n, sum(${brand ? sql`f.brand_total_minor` : sql`f.creator_net_minor`})::bigint as amount, sum((b.report->>'views')::bigint) as views, sum((b.report->>'clicks')::bigint) as clicks, sum(case when b.report->>'views' is not null then ${brand ? sql`f.brand_total_minor` : sql`f.creator_net_minor`} end)::bigint as amount_with_views
      from bookings b join fee_snapshots f on f.id = b.fee_id where b.state not in ('awaiting_contract','awaiting_payment','cancelled','refunded') group by f.currency`,
    rows: await sql`select b.id, b.public_id, c.display_name as creator, b.state, f.currency, ${brand ? sql`f.brand_total_minor` : sql`f.creator_net_minor`} as amount, b.report, b.published_url, b.created_at from bookings b join creators c on c.id = b.creator_id join fee_snapshots f on f.id = b.fee_id order by b.created_at desc limit ${limit}`,
  }));
}
export const countEvent = (name: string, path = "") => sys`insert into page_events (name, path, hits) values (${name}, ${path.slice(0, 200)}, 1) on conflict (day, name, path) do update set hits = page_events.hits + 1`;
