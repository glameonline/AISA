"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { List, Map as MapIcon, SlidersHorizontal, X } from "lucide-react";
import { call, Dialog, Field, Status, toMinor } from "./client";
import { MapView, type MapConfig } from "./map";
import { WhereInput } from "./where";
import { apiQuery, briefQuery, RadiusSelect, toPins, TopicSelect, type Topic } from "./finder";
import { CreatorCardView, priceText } from "./cards";
import { ProfileBody } from "./profile";
import { CreatorActions, type Actor } from "./booking-dialogs";
import { PlatformIcon } from "./platform";
import { compact, FORMATS, PLATFORM_LABEL, PLATFORMS } from "@/lib/units";
import { money } from "@/lib/money";
import type { CreatorCard, CreatorProfile } from "@/lib/search";

export interface MarketData { total: number; insideCount: number; outsideCount: number; creators: CreatorCard[]; hint: string | null; capped: boolean }
export interface MarketProps { config: MapConfig; topics: Topic[]; types: { slug: string; label: string }[]; tiers: { slug: string; label: string }[]; countries: { code: string; name: string }[]; initial: MarketData | null; query: string; actor: Actor; savedIds: string[]; demo: boolean; base?: string }
const SORTS: [string, string][] = [["match", "Best match"], ["price", "Lowest price"], ["distance", "Nearest"], ["views", "Most views"], ["engagement", "Highest engagement"], ["rating", "Highest rated"], ["available", "Available first"]];
const EXTRA_KEYS = ["platforms", "formats", "type", "tier", "minFollowers", "minViews", "minEngagement", "language", "audience", "verified", "available", "instant", "mode", "objective", "by", "q", "strict"];
const PAGE = 12;

