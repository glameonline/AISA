import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site";
import { Finder } from "@/components/finder";
import { CreatorCardView, CampaignCardView } from "@/components/cards";
import { PlatformIcon } from "@/components/platform";
import { JsonLd, Section } from "@/components/ui";
import { mapConfig, topicList } from "@/lib/ui-data";
import { searchCreators, searchSchema } from "@/lib/search";
import { listingSchema, searchCampaigns } from "@/lib/campaigns";
import { PLATFORM_LABEL, PLATFORMS } from "@/lib/units";
import { siteLd } from "@/lib/jsonld";
import { isDemo } from "@/lib/env";
export const metadata: Metadata = { title: { absolute: "ContentFellow: Find Influencers & Book Creator Sponsorships" }, alternates: { canonical: "/" } };
export default async function Home() {
  const [topics, found, camps] = await Promise.all([topicList(), searchCreators(searchSchema.parse({ scope: "world", sort: "rating", limit: "6" }), null), searchCampaigns(listingSchema.parse({ limit: "3", sort: "new" }), null, null)]);
  const pop = ["food", "fitness", "beauty", "travel", "technology", "gaming", "fashion", "family"].map((s) => topics.find((t) => t.slug === s)).filter((t) => !!t);
  return <Shell><JsonLd data={siteLd()} />
    <h1 className="max-w-[30ch] text-3xl! sm:text-[2.6rem]!">Find the right creators for your business, not just the closest ones</h1>
    <p className="mt-3 mb-7 max-w-[62ch] text-lg text-muted">See who can promote you, what they charge and why they fit. Searching is free and you do not need an account.</p>
    <Finder config={mapConfig()} topics={topics} demo={isDemo} />
    <Section title="Browse by topic"><ul className="flex flex-wrap gap-2">{pop.map((t) => <li key={t.slug}><Link className="chip" href={`/creators/${t.slug}-influencers`}>{t.label}</Link></li>)}<li><Link className="chip" href="/marketplace">All topics</Link></li></ul>
      <ul className="mt-3 flex flex-wrap gap-2">{PLATFORMS.slice(0, 8).map((p) => <li key={p}><Link className="chip" href={`/creators/${p}`}><PlatformIcon p={p} size={16} label={false} />{PLATFORM_LABEL[p]}</Link></li>)}</ul></Section>
    <Section title="Creators you can book" action={<Link className="link" href="/marketplace">See all</Link>}><div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{found.creators.map((c) => <CreatorCardView key={c.id} c={{ ...c, reason: "", label: null }} compactView />)}</div></Section>
    <Section title="Creators: brands are paying for these now" action={<Link className="link" href="/sponsorships">See all sponsorships</Link>}><div className="grid gap-3 md:grid-cols-3">{camps.campaigns.map((c) => <CampaignCardView key={c.id} c={c} />)}</div></Section>
    <section className="mt-14 grid gap-6 rounded-3xl bg-ink px-6 py-9 text-white sm:px-10 md:grid-cols-[1fr_auto] md:items-center"><div><h2>Free to join, for brands and creators</h2><p className="mt-1 max-w-[60ch] text-white/80">Brands pay a 5% booking fee. Creators keep 85% of marketplace deals and 97% of clients they bring themselves. Nothing is charged until both sides have agreed.</p></div><div className="flex flex-wrap gap-3"><Link className="btn-primary" href="/register?as=brand">Join as a business</Link><Link className="btn border-white/40 text-white hover:bg-white/10" href="/register?as=creator">Join as a creator</Link></div></section>
  </Shell>;
}
