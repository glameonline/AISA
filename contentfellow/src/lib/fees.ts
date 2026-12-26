import { settings } from "./config";
import { sys, type Sql } from "./db";
import { calculateFees, type Fees } from "./money";
/** Rates that apply right now. The result is frozen into fee_snapshots when a deal is agreed. */
export async function ratesFor(brandOrgId: string | null, origin: "marketplace" | "creator", sql: Sql = sys) {
  const cfg = await settings();
  const [p] = brandOrgId ? await sql`select p.id, p.booking_fee_bps from orgs o join plans p on p.id = coalesce(o.plan_id, 'brand_free') where o.id = ${brandOrgId}` : await sql`select id, booking_fee_bps from plans where id = 'brand_free'`;
  return { brandFeeBps: p?.booking_fee_bps ?? 500, creatorFeeBps: origin === "creator" ? cfg.fees.creator_originated_bps : cfg.fees.creator_marketplace_bps, plan: p?.id ?? "brand_free", origin };
}
export async function snapshotFees(sql: Sql, brandOrgId: string, origin: "marketplace" | "creator", subtotal: number, currency: string): Promise<{ id: string; fees: Fees }> {
  const r = await ratesFor(brandOrgId, origin, sql), f = calculateFees(subtotal, r);
  const [s] = await sql`insert into fee_snapshots (currency, subtotal_minor, brand_fee_bps, brand_fee_minor, creator_fee_bps, creator_fee_minor, brand_total_minor, creator_net_minor, platform_fee_minor, rule)
    values (${currency}, ${f.subtotal}, ${f.brandFeeBps}, ${f.brandFee}, ${f.creatorFeeBps}, ${f.creatorFee}, ${f.brandTotal}, ${f.creatorNet}, ${f.platformFee}, ${sql.json({ plan: r.plan, origin })}) returning id`;
  return { id: s.id, fees: f };
}
