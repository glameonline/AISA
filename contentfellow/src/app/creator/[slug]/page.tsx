import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Shell } from "@/components/site";
import { ProfileBody } from "@/components/profile";
import { CreatorActions } from "@/components/booking-dialogs";
import { Crumbs } from "@/components/crumbs";
import { JsonLd } from "@/components/ui";
import { getCreator } from "@/lib/search";
import { currentActor } from "@/lib/ui-data";
import { getViewer } from "@/lib/session";
import { absolute } from "@/lib/jsonld";
import { countEvent } from "@/lib/metrics";
const load = cache(async (slug: string) => { const v = await getViewer(); return getCreator(decodeURIComponent(slug), v ? { userId: v.userId, orgId: v.org?.id } : null); });
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await load((await params).slug); if (!p) return { title: "Creator not found", robots: { index: false } };
  const niche = p.niches[0]?.label ?? "Content", thin = p.bio.length < 80 || !p.packages.length || !p.namePublic || !p.claimed || p.status !== "approved" || p.isDemo;
  return { title: `${p.name}: ${niche} creator${p.city ? ` in ${p.city}` : ""}`, description: (p.headline || p.bio || `${niche} creator on ContentFellow`).slice(0, 155), alternates: { canonical: `/creator/${p.slug}` }, robots: thin ? { index: false, follow: true } : undefined, openGraph: { type: "profile", images: p.avatar ? [p.avatar] : undefined } };
}
export default async function Page({ params }: P) {
  const p = await load((await params).slug); if (!p) notFound();
  const me = await currentActor(); void countEvent("profile_view", `/creator/${p.slug}`);
  return <Shell><Crumbs items={[["Find creators", "/marketplace"], [p.name, `/creator/${p.slug}`]]} />
    {p.namePublic && p.status === "approved" && !p.isDemo && <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: { "@type": "Person", name: p.name, description: p.headline || undefined, url: absolute(`/creator/${p.slug}`), sameAs: p.channels.map((c) => c.url).filter(Boolean), makesOffer: p.packages.filter((k) => k.price_minor && k.price_type === "fixed").map((k) => ({ "@type": "Offer", name: k.title, price: (k.price_minor! / 100).toFixed(2), priceCurrency: k.currency })) } }} />}
    <div className="mx-auto max-w-3xl">{p.status !== "approved" && <p className="mb-5 rounded-xl bg-orange-soft px-4 py-3">Only you can see this page. It goes public once your profile is approved.</p>}
      <ProfileBody p={p} actions={<CreatorActions creator={p} actor={me.actor} saved={me.savedIds.includes(p.id)} />} book={(k) => <CreatorActions creator={p} actor={me.actor} pack={k} />} /></div></Shell>;
}
