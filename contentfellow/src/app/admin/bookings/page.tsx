import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { STATE_LABEL, type BookingState } from "@/lib/machines";
import { money } from "@/lib/money";
import { Filter, Pages } from "@/components/admin-filter";
import { Badge, dateText, Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Bookings" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await needStaff("finance.read"); const s = await searchParams, page = Math.max(1, Number(s.page) || 1), st = s.status && Object.hasOwn(STATE_LABEL, s.status) ? s.status : null;
  const r = await sys`select b.id, b.public_id, b.state, b.created_at, b.due_date, o.name as brand, c.display_name as creator, f.currency, f.subtotal_minor, f.platform_fee_minor, count(*) over()::int as total from bookings b join orgs o on o.id = b.brand_org_id join creators c on c.id = b.creator_id join fee_snapshots f on f.id = b.fee_id where b.is_demo = ${isDemo} ${st ? sys`and b.state = ${st}` : sys``} order by b.created_at desc limit 50 offset ${(page - 1) * 50}`;
  return <><PageHead title="Bookings" /><Filter base="/admin/bookings" status={st} options={Object.entries(STATE_LABEL)} />{r.length ? <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Booking</th><th>Brand</th><th>Creator</th><th>Created</th><th>Status</th><th className="text-right">Price</th><th className="text-right">Our revenue</th></tr></thead><tbody>{r.map((b) => <tr key={b.id}><td><Link className="link" href={`/admin/bookings/${b.id}`}>{b.public_id}</Link></td><td>{b.brand}</td><td>{b.creator}</td><td>{dateText(b.created_at)}</td><td><Badge tone={b.state === "completed" ? "ok" : b.state === "disputed" ? "bad" : "plain"}>{STATE_LABEL[b.state as BookingState]}</Badge></td><td className="text-right tabular-nums">{money(b.subtotal_minor, b.currency)}</td><td className="text-right tabular-nums">{money(b.platform_fee_minor, b.currency)}</td></tr>)}</tbody></table></div> : <Empty title="No bookings yet" />}<Pages page={page} total={r[0]?.total ?? 0} base="/admin/bookings" q={{ status: st ?? "" }} /></>;
}
