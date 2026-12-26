import { fromGbp, fx } from "./config";
import { sys } from "./db";
import { isDemo } from "./env";
export interface Guide { low: number; mid: number; high: number; n: number }
/** What creators of a similar size publicly charge, per format. Uses only prices anyone can see, and says nothing with fewer than five creators. */
export async function priceGuide(creatorId: string, currency: string): Promise<Record<string, Guide>> {
  const rows = await sys`with size as (select creator_id, max(followers) as f from channels where followers > 0 group by creator_id), mine as (select f from size where creator_id = ${creatorId}),
    p as (select k.kind, k.creator_id, min(k.price_minor / x.per_gbp) as g from packages k join creators c on c.id = k.creator_id join size s on s.creator_id = c.id cross join mine join (select currency, per_gbp from fx_rates union select 'GBP', 1) x on x.currency = k.currency
      where k.active and k.price_minor > 0 and k.price_type <> 'quote' and c.status = 'approved' and c.is_demo = ${isDemo} and c.id <> ${creatorId} and s.f between mine.f / 3.0 and mine.f * 3.0 group by k.kind, k.creator_id)
    select kind, count(*)::int as n, percentile_cont(array[0.25, 0.5, 0.75]) within group (order by g) as q from p group by kind having count(*) >= 5`;
  const rates = await fx(), v = (x: number) => Math.round(fromGbp(x, currency, rates) / 500) * 500; // to the nearest 5 units
  return Object.fromEntries(rows.map((r) => [r.kind, { low: v(r.q[0]), mid: v(r.q[1]), high: v(r.q[2]), n: r.n }]));
}
