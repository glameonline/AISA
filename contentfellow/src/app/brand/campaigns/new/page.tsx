import { needBrand } from "@/lib/session";
import { campaignFormData } from "@/lib/campaign-draft";
import { blank } from "@/components/campaign-defaults";
import { CampaignForm } from "@/components/campaign-form";
import { PageHead } from "@/components/ui";
export const metadata = { title: "New campaign" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const v = await needBrand("/brand/campaigns/new"), s = await searchParams, n = (k: string) => (/^\d{1,10}$/.test(s[k] ?? "") ? String(Number(s[k]) / 100) : "");
  return <><PageHead title="New campaign" /><CampaignForm {...await campaignFormData(v)} initial={{ ...blank, total: n("total"), max: n("pay"), wanted: /^\d{1,3}$/.test(s.wanted ?? "") ? s.wanted : "1", niches: s.niches ? s.niches.split(",").slice(0, 6) : [], currency: ["GBP", "USD", "EUR"].includes(s.cur) ? s.cur : "GBP" }} /></>;
}
