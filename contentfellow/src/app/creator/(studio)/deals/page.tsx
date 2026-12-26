import { needCreator } from "@/lib/session";
import { CampaignMarket } from "@/components/campaign-market";
import { mapConfig, topicList } from "@/lib/ui-data";
import { campaignPageData } from "@/lib/campaign-page";
export const metadata = { title: "Local brand deals" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const v = await needCreator("/creator/deals"), d = await campaignPageData(await searchParams, v, true); return <><h1 className="mb-3">Local brand deals</h1><CampaignMarket config={mapConfig()} topics={await topicList()} {...d} creator base="/creator/deals" /></>; }
