import { PageHead } from "@/components/ui";
import { Planner } from "@/components/planner";
import { getViewer } from "@/lib/session";
import { isBrand } from "@/lib/auth";
import { mapConfig, topicList } from "@/lib/ui-data";
export const metadata = { title: "Campaign planner" };
/** Open to visitors: planning is free. Only saving a campaign needs an account. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const v = await getViewer(), q = new URLSearchParams(Object.entries(await searchParams).filter((e) => typeof e[1] === "string")).toString(), on = isBrand(v?.org ?? null);
  const body = <><PageHead title="Campaign planner">Say what you want and what you can spend. We show different ways to use the budget, with every cost.</PageHead><Planner config={mapConfig()} topics={await topicList()} query={q} signedIn={on} /></>;
  return on ? body : <div className="mx-auto max-w-6xl px-4 py-8">{body}</div>;
}
