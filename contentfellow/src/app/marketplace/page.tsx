import type { Metadata } from "next";
import { Header } from "@/components/site";
import { Market } from "@/components/market";
import { marketBase } from "@/lib/ui-data";
import { searchCreators, searchSchema } from "@/lib/search";
type Q = Promise<Record<string, string | string[] | undefined>>;
/** Filtered searches are endless variations of this page, so only the plain address is offered to search engines. */
export async function generateMetadata({ searchParams }: { searchParams: Q }): Promise<Metadata> {
  return { title: "Find Influencers & Content Creators", description: "Search creators by town, topic and budget. See prices on the map, compare audiences and book directly.", ...(Object.keys(await searchParams).length ? { robots: { index: false, follow: true } } : { alternates: { canonical: "/marketplace" } }) };
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = Object.fromEntries(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string"));
  const b = await marketBase();
  const parsed = searchSchema.safeParse({ ...raw, limit: "12", offset: "0" }); // unknown display parameters are ignored
  const clean = parsed.success ? raw : {};
  if (!clean.lat && !clean.scope) clean.scope = "world";
  const q = searchSchema.parse({ ...clean, limit: "12", offset: "0" });
  const initial = await searchCreators(q, b.me.who ?? (b.me.viewer ? { userId: b.me.viewer.userId } : null));
  return <><Header /><main id="main"><Market {...b} initial={JSON.parse(JSON.stringify(initial))} query={new URLSearchParams(clean).toString()} actor={b.me.actor} savedIds={b.me.savedIds} /></main></>;
}
