import Link from "next/link";
import { needBrand } from "@/lib/session";
import { dealRows } from "@/lib/studio";
import { DealList } from "@/components/deal-list";
import { Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Offers and bookings" };
export default async function Page() { const v = await needBrand("/brand/deals"), rows = await dealRows(v); return <><PageHead title="Offers and bookings" />{rows.length ? <DealList rows={rows} side="brand" /> : <Empty title="Nothing here yet" action={<Link className="btn-primary" href="/brand/find">Find creators</Link>}>Offers you send and receive will appear here.</Empty>}</>; }
