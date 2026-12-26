import { needCreator } from "@/lib/session";
import { CampaignMarket } from "@/components/campaign-market";
import { mapConfig, topicList } from "@/lib/ui-data";
import { campaignPageData } from "@/lib/campaign-page";
export const metadata = { title: "Find sponsorships" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const v = await needCreator("/creator/sponsorships"), d = await campaignPageData(await searchParams, v, false); return <><h1 className="mb-3">Find sponsorships</h1><CampaignMarket config={mapConfig()} topics={await topicList()} {...d} creator base="/creator/sponsorships" /></>; }
