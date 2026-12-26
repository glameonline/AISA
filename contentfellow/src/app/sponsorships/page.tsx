import type { Metadata } from "next";
import { Header } from "@/components/site";
import { CampaignMarket } from "@/components/campaign-market";
import { currentActor, mapConfig, topicList } from "@/lib/ui-data";
import { campaignPageData } from "@/lib/campaign-page";
export const metadata: Metadata = { title: "Find Paid Brand Sponsorships", description: "Paid sponsorships and brand deals for creators, near you or remote. See the pay before you apply.", alternates: { canonical: "/sponsorships" } };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const [me, topics] = await Promise.all([currentActor(), topicList()]);
  const d = await campaignPageData(await searchParams, me.viewer);
  return <><Header /><main id="main"><CampaignMarket config={mapConfig()} topics={topics} {...d} creator={me.actor.kind === "creator"} base="/sponsorships" /></main></>;
}
