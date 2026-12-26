import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { plans, settings } from "@/lib/config";
import { adminMetrics } from "@/lib/metrics";
import { FeesForm, FlagRow, FxRow, ListForm, NumbersForm, PlanRow, PricingTest, WeightsForm } from "@/components/admin-forms";
import { dateText, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Prices and features" };
export default async function Page() {
  await needStaff("*"); const [cfg, pl, flags, fx, m] = await Promise.all([settings(), plans(), sys`select * from feature_flags order by key`, sys`select * from fx_rates where currency <> 'GBP' order by currency`, adminMetrics(isDemo)]);
  return <><PageHead title="Prices and features">Changes apply within 15 seconds and are recorded.</PageHead><Section title="Fees"><FeesForm d={cfg.fees} /></Section><Section title="Plans"><div className="space-y-3">{pl.map((p) => <PlanRow key={p.id} p={p} />)}</div></Section><Section title="Try other prices"><PricingTest gmv={Number(m.money.find((x) => x.currency === "GBP")?.gmv ?? 0)} now={{ brand: pl.find((p) => p.id === "brand_free")?.booking_fee_bps ?? 500, creator: cfg.fees.creator_marketplace_bps }} /></Section>
    <Section title="Features"><ul className="max-w-2xl divide-y divide-line">{flags.map((f) => <FlagRow key={f.key} f={f as never} />)}</ul></Section><Section title="How matching is weighted"><WeightsForm d={cfg.matching as never} /></Section>
    <Section title="Exchange rates"><p className="mb-3 text-muted">Used to compare prices in search. Payments always use the agreed currency.</p><div className="space-y-3">{fx.map((r) => <FxRow key={r.currency} r={{ currency: r.currency, per_gbp: Number(r.per_gbp), source: r.source, when: dateText(r.updated_at) }} />)}</div></Section>
    <Section title="Search engine pages"><NumbersForm k="indexing" d={cfg.indexing} labels={{ min_listings: "Listings needed before a page is indexed" }} /></Section><Section title="How long we keep things (days)"><NumbersForm k="retention" d={cfg.retention} labels={{}} /></Section><Section title="Restricted topics"><ListForm k="restricted" d={cfg.restricted} hint="Campaigns that mention these are flagged for review." /></Section></>;
}
