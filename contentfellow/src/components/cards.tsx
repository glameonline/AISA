"use client";
import Link from "next/link";
import { BadgeCheck, Heart, Star } from "lucide-react";
import type { ReactNode } from "react";
import { PlatformIcon } from "./platform";
import type { CreatorCard as Card } from "@/lib/search";
import type { CampaignCard } from "@/lib/campaigns";
import { compact } from "@/lib/units";
import { money } from "@/lib/money";
const TINT = ["#fde4cf", "#dbe7f3", "#e3ead9", "#f3dede", "#e6e0ef", "#f2e8c9"];
export function Avatar({ name, src, size = 56 }: { name: string; src?: string | null; size?: number }) {
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return src ? <img src={src} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-xl object-cover" style={{ width: size, height: size }} /> : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-xl font-bold" style={{ width: size, height: size, background: TINT[h % TINT.length], fontSize: size * 0.36 }}>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>;
}
export const priceText = (c: Card) => (c.priceMinor == null ? "Price on request" : money(c.priceMinor, c.currency));
export const Verified = () => <span className="inline-flex" title="Identity checked by ContentFellow"><BadgeCheck size={17} className="text-biz" role="img" aria-label="Verified" /></span>;
export const DemoTag = () => <span className="rounded bg-soft px-1.5 text-xs font-medium text-muted">Demo</span>;
const AVAIL: Record<string, string> = { available: "Available", limited: "Limited availability", unavailable: "Not available now" };
const SOURCE: Record<string, string> = { verified_api: "verified", public: "public figure", self_reported: "reported by creator", estimated: "estimate" };

