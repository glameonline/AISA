import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { needUser } from "@/lib/session";
import { subtotal, viewDeal } from "@/lib/deals";
import { AppError } from "@/lib/errors";
import { money } from "@/lib/money";
import { Badge, dateText, Notice, PageHead, Section } from "@/components/ui";
import { DealActions } from "@/components/deal-actions";
export const metadata = { title: "Offer" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, v = await needUser(`/deals/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await viewDeal(v, id).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  if (d.bookingId && d.deal.status === "agreed") redirect(`/bookings/${d.bookingId}`);
  const o = d.offers[0], open = o.status === "open" && new Date(o.expires_at) > new Date(), mine = o.made_by === d.side, cur = o.currency, tot = subtotal(o as never), other = d.side === "brand" ? d.deal.display_name : d.deal.brand_name;
  const row = (k: string, x: React.ReactNode) => x ? <div className="grid gap-1 border-b border-line py-2.5 sm:grid-cols-[11rem_1fr]"><dt className="font-semibold">{k}</dt><dd className="whitespace-pre-line">{x}</dd></div> : null;
  return <div className="max-w-3xl"><PageHead title={`Offer with ${other}`} action={d.conversationId && <Link className="btn-plain" href={`/messages?c=${d.conversationId}`}>Messages</Link>}>{d.deal.public_id}</PageHead>
    <Notice tone={open && !mine ? "warn" : "info"}>{open ? (mine ? `Waiting for ${other} to reply. This offer stays open until ${dateText(o.expires_at)}.` : `${other} sent you this offer. Reply by ${dateText(o.expires_at)}.`) : `This offer is ${o.status === "open" ? "expired" : o.status}.`}</Notice>
    <dl className="mt-5">{row("Price", money(o.price_minor, cur))}{row("Travel", o.travel_minor ? money(o.travel_minor, cur) : null)}{row("Usage licence", o.licence_minor ? money(o.licence_minor, cur) : null)}{row("Exclusivity fee", o.exclusivity_minor ? money(o.exclusivity_minor, cur) : null)}
      {d.side === "brand" ? row(`Booking fee (${d.rates.brandFeeBps / 100}%)`, money(d.brandFee!, cur)) : row(`Commission (${d.rates.creatorFeeBps / 100}%)`, `−${money(d.creatorFee!, cur)}`)}
      {row(d.side === "brand" ? "You pay in total" : "You receive", <b className="text-lg">{money(d.side === "brand" ? d.brandTotal! : d.creatorNet!, cur)}</b>)}
      {row("Deliverables", o.deliverables)}{row("Deliver by", dateText(o.due_date) || "To be agreed")}{row("Rounds of changes", String(o.revisions))}{row("Usage rights", o.usage_rights || "Not specified")}{row("Exclusivity", o.exclusivity)}{row("Message", o.message)}</dl>
    {d.belowMinimum && open && <p className="mt-3 text-orange-ink">This is below the minimum you set for yourself. The brand cannot see your minimum.</p>}
    {open && <div className="mt-6"><DealActions id={id} hash={o.terms_hash} side={d.side} mine={mine} feeBps={d.side === "brand" ? d.rates.brandFeeBps : d.rates.creatorFeeBps} d={{ currency: cur, priceMinor: o.price_minor, travelMinor: o.travel_minor, licenceMinor: o.licence_minor, exclusivityMinor: o.exclusivity_minor, deliverables: o.deliverables, usageRights: o.usage_rights, exclusivity: o.exclusivity, revisions: o.revisions, dueDate: o.due_date }} /></div>}
    {d.offers.length > 1 && <Section title="History"><ol className="space-y-2">{d.offers.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-3 text-[0.95rem]"><span className="tabular-nums">{money(subtotal(x as never), x.currency)}</span><span className="text-muted">from {x.made_by === d.side ? "you" : other} on {dateText(x.created_at)}</span><Badge>{x.status}</Badge></li>)}</ol></Section>}</div>;
}
