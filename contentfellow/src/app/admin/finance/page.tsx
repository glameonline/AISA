import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { env, isDemo } from "@/lib/env";
import { adminMetrics } from "@/lib/metrics";
import { money } from "@/lib/money";
import { Badge, dateText, Notice, PageHead, Section, Stat } from "@/components/ui";
import { PrintButton } from "@/components/print";
export const metadata = { title: "Money" };
export default async function Page() {
  await needStaff("finance.read"); const [m, rec, pay] = await Promise.all([adminMetrics(isDemo),
    sys`select b.id, b.public_id, b.state, f.currency, f.brand_total_minor as due, coalesce(sum(p.amount_minor) filter (where p.kind='charge' and p.status='succeeded'),0)::int as charged, coalesce(sum(p.amount_minor) filter (where p.kind='refund' and p.status='succeeded'),0)::int as refunded, coalesce(sum(p.amount_minor) filter (where p.kind='payout' and p.status='succeeded'),0)::int as paid, f.creator_net_minor as net from bookings b join fee_snapshots f on f.id = b.fee_id left join payments p on p.booking_id = b.id where b.is_demo = ${isDemo} group by b.id, f.id`,
    sys`select p.*, b.public_id from payments p join bookings b on b.id = p.booking_id where b.is_demo = ${isDemo} order by p.created_at desc limit 50`]);
  // Reconciliation: money in must match the agreed total, and money out may never exceed money in.
  const odd = rec.filter((r) => (r.charged > 0 && r.charged !== r.due) || r.refunded + r.paid > r.charged || (r.state === "completed" && !r.paid && r.refunded < r.charged));
  return <><PageHead title="Money" action={<PrintButton />}>Bookings value is what brands agree to pay creators. Revenue is only our share.</PageHead>{env.PAYMENT_PROVIDER === "sandbox" && <Notice tone="warn">Test payments only. No real money moves until Stripe is connected and approved.</Notice>}
    {m.money.map((x) => <Section key={x.currency} title={x.currency as string}><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Bookings value" value={money(Number(x.gmv), x.currency)} /><Stat label="Our revenue" value={money(Number(x.revenue), x.currency)} /><Stat label="Booking fees" value={money(Number(x.brand_fees), x.currency)} /><Stat label="Commission" value={money(Number(x.commission), x.currency)} /></div></Section>)}
    <Section title="Checks">{odd.length ? <ul className="space-y-1">{odd.map((r) => <li key={r.id}><Link className="link" href={`/admin/bookings/${r.id}`}>{r.public_id}</Link>: charged {money(r.charged, r.currency)}, refunded {money(r.refunded, r.currency)}, paid out {money(r.paid, r.currency)}{r.state === "completed" && !r.paid && ". Payout still waiting"}</li>)}</ul> : <p>Every booking balances: money in matches the agreed total, and payouts and refunds never exceed it.</p>}</Section>
    <Section title="Latest payments"><div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Date</th><th>Booking</th><th>Type</th><th>Status</th><th className="text-right">Amount</th></tr></thead><tbody>{pay.map((p) => <tr key={p.id}><td>{dateText(p.created_at)}</td><td><Link className="link" href={`/admin/bookings/${p.booking_id}`}>{p.public_id}</Link></td><td>{p.kind}</td><td><Badge tone={p.status === "succeeded" ? "ok" : p.status === "failed" ? "bad" : "plain"}>{p.status}</Badge></td><td className="text-right tabular-nums">{money(p.amount_minor, p.currency)}</td></tr>)}</tbody></table></div></Section></>;
}
