import { notFound } from "next/navigation";
import { needUser } from "@/lib/session";
import { asUser } from "@/lib/db";
import { money } from "@/lib/money";
import { dateText, PageHead } from "@/components/ui";
import { PrintButton } from "@/components/print";
export const metadata = { title: "Invoice" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, v = await needUser(`/invoices/${id}`); if (!/^[0-9a-f-]{36}$/.test(id) || !v.org) notFound();
  const [i] = await asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select i.*, b.public_id from invoices i join bookings b on b.id = i.booking_id where i.id = ${id} and i.to_org_id = ${v.org!.id}`); if (!i) notFound();
  return <div className="max-w-2xl"><PageHead title={i.kind === "brand_invoice" ? `Invoice ${i.number}` : `Payment statement ${i.number}`} action={<PrintButton />}>{dateText(i.created_at)} · booking {i.public_id} · for {v.org.name}</PageHead>
    <table className="table-cf text-base!"><thead><tr><th>Item</th><th className="text-right">Amount</th></tr></thead><tbody>{(i.lines as { label: string; minor: number }[]).map((l, k) => <tr key={k}><td>{l.label}</td><td className="text-right tabular-nums">{money(l.minor, i.currency)}</td></tr>)}<tr className="font-bold"><td>Total</td><td className="text-right tabular-nums">{money(i.total_minor, i.currency)}</td></tr></tbody></table>{i.tax_note && <p className="mt-4 text-sm text-muted">{i.tax_note}</p>}</div>;
}
