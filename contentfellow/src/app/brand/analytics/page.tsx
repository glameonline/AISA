import { needBrand } from "@/lib/session";
import { orgAnalytics } from "@/lib/metrics";
import { Results } from "@/components/results";
import { PageHead } from "@/components/ui";
import { PrintButton } from "@/components/print";
export const metadata = { title: "Results" };
export default async function Page() { const v = await needBrand("/brand/analytics"); return <><PageHead title="Results" action={<PrintButton />} /><Results d={await orgAnalytics(v)} side="brand" /></>; }
