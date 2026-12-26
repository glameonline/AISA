import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site";
import { FeeCalculator } from "@/components/pricing";
import { PlanCards } from "@/components/plan-cards";
import { settings } from "@/lib/config";
import { ratesFor } from "@/lib/fees";
import { paidPlansOn } from "@/lib/ui-data";
export const metadata: Metadata = { title: "Pricing for Brands and Creators", description: "Free to join. Brands pay a small booking fee and creators pay commission, only when a booking is paid.", alternates: { canonical: "/pricing" } };
export default async function Page() {
  const [cfg, r, on] = await Promise.all([settings(), ratesFor(null, "marketplace"), paidPlansOn()]), b = r.brandFeeBps / 100, c = cfg.fees.creator_marketplace_bps / 100, o = cfg.fees.creator_originated_bps / 100;
  return <Shell><div className="mx-auto max-w-4xl"><h1>Free to join. Pay only when you book.</h1><p className="mt-2 max-w-[60ch] text-lg text-muted">Searching, messaging and making offers cost nothing. You always see the full amount before you agree.</p>
    <div className="my-8 grid gap-4 md:grid-cols-2"><section className="card p-6"><h2>Brands</h2><p className="mt-2 text-3xl font-bold">{b}% <span className="text-base font-normal text-muted">booking fee</span></p><p className="mt-2 text-muted">Added to the price you agree with the creator.</p><Link className="btn-primary mt-5" href="/register?as=brand">Join as a brand</Link></section><section className="card p-6"><h2>Creators</h2><p className="mt-2 text-3xl font-bold">{c}% <span className="text-base font-normal text-muted">commission</span></p><p className="mt-2 text-muted">Taken from the price when you are paid. Only {o}% on brands you bring yourself.</p><Link className="btn-plain mt-5" href="/register?as=creator">Join as a creator</Link></section></div>
    <FeeCalculator brandBps={r.brandFeeBps} creatorBps={cfg.fees.creator_marketplace_bps} ownBps={cfg.fees.creator_originated_bps} />{on && <PlanCards />}
    <h2 className="mt-10">Good to know</h2><ul className="mt-2 list-disc space-y-1.5 pl-5"><li>Fees are fixed when you both agree and never change afterwards.</li><li>If nothing is booked, there is nothing to pay.</li><li>Tax may be added, depending on where you are.</li></ul><p className="mt-4"><Link className="link" href="/guides/how-contentfellow-commission-works">How commission is worked out</Link></p></div></Shell>;
}
