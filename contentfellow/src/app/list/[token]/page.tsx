import { notFound } from "next/navigation";
import { Shell } from "@/components/site";
import { CreatorCardView } from "@/components/cards";
import { sharedList } from "@/lib/saved";
export const metadata = { title: "Shared list", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const l = await sharedList((await params).token); if (!l) notFound(); return <Shell><h1>{l.name}</h1><p className="mt-1 mb-6 text-muted">Shared by {l.org}</p><div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{l.creators.map((c) => <CreatorCardView key={c.id} c={c} compactView />)}</div></Shell>; }
