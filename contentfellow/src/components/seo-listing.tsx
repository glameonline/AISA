import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { resolveTarget, targetData, type SeoKind } from "@/lib/seo";
import { listLd } from "@/lib/jsonld";
import { Shell } from "./site";
import { Crumbs } from "./crumbs";
import { CampaignCardView, CreatorCardView } from "./cards";
import { Empty, JsonLd } from "./ui";
const load = cache(async (kind: SeoKind, key: string) => { const t = await resolveTarget(kind, key.split("/")); return t ? { t, d: await targetData(kind, t) } : null; });
export async function seoMeta({ kind, path }: { kind: SeoKind; path: string[] }): Promise<Metadata> {
  const r = await load(kind, path.join("/")); if (!r) return { title: "Page not found", robots: { index: false } };
  return { title: r.t.title, description: (r.d.facts.join(" ") || `${r.t.h1} on ContentFellow.`).slice(0, 158), alternates: { canonical: r.t.path }, robots: r.d.index ? undefined : { index: false, follow: true } };
}
export async function SeoListing({ kind, path }: { kind: SeoKind; path: string[] }) {
  const r = await load(kind, path.join("/")); if (!r) notFound();
  const { t, d } = r; if (t.path !== `/${kind}/${path.join("/")}`) permanentRedirect(t.path);
  const sp = kind === "sponsorships", go = `${sp ? "/sponsorships" : "/marketplace"}?${new URLSearchParams(t.query)}`;
  return <Shell><Crumbs items={t.crumbs} />{d.count > 0 && <JsonLd data={listLd(t.h1, sp ? d.campaigns.map((c) => ({ name: c.title, path: `/sponsorships/${c.id}` })) : d.creators.map((c) => ({ name: c.name, path: `/creator/${c.slug}` })))} />}
    <h1>{t.h1}</h1>{d.facts.length > 0 && <p className="mt-2 max-w-[65ch]">{d.facts.join(" ")}</p>}
    <p className="mt-5"><Link className="btn-primary" href={go}>{sp ? "Filter and see on the map" : "Search with your budget"}</Link></p>
    {d.count ? <div className="mt-7 grid gap-3 md:grid-cols-2 lg:grid-cols-3">{d.creators.map((c) => <CreatorCardView key={c.id} c={{ ...c, reason: "", label: null, distanceMiles: null }} compactView />)}{d.campaigns.map((c) => <CampaignCardView key={c.id} c={c} />)}</div>
      : <div className="mt-7"><Empty title={sp ? "No live sponsorships here yet" : "No creators listed here yet"} action={<Link className="btn-plain" href={sp ? "/sponsorships" : "/marketplace"}>{sp ? "See all sponsorships" : "Search a wider area"}</Link>}>We only show real listings, so this page stays short until some join.</Empty></div>}
    {(d.nearby.length > 0 || t.related.length > 0) && <nav aria-label="Related" className="mt-10"><h2 className="mb-3">{d.nearby.length ? `Other places in ${t.country?.name}` : "Related"}</h2><ul className="flex flex-wrap gap-2">{[...d.nearby, ...t.related].map(([n, h]) => <li key={h}><Link className="chip" href={h}>{n}</Link></li>)}</ul></nav>}
  </Shell>;
}
