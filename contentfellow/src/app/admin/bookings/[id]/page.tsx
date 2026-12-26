import { notFound } from "next/navigation";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { STATE_LABEL, type BookingState } from "@/lib/machines";
import { money } from "@/lib/money";
import { PageHead, Section, timeText } from "@/components/ui";
export const metadata = { title: "Booking" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await needStaff("finance.read"); const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [[b], ev, pay] = await Promise.all([sys`select b.*, o.name as brand, c.display_name as creator, f.currency, f.subtotal_minor, f.brand_fee_bps, f.brand_fee_minor, f.creator_fee_bps, f.creator_fee_minor, f.brand_total_minor, f.creator_net_minor, f.platform_fee_minor from bookings b join orgs o on o.id = b.brand_org_id join creators c on c.id = b.creator_id join fee_snapshots f on f.id = b.fee_id where b.id = ${id}`, sys`select * from booking_events where booking_id = ${id} order by id`, sys`select * from payments where booking_id = ${id} order by created_at`]); if (!b) notFound();
  const m = (n: number) => money(n, b.currency), R = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4 border-b border-line py-1.5"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>;
  return <div className="max-w-3xl"><PageHead title={b.public_id}>{b.brand} and {b.creator}. {STATE_LABEL[b.state as BookingState]}.</PageHead><Section title="Fees fixed at agreement"><dl className="max-w-md"><R k="Agreed price" v={m(b.subtotal_minor)} /><R k={`Booking fee (${b.brand_fee_bps / 100}%)`} v={m(b.brand_fee_minor)} /><R k="Brand pays" v={m(b.brand_total_minor)} /><R k={`Commission (${b.creator_fee_bps / 100}%)`} v={m(b.creator_fee_minor)} /><R k="Creator receives" v={m(b.creator_net_minor)} /><R k="Our revenue" v={m(b.platform_fee_minor)} /></dl></Section>
    <Section title="Payments">{pay.length ? <table className="table-cf"><thead><tr><th>Type</th><th>Status</th><th>Reference</th><th className="text-right">Amount</th></tr></thead><tbody>{pay.map((p) => <tr key={p.id}><td>{p.kind}</td><td>{p.status}</td><td className="font-mono text-sm">{p.provider}: {p.provider_ref?.slice(0, 28)}</td><td className="text-right tabular-nums">{money(p.amount_minor, p.currency)}</td></tr>)}</tbody></table> : <p className="text-muted">No payments yet.</p>}</Section>
    <Section title="History"><ol className="space-y-1.5">{ev.map((e) => <li key={e.id}><span className="text-muted">{timeText(e.created_at)}</span> {STATE_LABEL[e.to_state as BookingState]} <span className="text-muted">by {e.actor}{e.note && `: ${e.note}`}</span></li>)}</ol></Section></div>;
}
