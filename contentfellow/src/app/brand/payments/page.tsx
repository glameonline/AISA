import { needBrand } from "@/lib/session";
import { ratesFor } from "@/lib/fees";
import { paymentsNote } from "@/lib/payments";
import { PaymentsTable } from "@/components/payments-table";
import { Notice, PageHead } from "@/components/ui";
export const metadata = { title: "Payments" };
export default async function Page() { const v = await needBrand("/brand/payments"), r = await ratesFor(v.org.id, "marketplace"), n = paymentsNote(); return <><PageHead title="Payments">Joining is free. You pay a {r.brandFeeBps / 100}% booking fee on each booking, shown before you pay.</PageHead>{n && <Notice tone="warn">{n}</Notice>}<div className="mt-6"><PaymentsTable v={v} /></div></>; }