export function Market({ config, topics, types, tiers, countries, initial, query, actor, savedIds, base = "/marketplace" }: MarketProps) {
  const [q, setQ] = useState(() => new URLSearchParams(query)), [data, setData] = useState<MarketData | null>(initial), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null), [pin, setPin] = useState<string | null>(null), [open, setOpen] = useState<string | null>(q.get("open")), [filters, setFilters] = useState(false), [view, setView] = useState<"split" | "list" | "map">((q.get("view") as "list") || "split"), [mobileMap, setMobileMap] = useState(false);
  const [saved, setSaved] = useState(() => new Set(savedIds)), [compare, setCompare] = useState<string[]>([]), [showCompare, setShowCompare] = useState(false), [follow, setFollow] = useState(true), [note, setNote] = useState<string | null>(null), [offset, setOffset] = useState(0);
  const first = useRef(!!initial), seq = useRef(0), [fitKey, setFitKey] = useState("0"), carousel = useRef<HTMLDivElement>(null);
  const change = useCallback((set: Record<string, string | null>, keepMap = false) => {
    setQ((old) => { const n = new URLSearchParams(old); if (!keepMap) n.delete("bbox"); n.delete("open"); for (const [k, v] of Object.entries(set)) if (v == null || v === "") n.delete(k); else n.set(k, v); return n; });
    setPin(null); setOffset(0);
  }, []);
  useEffect(() => { // address bar mirrors the search, so refresh, back and sign-up keep it
    const p = new URLSearchParams(q); if (open) p.set("open", open); else p.delete("open"); if (view !== "split") p.set("view", view); else p.delete("view");
    window.history.replaceState(window.history.state, "", `${base}${p.size ? "?" + p : ""}`);
  }, [q, open, view, base]);
  useEffect(() => {
    if (first.current) { first.current = false; setFitKey("init"); return; }
    const n = ++seq.current; setBusy(true); setError(null);
    call<MarketData>(`/api/creators?${apiQuery(q)}&limit=${PAGE}&offset=${offset}`).then((r) => {
      if (n !== seq.current) return;
      setData((old) => (offset && old ? { ...r, creators: [...old.creators, ...r.creators.filter((c) => !old.creators.some((x) => x.id === c.id))] } : r));
      if (!offset && !q.get("bbox")) setFitKey(String(n));
    }).catch((e) => n === seq.current && setError(e.code === "login_required" ? "login" : e.message)).finally(() => n === seq.current && setBusy(false));
  }, [q, offset]);

  const list = useMemo(() => data?.creators ?? [], [data]), pins = useMemo(() => toPins(list), [list]);
  const lat = q.get("lat"), lon = q.get("lon"), label = q.get("label");
  const biz = useMemo(() => (lat && lon ? { lat: Number(lat), lon: Number(lon), name: label ?? "Your location" } : null), [lat, lon, label]);
  const scope = q.get("scope") ?? "radius", miles = scope === "radius" ? q.get("miles") ?? "25" : scope, radius = biz && scope === "radius" && !q.get("bbox") ? Number(miles) : null;
  const more = EXTRA_KEYS.filter((k) => q.get(k)).length;
  const toggleSave = async (id: string) => {
    if (actor.kind === "guest") { location.assign(`/register?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
    const on = !saved.has(id);
    try { await call("/api/saved", { action: "toggle", creatorId: id, on }); setSaved((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; }); } catch (e) { setNote((e as Error).message); }
  };
  const showPin = (id: string) => { setPin(id); setActive(id); if (innerWidth < 1024) requestAnimationFrame(() => carousel.current?.querySelector(`[data-slide="${id}"]`)?.scrollIntoView({ inline: "center", block: "nearest" })); else document.querySelector(`[data-creator="${id}"]`)?.scrollIntoView({ block: "nearest" }); };
  const pinned = list.find((c) => c.id === pin);
  const summary = data ? `${data.total}${data.capped ? "+" : ""} creator${data.total === 1 ? "" : "s"}${radius && data.outsideCount ? `, ${data.outsideCount} just outside your radius` : ""}` : "";

  return <div>
    <div className="border-b border-line bg-white"><div className="mx-auto grid max-w-[100rem] grid-cols-2 items-end gap-3 px-4 py-3 md:grid-cols-[minmax(14rem,1.5fr)_1fr_1fr_1fr_auto] lg:px-6">
      <div className="col-span-2 md:col-span-1"><WhereInput config={config} initial={label ?? ""} label="Near" onPick={(w) => w ? change({ lat: String(w.lat), lon: String(w.lon), label: w.label.slice(0, 80), country: w.country, biz: w.business ? "1" : null, ...(w.business?.topic ? { niches: w.business.topic } : {}), ...(scope !== "radius" ? {} : { miles: q.get("miles") ?? "25" }) }) : null} /></div>
      <Field label="Topic"><TopicSelect topics={topics} value={q.get("niches")?.split(",")[0] ?? ""} onChange={(v) => change({ niches: v })} /></Field>
      <Field label="Distance"><RadiusSelect value={miles} onChange={(v) => (v === "country" || v === "world" ? change({ scope: v, miles: null }) : change({ scope: null, miles: v }))} /></Field>
      <Field label="Budget"><BudgetInput key={q.get("budget") ?? ""} value={q.get("budget")} currency={q.get("currency") ?? "GBP"} onChange={(b, c) => change({ budget: b, currency: c })} /></Field>
      <button type="button" className="btn-plain" onClick={() => setFilters(true)}><SlidersHorizontal size={18} aria-hidden />Filters{more > 0 && <span className="rounded-full bg-ink px-2 text-sm text-white">{more}</span>}</button>
    </div></div>

    <div className={`mx-auto max-w-[100rem] ${view === "split" ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]" : ""}`}>
      <section aria-label="Results" className={`px-4 py-4 lg:px-6 ${view === "map" ? "lg:hidden" : ""}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-lg! font-bold" aria-live="polite">{busy && !data ? "Searching…" : summary || "Find creators"}</h1>
          <div className="flex items-center gap-2"><label className="sr-only" htmlFor="sort">Sort by</label><select id="sort" className="field min-h-9 w-auto py-1 text-sm" value={q.get("sort") ?? "match"} onChange={(e) => change({ sort: e.target.value === "match" ? null : e.target.value }, true)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <div className="hidden rounded-lg border border-line p-0.5 lg:flex" role="group" aria-label="Layout">{(["split", "list", "map"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} className="min-h-8 rounded-md px-2.5 text-sm font-medium aria-pressed:bg-ink aria-pressed:text-white" onClick={() => { setView(v); setFitKey(v + Date.now()); }}>{{ split: "Both", list: "List", map: "Map" }[v]}</button>)}</div></div></div>
        <Active q={q} change={change} topics={topics} />
        {error === "login" ? <p className="mb-3 rounded-xl bg-soft px-4 py-3">You have seen the results we show visitors. <Link className="link" href={`/register?next=${encodeURIComponent(base + "?" + q)}`}>Create a free account</Link> to see the rest.</p> : <Status error={error} />}
        {note && <Status error={note} />}
        {!data && busy ? <div className="grid gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>
          : data && !list.length ? <div className="rounded-2xl bg-soft px-6 py-10 text-center"><p className="font-semibold">No creators found</p><p className="mx-auto mt-1 max-w-md text-muted">{data.hint}</p><div className="mt-4 flex flex-wrap justify-center gap-2">{scope === "radius" && <button className="btn-plain" onClick={() => change({ miles: "100", strict: null })}>Search 100 miles</button>}{more > 0 && <button className="btn-plain" onClick={() => change(Object.fromEntries(EXTRA_KEYS.map((k) => [k, null])))}>Clear filters</button>}{q.get("budget") && <button className="btn-plain" onClick={() => change({ budget: null })}>Remove budget</button>}</div></div>
          : <div className={`grid grid-cols-[minmax(0,1fr)] gap-3 ${busy ? "opacity-60" : ""} ${view === "list" ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>{list.map((c) => <CreatorCardView key={c.id} c={c} active={active === c.id} onHover={(on) => setActive(on ? c.id : null)} onOpen={() => setOpen(c.id)} saved={saved.has(c.id)} onSave={() => toggleSave(c.id)} compare={compare.includes(c.id)} onCompare={() => setCompare((x) => (x.includes(c.id) ? x.filter((y) => y !== c.id) : x.length < 4 ? [...x, c.id] : x))} />)}</div>}
        {data && list.length < data.total && error !== "login" && <button className="btn-plain mt-4 w-full" disabled={busy} onClick={() => setOffset(list.length)}>{busy ? "Loading…" : `Show more (${data.total - list.length} left)`}</button>}
        {!!list.length && <p className="mt-4 text-sm text-muted">Distances are approximate, measured from each creator’s town centre. The match order weighs topic, audience, budget, views, distance and reliability. It is not a prediction of results.{q.get("budget") && <> <Link className="link" href={`/brand/planner?${apiQuery(q)}`}>Plan a campaign with this budget</Link></>}</p>}
      </section>
      <div className={`${mobileMap ? "fixed inset-0 z-40 bg-white" : "hidden"} ${view === "list" ? "lg:hidden" : "lg:sticky lg:top-16 lg:z-0 lg:block lg:h-[calc(100dvh-4rem)]"}`}>
        {(mobileMap || view !== "list") && <MapView config={config} className="h-full" label="Map of creators" pins={pins} business={biz} radiusMiles={radius} activeId={active ?? pin} onPin={showPin} fitKey={fitKey + mobileMap} onMoved={(bbox) => { if (follow) { change({ bbox }, true); } }} />}
        <label className="absolute top-3 left-3 flex min-h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium shadow-sm"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />Search as I move the map</label>
        {mobileMap && <button className="btn-plain btn-sm absolute top-3 right-14 shadow-sm lg:hidden" onClick={() => setMobileMap(false)}><List size={16} aria-hidden />List</button>}
        {pinned && <div className="absolute bottom-8 left-4 hidden w-96 shadow-xl lg:block"><button className="absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-full bg-white hover:bg-soft" aria-label="Close preview" onClick={() => { setPin(null); setActive(null); }}><X size={16} /></button><PinPreview c={pinned} saved={saved.has(pinned.id)} onSave={() => toggleSave(pinned.id)} onOpen={() => setOpen(pinned.id)} /></div>}
        {mobileMap && !!list.length && <div ref={carousel} className="absolute inset-x-0 bottom-7 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:hidden" onScroll={(e) => { const el = e.currentTarget, i = Math.round(el.scrollLeft / (el.firstElementChild!.clientWidth + 12)); if (list[i] && list[i].id !== active) setActive(list[i].id); }}>{list.map((c) => <div key={c.id} data-slide={c.id} className="w-[86vw] max-w-sm shrink-0 snap-center"><PinPreview c={c} saved={saved.has(c.id)} onSave={() => toggleSave(c.id)} onOpen={() => setOpen(c.id)} /></div>)}</div>}
      </div>
    </div>
    {!mobileMap && !open && <button className="btn fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-ink px-5 text-white shadow-lg lg:hidden" onClick={() => setMobileMap(true)}><MapIcon size={18} aria-hidden />Map</button>}
    {compare.length > 0 && <div className="fixed right-4 bottom-5 z-30 flex items-center gap-2 rounded-xl border border-line bg-white p-2 shadow-lg"><span className="px-2 text-sm">{compare.length} selected</span><button className="btn-primary btn-sm" disabled={compare.length < 2} onClick={() => setShowCompare(true)}>Compare</button><button className="btn-quiet btn-sm" onClick={() => setCompare([])}>Clear</button></div>}
    {showCompare && <Compare list={list.filter((c) => compare.includes(c.id))} onClose={() => setShowCompare(false)} />}
    {filters && <Filters q={q} types={types} tiers={tiers} countries={countries} onClose={() => setFilters(false)} onApply={(v) => { change(v); setFilters(false); }} onBrief={(b) => { setQ(b); setOffset(0); setFilters(false); }} signedIn={actor.kind === "brand"} biz={biz} />}
    {open && <ProfilePanel id={open} actor={actor} saved={saved.has(open)} onClose={() => setOpen(null)} />}
  </div>;
}
function BudgetInput({ value, currency, onChange }: { value: string | null; currency: string; onChange: (b: string | null, c: string) => void }) {
  const [t, setT] = useState(value ? String(Number(value) / 100) : ""), go = (c = currency) => { const m = toMinor(t); if (String(m || "") !== (value ?? "") || c !== currency) onChange(m ? String(m) : null, c); };
  return <span className="flex"><select aria-label="Currency" className="field w-15 rounded-r-none border-r-0 px-1.5" value={currency} onChange={(e) => go(e.target.value)}><option value="GBP">£</option><option value="USD">$</option><option value="EUR">€</option></select><input className="field min-w-0 rounded-l-none" inputMode="decimal" placeholder="Any" value={t} onChange={(e) => setT(e.target.value)} onBlur={() => go()} onKeyDown={(e) => e.key === "Enter" && go()} /></span>;
}
function PinPreview({ c, saved, onSave, onOpen }: { c: CreatorCard; saved: boolean; onSave: () => void; onOpen: () => void }) {
  return <div className="rounded-2xl shadow-lg [&_article]:border-ink/20"><CreatorCardView c={c} saved={saved} onSave={onSave} onOpen={onOpen} active /><button className="sr-only" onClick={onOpen}>View profile</button></div>;
}
function Active({ q, change, topics }: { q: URLSearchParams; change: (s: Record<string, string | null>) => void; topics: Topic[] }) {
  const items: [string, string][] = [], add = (k: string, t: string) => q.get(k) && items.push([k, t]);
  if ((q.get("niches")?.split(",").length ?? 0) > 1) add("niches", q.get("niches")!.split(",").map((s) => topics.find((t) => t.slug === s)?.label ?? s).join(", "));
  add("platforms", (q.get("platforms") ?? "").split(",").map((p) => PLATFORM_LABEL[p as "youtube"] ?? p).join(", ")); add("formats", (q.get("formats") ?? "").split(",").map((f) => FORMATS[f]?.label ?? f).join(", ")); add("tier", `Size: ${q.get("tier")}`); add("type", `Type: ${q.get("type")?.replace(/[-_]/g, " ")}`); add("strict", "Only inside my radius"); add("verified", "Verified only"); add("bbox", "Map area"); add("mode", q.get("mode") === "onsite" ? "Can visit in person" : "Works remotely"); add("language", `Language: ${q.get("language")}`); add("audience", `Audience in ${q.get("audience")}`); add("minFollowers", `${compact(Number(q.get("minFollowers")))}+ followers`); add("minViews", `${compact(Number(q.get("minViews")))}+ views`); add("minEngagement", `${q.get("minEngagement")}%+ engagement`); add("available", "Available now"); add("instant", "Instant booking"); add("q", `Name: ${q.get("q")}`); add("by", `Free before ${q.get("by")}`);
  if (!items.length) return null;
  return <ul className="mb-3 flex flex-wrap gap-2">{items.map(([k, t]) => <li key={k}><button className="chip" onClick={() => change({ [k]: null })} aria-label={`Remove filter: ${t}`}>{t}<X size={14} aria-hidden /></button></li>)}</ul>;
}
function Filters({ q, types, tiers, countries, onClose, onApply, onBrief, signedIn, biz }: { q: URLSearchParams; types: { slug: string; label: string }[]; tiers: { slug: string; label: string }[]; countries: { code: string; name: string }[]; onClose: () => void; onApply: (v: Record<string, string | null>) => void; onBrief: (q: URLSearchParams) => void; signedIn: boolean; biz: { lat: number; lon: number; name: string } | null }) {
  const [words, setWords] = useState(""), [err, setErr] = useState<string | null>(null), [ok, setOk] = useState<string | null>(null), g = (k: string) => q.get(k) ?? "";
  return <Dialog wide title="Filters" onClose={onClose}>
    <form className="mb-5 rounded-xl bg-soft p-4" onSubmit={async (e) => { e.preventDefault(); try { const { brief, place } = await call("/api/brief", { text: words }); onBrief(briefQuery(brief, place ?? (biz ? { ...biz, label: biz.name, country: q.get("country") } : null))); } catch (x) { setErr((x as Error).message); } }}><Field label="Describe what you need"><input className="field" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Micro food creators on TikTok in Leeds for £300" maxLength={600} /></Field><button className="btn-plain btn-sm mt-2" disabled={words.trim().length < 3}>Set filters for me</button><Status error={err} /></form>
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), s = (k: string) => String(f.get(k) ?? "").trim() || null; onApply({ platforms: f.getAll("platforms").join() || null, formats: s("formats"), type: s("type"), tier: s("tier"), minFollowers: s("minFollowers"), minViews: s("minViews"), minEngagement: s("minEngagement"), language: s("language"), audience: s("audience"), verified: s("verified"), available: s("available"), instant: s("instant"), strict: s("strict"), mode: s("mode"), objective: s("objective"), by: s("by"), q: s("q") }); }}>
      <fieldset><legend className="label">Platforms</legend><div className="flex flex-wrap gap-2">{PLATFORMS.map((p) => <label key={p} className="chip cursor-pointer has-checked:border-ink has-checked:bg-ink has-checked:text-white"><input type="checkbox" className="sr-only" name="platforms" value={p} defaultChecked={g("platforms").split(",").includes(p)} />{PLATFORM_LABEL[p]}</label>)}</div></fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="What should they make?"><select name="formats" className="field" defaultValue={g("formats")}><option value="">Anything</option>{Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select></Field>
        <Field label="In person or remote?"><select name="mode" className="field" defaultValue={g("mode")}><option value="">Either</option><option value="onsite">Must visit in person</option><option value="remote">Remote is fine</option></select></Field>
        <Field label="Creator size"><select name="tier" className="field" defaultValue={g("tier")}><option value="">Any size</option>{tiers.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}</select></Field>
        <Field label="Creator type"><select name="type" className="field" defaultValue={g("type")}><option value="">Any type</option>{types.map((t) => <option key={t.slug} value={t.slug}>{t.label}</option>)}</select></Field>
        <Field label="Your main goal"><select name="objective" className="field" defaultValue={g("objective")}><option value="">Not sure</option><option value="awareness">Get noticed</option><option value="visits">Bring people in</option><option value="sales">Sell more</option><option value="content">Get content to use</option></select></Field>
        <Field label="Audience mostly in"><select name="audience" className="field" defaultValue={g("audience")}><option value="">Any country</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
        <Field label="Minimum followers"><input name="minFollowers" type="number" min={0} className="field" defaultValue={g("minFollowers")} /></Field><Field label="Minimum average views"><input name="minViews" type="number" min={0} className="field" defaultValue={g("minViews")} /></Field>
        <Field label="Minimum engagement (%)"><input name="minEngagement" type="number" min={0} max={100} step="0.1" className="field" defaultValue={g("minEngagement")} /></Field><Field label="Language"><select name="language" className="field" defaultValue={g("language")}><option value="">Any language</option>{[["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["it", "Italian"], ["pt", "Portuguese"], ["ur", "Urdu"], ["hi", "Hindi"], ["ar", "Arabic"], ["zh", "Chinese"], ["ja", "Japanese"], ["pl", "Polish"], ["nl", "Dutch"]].map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></Field>
        <Field label="I need it by"><input name="by" type="date" className="field" defaultValue={g("by")} /></Field><Field label="Creator name"><input name="q" className="field" maxLength={60} defaultValue={g("q")} /></Field>
      </div>
      <div className="space-y-1">{[["strict", "Only show creators inside my radius"], ["verified", "Verified creators only"], ["available", "Available now"], ["instant", "Can be booked instantly"]].map(([k, l]) => <label key={k} className="flex min-h-10 items-center gap-3"><input type="checkbox" name={k} value="1" className="size-5" defaultChecked={g(k) === "1"} />{l}</label>)}</div>
      <div className="flex flex-wrap gap-2 border-t border-line pt-4"><button className="btn-primary">Show results</button>{signedIn && <button type="button" className="btn-plain" onClick={async () => { try { await call("/api/saved", { action: "search", name: g("label") || "My search", query: Object.fromEntries(q) }); setOk("Search saved. Find it under Saved creators."); } catch (e) { setErr((e as Error).message); } }}>Save this search</button>}<button type="button" className="btn-quiet" onClick={() => onApply(Object.fromEntries(EXTRA_KEYS.map((k) => [k, null])))}>Clear all</button></div><Status done={ok} /></form></Dialog>;
}
export function ProfilePanel({ id, actor, saved, onClose }: { id: string; actor: Actor; saved: boolean; onClose: () => void }) {
  const [p, setP] = useState<CreatorProfile | null>(null), [err, setErr] = useState<string | null>(null);
  useEffect(() => { let on = true; call(`/api/creators/${id}`).then((r) => on && setP(r.creator)).catch((e) => on && setErr(e.message)); return () => { on = false; }; }, [id]);
  return <Dialog wide title="Creator profile" onClose={onClose}>{err ? <Status error={err} /> : !p ? <div className="space-y-3"><div className="skeleton h-20" /><div className="skeleton h-40" /></div> : <><ProfileBody titleAs="h2" p={p} actions={<CreatorActions creator={p} actor={actor} saved={saved} />} book={(k) => <CreatorActions creator={p} actor={actor} pack={k} />} /><p className="mt-6"><Link className="link" href={`/creator/${p.slug}`}>Open full profile page</Link></p></>}</Dialog>;
}
function Compare({ list, onClose }: { list: CreatorCard[]; onClose: () => void }) {
  const best = (f: (c: CreatorCard) => number | null, low = false) => { const v = list.map(f).filter((x): x is number => x != null); return v.length ? (low ? Math.min(...v) : Math.max(...v)) : null; };
  const cpm = (c: CreatorCard) => (c.priceMinor != null && c.avgViews ? Math.round((c.priceMinor / c.avgViews) * 1000) : null);
  const rows: [string, (c: CreatorCard) => React.ReactNode, ((c: CreatorCard) => number | null)?, boolean?][] = [["Starting price", (c) => priceText(c)], ["Followers", (c) => (c.followers == null ? "Not given" : compact(c.followers)), (c) => c.followers], ["Average views", (c) => (c.avgViews == null ? "Not given" : compact(c.avgViews)), (c) => c.avgViews], ["Engagement", (c) => (c.engagement == null ? "Not given" : `${(c.engagement * 100).toFixed(1)}%`), (c) => c.engagement], ["Cost per 1,000 views (estimate)", (c) => { const x = cpm(c); return x == null ? "Unknown" : money(x, c.currency); }, new Set(list.map((c) => c.currency)).size === 1 ? cpm : undefined, true], ["Distance", (c) => (c.distanceMiles == null ? "Not measured" : `${c.distanceMiles} mi`), (c) => c.distanceMiles, true], ["Topics", (c) => c.niches.map((n) => n.label).join(", ")], ["Platforms", (c) => <span className="flex gap-2">{c.channels.map((x, i) => <PlatformIcon key={i} p={x.platform} />)}</span>], ["Rating", (c) => (c.rating == null ? "No reviews" : `${Number(c.rating).toFixed(1)} (${c.ratingCount})`)], ["Verified", (c) => (c.verified ? "Yes" : "No")]];
  return <Dialog wide title="Compare creators" onClose={onClose}><div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th><span className="sr-only">Measure</span></th>{list.map((c) => <th key={c.id} className="text-ink!">{c.name}</th>)}</tr></thead><tbody>{rows.map(([l, f, n, low]) => { const b = n ? best(n, low) : null; return <tr key={l}><th scope="row">{l}</th>{list.map((c) => <td key={c.id} className={n && b != null && n(c) === b ? "font-bold" : ""}>{f(c)}</td>)}</tr>; })}</tbody></table></div><p className="hint">Best figures are in bold. Figures come from the creators unless a profile says they are verified.</p></Dialog>;
}
