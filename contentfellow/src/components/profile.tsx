import Link from "next/link";
import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { PlatformIcon } from "./platform";
import { Avatar, Verified, DemoTag } from "./cards";
import type { CreatorProfile, PackageView } from "@/lib/search";
import { compact, FORMATS, PLATFORM_LABEL } from "@/lib/units";
import { money } from "@/lib/money";
const SOURCE: Record<string, string> = { verified_api: "Verified by the platform", public: "Public figure", self_reported: "Reported by the creator", estimated: "Estimate", missing: "Not provided" };
const date = (d: string | Date) => new Date(typeof d === "string" && d.length === 10 ? d + "T12:00:00Z" : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const packPrice = (p: PackageView) => p.price_type === "quote" || p.price_minor == null ? "Price on request" : p.price_type === "range" && p.price_max_minor ? `${money(p.price_minor, p.currency)}–${money(p.price_max_minor, p.currency)}` : `${p.price_type === "from" ? "From " : ""}${money(p.price_minor, p.currency)}`;
const EXTRA: Record<string, string> = { travel_minor: "Travel", revision_minor: "Extra revision", rush_minor: "Rush delivery", licence_minor: "Paid-ad licence", exclusivity_minor: "Exclusivity" };
const regionName = (c: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };
const langName = (c: string) => { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(c) ?? c; } catch { return c; } };

/** The same body on the public media kit page and in the panel over the map. */
export function ProfileBody({ p, actions, book, titleAs: H = "h1" }: { p: CreatorProfile; actions?: ReactNode; book?: (k: PackageView) => ReactNode; titleAs?: "h1" | "h2" }) {
  const aud = Object.entries(p.audience.countries).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return <div>
    <div className="flex flex-wrap items-start gap-4"><Avatar name={p.name} src={p.avatar} size={84} />
      <div className="min-w-0 flex-1"><H className="flex flex-wrap items-center gap-2 text-2xl! leading-tight">{p.name}{p.verified && <Verified />}{p.isDemo && <DemoTag />}</H>
        {p.headline && <p className="mt-0.5">{p.headline}</p>}
        <p className="mt-1 text-sm text-muted">{[p.city, p.country].filter(Boolean).join(", ")}{p.onsiteOk && ` · travels up to ${p.travelMiles.toLocaleString("en-GB")} miles`}{p.remoteOk && " · works remotely"}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{p.niches.map((n) => <span key={n.slug} className="tag">{n.label}</span>)}</div></div></div>
    {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
    {!p.claimed && <p className="mt-4 rounded-xl bg-soft px-4 py-3 text-[0.95rem]">This profile was added from public information and has not been claimed. It cannot be booked until the creator joins. Is this you? <Link className="link" href="/contact?topic=claim">Claim this profile</Link></p>}
    {p.bio && <p className="mt-5 max-w-[65ch] whitespace-pre-line">{p.bio}</p>}
    <h2 className="mt-7 mb-2 text-lg!">Channels</h2>
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Channel</th><th>Followers</th><th>Avg views</th><th>Engagement</th><th>Source</th></tr></thead><tbody>{p.channels.map((c, i) => <tr key={i}><td><span className="flex items-center gap-2"><PlatformIcon p={c.platform} label={false} />{c.url ? <a className="link" href={c.url} target="_blank" rel="nofollow noopener noreferrer">{PLATFORM_LABEL[c.platform]}</a> : PLATFORM_LABEL[c.platform]}</span></td><td className="tabular-nums">{c.followers == null ? "Not given" : c.followers.toLocaleString("en-GB")}</td><td className="tabular-nums">{c.avgViews == null ? "Not given" : compact(c.avgViews)}</td><td className="tabular-nums">{c.engagement == null ? "Not given" : `${(c.engagement * 100).toFixed(1)}%`}</td><td className="text-muted">{SOURCE[c.source]}{c.at && <span className="block">{date(c.at)}</span>}</td></tr>)}</tbody></table></div>
    <h2 className="mt-7 mb-2 text-lg!">Packages</h2>
    {p.packages.length ? <ul className="space-y-3">{p.packages.map((k) => <li key={k.id} className="card p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="flex items-center gap-2">{k.platform && <PlatformIcon p={k.platform} size={16} />}{k.title}</h3><p className="text-sm text-muted">{FORMATS[k.kind]?.label ?? "Custom service"} · {k.delivery_days} days · {k.revisions} revision{k.revisions === 1 ? "" : "s"}</p></div><p className="shrink-0 font-bold">{packPrice(k)}</p></div>
      {k.description && <p className="mt-2 text-[0.95rem]">{k.description}</p>}<p className="mt-2 text-sm text-muted">Usage: {k.usage_rights || "To be agreed"}</p>
      {Object.values(k.extras).some(Boolean) && <p className="mt-1 text-sm text-muted">Extras: {Object.entries(k.extras).filter(([, v]) => v).map(([x, v]) => `${EXTRA[x] ?? x} ${money(v, k.currency)}`).join(" · ")}</p>}{book && p.claimed && <div className="mt-3">{book(k)}</div>}</li>)}</ul> : <p className="text-muted">No set packages. Ask for a custom quote.</p>}
    {!!aud.length && <><h2 className="mt-7 mb-2 text-lg!">Audience</h2><ul className="max-w-md space-y-1.5">{aud.map(([c, x]) => <li key={c} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-2 text-sm"><span className="truncate">{regionName(c)}</span><span className="h-2.5 rounded-full bg-soft"><span className="block h-full rounded-full bg-orange" style={{ width: `${x * 100}%` }} /></span><span className="text-right tabular-nums">{Math.round(x * 100)}%</span></li>)}</ul><p className="hint">{SOURCE[p.audience.source ?? "missing"]}{p.audience.asOf && `, ${date(p.audience.asOf)}`}</p></>}
    {!!p.content.length && <><h2 className="mt-7 mb-2 text-lg!">Recent content</h2><ul className="space-y-1.5">{p.content.map((c, i) => <li key={i} className="flex items-center gap-2 text-[0.95rem]"><PlatformIcon p={c.platform} size={15} />{c.url ? <a className="link" href={c.url} target="_blank" rel="nofollow noopener noreferrer">{c.title}</a> : c.title}{c.views != null && <span className="text-sm text-muted">{compact(c.views)} views</span>}</li>)}</ul></>}
    <h2 className="mt-7 mb-2 text-lg!">Reviews</h2>
    {p.reviews.length ? <ul className="space-y-3">{p.reviews.map((r, i) => <li key={i}><p className="flex items-center gap-1 font-semibold"><Star size={15} className="fill-orange text-orange" aria-hidden />{r.rating} out of 5 <span className="text-sm font-normal text-muted">{date(r.created_at)}</span></p>{r.body && <p className="max-w-[65ch]">{r.body}</p>}</li>)}</ul> : <p className="text-muted">No reviews yet. Only brands that completed a booking can leave one.</p>}
    <h2 className="mt-7 mb-2 text-lg!">Good to know</h2>
    <ul className="space-y-1 text-[0.95rem]"><li>{p.completed} booking{p.completed === 1 ? "" : "s"} completed on ContentFellow{p.previousSponsorships ? `, and ${p.previousSponsorships} earlier sponsorships reported by the creator` : ""}.</li><li>Languages: {p.languages.map(langName).join(", ")}.</li>{p.away.length ? <li>Away: {p.away.map((a) => `${date(a.starts)} to ${date(a.ends)}`).join("; ")}.</li> : <li>No dates blocked out.</li>}</ul>
  </div>;
}
