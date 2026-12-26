import { needCreator } from "@/lib/session";
import { myCreator, myPackages } from "@/lib/creator-data";
import { priceGuide } from "@/lib/price-guide";
import { ratesFor } from "@/lib/fees";
import { bps, money } from "@/lib/money";
import { PackageForm, RatesForm } from "@/components/creator-forms";
import { packPrice } from "@/components/profile";
import { ActionButton } from "@/components/client";
import { Empty, PageHead, Section } from "@/components/ui";
export const metadata = { title: "My packages" };
export default async function Page() {
  const v = await needCreator("/creator/packages"), [packs, me, r] = await Promise.all([myPackages(v), myCreator(v), ratesFor(null, "marketplace")]);
  const guide = await priceGuide(v.org.creatorId!, me.currency);
  return <><PageHead title="My packages" action={<PackageForm currency={me.currency} guide={guide} />}>You set the price. Our {r.creatorFeeBps / 100}% commission comes off when you are paid.</PageHead>
    {packs.length ? <ul className="grid gap-3 lg:grid-cols-2">{packs.map((p) => <li key={p.id} className="card p-4"><div className="flex justify-between gap-3"><h3>{p.title}</h3><span className="font-semibold whitespace-nowrap">{packPrice(p as never)}</span></div>{p.description && <p className="mt-1 text-[0.95rem]">{p.description}</p>}<p className="mt-2 text-sm text-muted">{p.price_minor ? `You receive ${money(p.price_minor - bps(p.price_minor, r.creatorFeeBps), p.currency)}${p.price_type === "fixed" ? "" : " or more"} · ` : ""}{p.delivery_days} days</p><div className="mt-3 flex gap-2"><PackageForm p={p} currency={me.currency} guide={guide} /><ActionButton to="/api/creator" body={{ action: "remove-package", id: p.id }} className="btn-quiet btn-sm" confirm="Existing bookings are not affected.">Remove</ActionButton></div></li>)}</ul> : <Empty title="No packages yet">Packages tell brands what they get and what it costs.</Empty>}
    <Section title="Prices and availability"><RatesForm d={{ currency: me.currency, starting: me.starting_minor, min: me.min_minor, instantBook: me.instant_book, availability: me.availability }} /></Section></>;
}
