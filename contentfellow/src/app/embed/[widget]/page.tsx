import { notFound } from "next/navigation";
import { Finder } from "@/components/finder";
import { CampaignCardView, CreatorCardView } from "@/components/cards";
import { FeeCalculator } from "@/components/pricing";
import { env, isDemo } from "@/lib/env";
import { mapConfig, topicList } from "@/lib/ui-data";
import { settings } from "@/lib/config";
import { ratesFor } from "@/lib/fees";
import { getCreator, searchCreators, searchSchema } from "@/lib/search";
import { listingSchema, searchCampaigns } from "@/lib/campaigns";
/** Every widget links out to the app with target=_top, carrying the visitor's choices with it. */
export default async function Page({ params, searchParams }: { params: Promise<{ widget: string }>; searchParams: Promise<Record<string, string>> }) {
  const { widget } = await params, s = await searchParams, plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x)), app = env.APP_URL, q = Object.fromEntries(["niches", "country", "lat", "lon", "miles", "scope", "platforms"].filter((k) => typeof s[k] === "string").map((k) => [k, s[k]])), n = Math.min(12, Math.max(1, Number(s.count) || 6));
  switch (widget) {
    case "search": return <Finder config={mapConfig()} topics={await topicList()} demo={isDemo} embed={app} />;
    case "creators": { const p = searchSchema.safeParse({ scope: q.lat ? undefined : "world", ...q, limit: String(n) }); if (!p.success) notFound(); const r = await searchCreators(p.data, null); return <div className="flex snap-x gap-3 overflow-x-auto pb-2">{plain(r.creators).map((c) => <div key={c.id} className="w-80 shrink-0 snap-start"><CreatorCardView c={c} compactView target="_top" href={`${app}/creator/${c.slug}`} /></div>)}</div>; }
    case "creator": { const c = await getCreator(String(s.slug ?? ""), null); if (!c) notFound(); return <div className="max-w-md"><CreatorCardView c={plain(c)} compactView target="_top" href={`${app}/creator/${c.slug}`} /></div>; }
    case "sponsorships": { const p = listingSchema.safeParse({ ...q, limit: String(n) }); if (!p.success) notFound(); const r = await searchCampaigns(p.data, null, null); return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{plain(r.campaigns).map((c) => <CampaignCardView key={c.id} c={c} target="_top" href={`${app}/sponsorships/${c.id}`} />)}</div>; }
    case "categories": return <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(await topicList()).filter((t) => !t.parent).slice(0, 12).map((t) => <li key={t.slug}><a target="_top" className="card block p-4 text-center font-semibold hover:border-ink" href={`${app}/creators/${t.slug}-influencers`}>{t.label}</a></li>)}</ul>;
    case "pricing": { const [c, r] = await Promise.all([settings(), ratesFor(null, "marketplace")]); return <FeeCalculator brandBps={r.brandFeeBps} creatorBps={c.fees.creator_marketplace_bps} ownBps={c.fees.creator_originated_bps} />; }
    case "buttons": return <div className="flex flex-wrap gap-2"><a target="_top" className="btn-primary" href={`${app}/register?as=brand`}>Find creators for my business</a><a target="_top" className="btn-plain" href={`${app}/register?as=creator`}>Join as a creator</a><a target="_top" className="btn-quiet" href={`${app}/login`}>Log in</a></div>;
  }
  notFound();
}