export function CreatorCardView({ c, active, onHover, onOpen, saved, onSave, compare, onCompare, href, compactView }: { c: Card; active?: boolean; onHover?: (on: boolean) => void; onOpen?: () => void; saved?: boolean; onSave?: () => void; compare?: boolean; onCompare?: () => void; href?: string; compactView?: boolean }) {
  const link = href ?? `/creator/${c.slug}`;
  return <article className={`card relative p-4 transition-colors ${active ? "border-ink" : "hover:border-ink/35"}`} onMouseEnter={() => onHover?.(true)} onMouseLeave={() => onHover?.(false)} data-creator={c.id}>
    {c.label && <p className="mb-2 text-sm font-semibold text-orange-ink">{c.label}</p>}
    <div className="flex gap-3">
      <Avatar name={c.name} src={c.avatar} />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1.5 leading-tight">
          <Link href={link} prefetch={false} className="truncate after:absolute after:inset-0 after:rounded-2xl" onClick={(e) => { if (onOpen && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onOpen(); } }}>{c.name}</Link>{c.verified && <Verified />}{c.isDemo && <DemoTag />}</h3>
        <p className="truncate text-sm text-muted">{c.niches[0]?.label ?? "General"}{c.niches.length > 1 && ` +${c.niches.length - 1}`}</p>
        <p className="truncate text-sm text-muted">{[c.city, c.country].filter(Boolean).join(", ") || "Location not given"}{c.distanceMiles != null && ` · about ${c.distanceMiles.toLocaleString("en-GB")} mi`}</p>
      </div>
      <div className="shrink-0 text-right"><p className="font-bold">{c.priceMinor == null ? "Ask" : priceText(c)}</p><p className="text-xs text-muted">{c.priceMinor == null ? "for a price" : "from"}</p></div>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
      <span className="flex items-center gap-2">{c.channels.map((ch, i) => <PlatformIcon key={i} p={ch.platform} size={16} />)}</span>
      {c.followers != null ? <span title={SOURCE[c.metricSource]}><b>{compact(c.followers)}</b> followers</span> : <span className="text-muted">Followers not given</span>}
      {c.avgViews != null && <span><b>{compact(c.avgViews)}</b> avg views</span>}
      {c.engagement != null && <span><b>{(c.engagement * 100).toFixed(1)}%</b> engagement</span>}
      {c.rating != null && c.ratingCount > 0 && <span className="flex items-center gap-1"><Star size={14} className="fill-orange text-orange" aria-hidden /><b>{Number(c.rating).toFixed(1)}</b> ({c.ratingCount})</span>}
    </div>
    {!compactView && c.reason && <p className="mt-2 text-sm">{c.reason}</p>}
    {c.outside && <p className="mt-2 inline-block rounded-md border border-dashed border-ink/60 px-2 py-0.5 text-sm font-medium">Outside your radius</p>}
    <div className="relative mt-3 flex items-center gap-2">
      {onSave && <button type="button" className="btn-plain btn-sm" aria-pressed={!!saved} onClick={onSave}><Heart size={16} aria-hidden className={saved ? "fill-orange text-orange" : ""} />{saved ? "Saved" : "Save"}</button>}
      {onCompare && <button type="button" className={compare ? "btn btn-sm bg-ink text-white" : "btn-quiet btn-sm"} aria-pressed={!!compare} onClick={onCompare}>{compare ? "Comparing" : "Compare"}</button>}
      <span className="ml-auto text-sm text-muted">{AVAIL[c.availability]}</span>
    </div>
  </article>;
}
export const MODE: Record<string, string> = { onsite: "In person", remote: "From anywhere", hybrid: "In person or remote" };
export const payText = (c: { payMinMinor: number; payMaxMinor: number; currency: string }) => (c.payMinMinor === c.payMaxMinor || !c.payMinMinor ? money(c.payMaxMinor, c.currency) : `${money(c.payMinMinor, c.currency)}–${money(c.payMaxMinor, c.currency)}`);
export function CampaignCardView({ c, active, onHover, onOpen, onSave, href, children }: { c: CampaignCard; active?: boolean; onHover?: (on: boolean) => void; onOpen?: () => void; onSave?: () => void; href?: string; children?: ReactNode }) {
  return <article className={`card relative p-4 transition-colors ${active ? "border-ink" : "hover:border-ink/35"}`} onMouseEnter={() => onHover?.(true)} onMouseLeave={() => onHover?.(false)}>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="leading-snug"><Link href={href ?? `/sponsorships/${c.id}`} prefetch={false} className="after:absolute after:inset-0 after:rounded-2xl" onClick={(e) => { if (onOpen && !e.metaKey && !e.ctrlKey) { e.preventDefault(); onOpen(); } }}>{c.title}</Link></h3>
      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">{c.brand}{c.brandVerified && <Verified />}{c.isDemo && <DemoTag />}</p></div><div className="shrink-0 text-right"><p className="font-bold">{payText(c)}</p><p className="text-xs text-muted">per creator</p></div></div>
    <p className="mt-2 text-sm text-muted">{MODE[c.mode]}{c.city && ` · ${c.city}`}{c.distanceMiles != null && c.mode !== "remote" && ` · about ${c.distanceMiles.toLocaleString("en-GB")} mi`}{c.deadline && ` · by ${new Date(c.deadline + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}</p>
    <div className="mt-2 flex items-center gap-2">{c.platforms.map((p) => <PlatformIcon key={p} p={p} size={16} />)}{c.niches.slice(0, 2).map((n) => <span key={n.slug} className="tag">{n.label}</span>)}</div>
    {c.reason && <p className="mt-2 text-sm">{c.reason}</p>}
    {(onSave || c.applied || children) && <div className="relative mt-3 flex items-center gap-2">{onSave && <button type="button" className="btn-plain btn-sm" aria-pressed={c.saved} onClick={onSave}><Heart size={16} aria-hidden className={c.saved ? "fill-orange text-orange" : ""} />{c.saved ? "Saved" : "Save"}</button>}{c.applied && <span className="tag">Applied: {c.applied}</span>}{children}</div>}
  </article>;
}
