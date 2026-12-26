import { notFound } from "next/navigation";
import { needBrand } from "@/lib/session";
import { sys } from "@/lib/db";
import { env } from "@/lib/env";
import { paymentsOpen } from "@/lib/payments";
import { money } from "@/lib/money";
import { Narrow } from "@/components/narrow";
import { ActionButton } from "@/components/client";
import { Notice } from "@/components/ui";
export const metadata = { title: "Test payment", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (env.PAYMENT_PROVIDER !== "sandbox" || !paymentsOpen || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const v = await needBrand(`/sandbox/pay/${id}`), [p] = await sys`select p.*, b.public_id, c.display_name from payments p join bookings b on b.id = p.booking_id join creators c on c.id = b.creator_id where p.id = ${id} and p.org_id = ${v.org.id} and p.kind = 'charge'`; if (!p) notFound();
  return <Narrow title={`Pay ${money(p.amount_minor, p.currency)}`} note={`${p.public_id} with ${p.display_name}`}><Notice tone="warn">Test payment page. No card is needed and no real money moves.</Notice><div className="mt-6 flex flex-wrap gap-3">{p.status === "pending" ? <><ActionButton to="/api/sandbox" body={{ action: "pay", paymentId: id }} go className="btn-primary">Pay now (test)</ActionButton><ActionButton to="/api/sandbox" body={{ action: "fail", paymentId: id }} go className="btn-plain">Simulate a declined card</ActionButton></> : <p>This payment is already {p.status}.</p>}</div></Narrow>;
}
