import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Shell } from "@/components/site";
import { SeoListing, seoMeta } from "@/components/seo-listing";
import { ApplyPanel } from "@/components/campaign-actions";
import { DemoTag, Verified } from "@/components/cards";
import { MODE, payText } from "@/lib/card-text";
import { PlatformIcon } from "@/components/platform";
import { Crumbs } from "@/components/crumbs";
import { dateText } from "@/components/ui";
import { listingSchema, searchCampaigns } from "@/lib/campaigns";
import { FORMATS } from "@/lib/units";
import { getViewer } from "@/lib/session";
import { isBrand, isCreator } from "@/lib/auth";
import { settings } from "@/lib/config";
const load = cache(async (id: string) => { const v = await getViewer(); return { v, c: (await searchCampaigns(listingSchema.parse({}), v ? { userId: v.userId, orgId: v.org?.id } : null, isCreator(v?.org ?? null) ? v!.org!.creatorId : null, id)).campaigns[0] }; });
type P = { params: Promise<{ id: string }> };
const uuid = /^[0-9a-f-]{36}$/;
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params; if (!uuid.test(id)) return seoMeta({ kind: "sponsorships", path: [id] });
  const { c } = await load(id); return c ? { title: c.title, description: c.summary.slice(0, 155) || undefined, alternates: { canonical: `/sponsorships/${c.id}` }, robots: c.isDemo ? { index: false } : undefined } : { title: "Sponsorship not found", robots: { index: false } };
}
export default async function Page({ params }: P) {
  const { id } = await params;
  if (!uuid.test(id)) return <SeoListing kind="sponsorships" path={[id]} />;
  const { c, v } = await load(id); if (!c) notFound();
  const cfg = await settings(), row = (k: string, x: React.ReactNode) => x ? <div className="grid gap-1 border-b border-line py-3 sm:grid-cols-[11rem_1fr]"><dt className="font-semibold">{k}</dt><dd className="whitespace-pre-line">{x}</dd></div> : null;
  return <Shell><Crumbs items={[["Sponsorships", "/sponsorships"], [c.title, `/sponsorships/${c.id}`]]} /><div className="mx-auto max-w-3xl">
    <h1>{c.title}</h1><p className="mt-1 flex flex-wrap items-center gap-2 text-muted">{c.brand}{c.brandVerified ? <Verified /> : <span className="text-sm">(not verified yet)</span>}{c.isDemo && <DemoTag />}</p>
    <p className="mt-4 text-2xl font-bold">{payText(c)} <span className="text-base font-normal text-muted">per creator, {c.creatorsWanted} wanted</span></p>
    {c.reason && <p className="mt-2">{c.reason}</p>}
    <div className="mt-5"><ApplyPanel c={JSON.parse(JSON.stringify(c))} actor={!v ? "guest" : isBrand(v.org) ? "brand" : "creator"} feeBps={cfg.fees.creator_marketplace_bps} /></div>
    <dl className="mt-7">{row("About", c.summary)}{row("What to make", c.deliverables)}{row("Formats", c.formats.map((f) => FORMATS[f]?.label ?? f).join(", "))}{row("Platforms", c.platforms.length ? <span className="flex gap-3">{c.platforms.map((p) => <PlatformIcon key={p} p={p} />)}</span> : "Any")}{row("Where", `${MODE[c.mode]}${c.city ? `, ${c.city}` : ""}${c.distanceMiles != null && c.mode !== "remote" ? ` (about ${c.distanceMiles} miles from you)` : ""}`)}{row("Deadline", dateText(c.deadline))}{row("Audience", c.targetAudience)}{row("Topics", c.niches.map((n) => n.label).join(", "))}{row("Usage rights", c.usageRights)}{row("Exclusivity", c.exclusivity)}{row("Repeat work", c.recurring ? "Yes, this could become regular" : null)}</dl>
    <p className="mt-5 text-sm text-muted">Paid posts must be clearly labelled as advertising. See our <a className="link" href="/guides/disclosing-paid-content">guide to disclosure</a>.</p></div></Shell>;
}
