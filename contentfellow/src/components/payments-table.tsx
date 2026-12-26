import Link from "next/link";
import { money } from "@/lib/money";
import { asUser } from "@/lib/db";
import type { Viewer } from "@/lib/auth";
import { Badge, dateText, Section } from "./ui";
const KIND: Record<string, string> = { charge: "Payment", payout: "Payout", refund: "Refund" };
export async function PaymentsTable({ v }: { v: Viewer }) {
  const who = { userId: v.userId, orgId: v.org!.id };
  const [pay, inv] = await Promise.all([asUser(who, (sql) => sql`select p.id, p.kind, p.status, p.amount_minor, p.currency, p.created_at, b.public_id, b.id as booking_id from payments p left join bookings b on b.id = p.booking_id where p.org_id = ${v.org!.id} order by p.created_at desc limit 200`), asUser(who, (sql) => sql`select id, number, total_minor, currency, created_at from invoices where to_org_id = ${v.org!.id} order by created_at desc limit 200`)]);
  return <><Section title="History">{pay.length ? <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Date</th><th>Type</th><th>Booking</th><th>Status</th><th className="text-right">Amount</th></tr></thead><tbody>{pay.map((p) => <tr key={p.id}><td>{dateText(p.created_at)}</td><td>{KIND[p.kind]}</td><td><Link className="link" href={`/bookings/${p.booking_id}`}>{p.public_id}</Link></td><td><Badge tone={p.status === "succeeded" ? "ok" : p.status === "failed" ? "bad" : "plain"}>{{ succeeded: "Complete", pending: "Pending", failed: "Failed", cancelled: "Cancelled" }[p.status as string]}</Badge></td><td className="text-right tabular-nums">{money(p.amount_minor, p.currency)}</td></tr>)}</tbody></table></div> : <p className="text-muted">Nothing yet.</p>}</Section>
    {!!inv.length && <Section title={v.org!.kind === "brand" || v.org!.kind === "agency" ? "Invoices" : "Statements"}><ul className="divide-y divide-line">{inv.map((i) => <li key={i.id} className="flex justify-between py-2"><Link className="link" href={`/invoices/${i.id}`}>{i.number}</Link><span className="tabular-nums">{money(i.total_minor, i.currency)}</span></li>)}</ul></Section>}</>;
}
