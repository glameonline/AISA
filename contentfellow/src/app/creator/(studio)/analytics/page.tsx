import { needCreator } from "@/lib/session";
import { orgAnalytics } from "@/lib/metrics";
import { Results } from "@/components/results";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Results" };
export default async function Page() { const v = await needCreator("/creator/analytics"); return <><PageHead title="Results" /><Results d={await orgAnalytics(v)} side="creator" /></>; }
