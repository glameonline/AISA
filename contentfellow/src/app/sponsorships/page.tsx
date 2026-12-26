import type { Metadata } from "next";
import { Header } from "@/components/site";
import { CampaignMarket } from "@/components/campaign-market";
import { currentActor, mapConfig, topicList } from "@/lib/ui-data";
import { campaignPageData } from "@/lib/campaign-page";
type Q = Promise<Record<string, string | string[] | undefined>>;
/** Filtered searches are endless variations of this page, so only the plain address is offered to search engines. */
export async function generateMetadata({ searchParams }: { searchParams: Q }): Promise<Metadata> {
  return { title: "Find Paid Brand Sponsorships", description: "Paid sponsorships and brand deals for creators, near you or remote. See the pay before you apply.", ...(Object.keys(await searchParams).length ? { robots: { index: false, follow: true } } : { alternates: { canonical: "/sponsorships" } }) };
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const [me, topics] = await Promise.all([currentActor(), topicList()]);
  const d = await campaignPageData(await searchParams, me.viewer);
  return <><Header /><main id="main"><CampaignMarket config={mapConfig()} topics={topics} {...d} creator={me.actor.kind === "creator"} base="/sponsorships" /></main></>;
}
