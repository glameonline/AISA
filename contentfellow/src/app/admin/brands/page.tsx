import { needStaff } from "@/lib/session";
import { can } from "@/lib/auth";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { ActionButton } from "@/components/client";
import { Decide } from "@/components/admin-bits";
import { Filter, Pages } from "@/components/admin-filter";
import { Badge, dateText, Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Brands" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const v = await needStaff("users.read"), s = await searchParams, page = Math.max(1, Number(s.page) || 1), q = (s.q ?? "").slice(0, 60), st = ["active", "suspended", "closed"].includes(s.status ?? "") ? s.status! : null;
  const rows = await sys`select o.*, (select count(*)::int from bookings b where b.brand_org_id = o.id) as bookings, (select count(*)::int from campaigns c where c.org_id = o.id) as campaigns, count(*) over()::int as total from orgs o where o.kind in ('brand','agency') and o.is_demo = ${isDemo} ${st ? sys`and o.status = ${st}` : sys``} ${q ? sys`and (o.name ilike ${"%" + q + "%"} or o.public_id = ${q})` : sys``} order by o.created_at desc limit 50 offset ${(page - 1) * 50}`;
  return <><PageHead title="Brands">{rows[0]?.total ?? 0} found</PageHead><Filter base="/admin/brands" q={q} status={st} options={[["active", "Active"], ["suspended", "Suspended"], ["closed", "Closed"]]} />{rows.length ? <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Brand</th><th>Country</th><th>Joined</th><th>Campaigns</th><th>Bookings</th><th>Verified</th><th>Status</th><th /></tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><span className="font-semibold">{o.name}</span><span className="block text-sm text-muted">{o.public_id}{o.kind === "agency" && ", agency"}</span></td><td>{o.country_code}</td><td>{dateText(o.created_at)}</td><td>{o.campaigns}</td><td>{o.bookings}</td><td>{o.verification === "verified" ? "Yes" : o.verification === "pending" ? "Waiting" : "No"}</td><td><Badge tone={o.status === "active" ? "ok" : "bad"}>{o.status}</Badge></td><td>{can(v, "moderate") && o.status !== "closed" && (o.status === "active" ? <Decide to="/api/admin/account" body={{ id: o.id, status: "suspended" }} title={`Suspend ${o.name}`} need danger className="btn-quiet btn-sm">Suspend</Decide> : <ActionButton to="/api/admin/account" body={{ id: o.id, status: "active", note: "Restored by staff" }}>Restore</ActionButton>)}</td></tr>)}</tbody></table></div> : <Empty title="No brands match" />}<Pages page={page} total={rows[0]?.total ?? 0} base="/admin/brands" q={{ status: st ?? "", q }} /></>;
}
