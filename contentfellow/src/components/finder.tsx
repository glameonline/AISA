"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { call, Field, Status, toMinor } from "./client";
import { MapView, type MapConfig, type Pin } from "./map";
import { WhereInput, type Where } from "./where";
import { RADII_MILES } from "@/lib/units";
import { money } from "@/lib/money";
import type { CreatorCard } from "@/lib/search";
import type { ParsedBrief } from "@/lib/nl";

export interface Topic { slug: string; label: string; parent: string | null }
export const pinText = (c: CreatorCard) => (c.priceMinor == null ? "Ask" : money(Math.round(c.priceMinor / 100) * 100, c.currency));
export const toPins = (cs: CreatorCard[], top = 3): Pin[] => cs.filter((c) => c.lat != null).map((c, i) => ({ id: c.id, lat: c.lat!, lon: c.lon!, text: pinText(c), top: i < top, outside: c.outside, label: `${c.name}, ${c.priceMinor == null ? "price on request" : `from ${pinText(c)}`}${c.distanceMiles ? `, about ${c.distanceMiles} miles away` : ""}${i < top ? ", top match" : ""}` }));

/** The three-step search on the home page. The map is live: it shows real matches as you fill the steps in. */
export function Finder({ config, topics, demo, embed }: { config: MapConfig; topics: Topic[]; demo: boolean; embed?: string }) {
  const router = useRouter();
  const [where, setWhere] = useState<Where | null>(null), [budget, setBudget] = useState("500"), [cur, setCur] = useState("GBP"), [miles, setMiles] = useState("10"), [topic, setTopic] = useState(""), [found, setFound] = useState<{ creators: CreatorCard[]; total: number } | null>(null), [error, setError] = useState<string | null>(null), [words, setWords] = useState(""), [busy, setBusy] = useState(false), [active, setActive] = useState<string | null>(null);
  const q = useMemo(() => {
    const p = new URLSearchParams();
    if (where) { p.set("lat", String(where.lat)); p.set("lon", String(where.lon)); p.set("label", where.label.slice(0, 80)); if (where.country) p.set("country", where.country); if (where.business) p.set("biz", "1"); }
    if (miles === "country" || miles === "world") p.set("scope", miles); else p.set("miles", miles);
    if (topic) p.set("niches", topic);
    if (toMinor(budget)) p.set("budget", String(toMinor(budget)));
    p.set("currency", cur);
    return p;
  }, [where, miles, topic, budget, cur]);
  useEffect(() => {
    if (!where) { setFound(null); return; }
    let on = true;
    const t = setTimeout(() => call(`/api/creators?${apiQuery(q)}&limit=12`).then((r) => { if (on) { setFound(r); setError(null); } }).catch((e) => on && setError(e.message)), 250);
    return () => { on = false; clearTimeout(t); };
  }, [q, where]);
  const go = (p: URLSearchParams) => { const u = `/marketplace?${p}`; if (embed) window.open(embed + u, "_top"); else router.push(u); };
  const ask = async () => {
    setBusy(true); setError(null);
    try { const { brief, place } = await call("/api/brief", { text: words }); go(briefQuery(brief, place ?? where)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const pins = useMemo(() => toPins(found?.creators ?? []), [found]);
  const biz = useMemo(() => (where ? { lat: where.lat, lon: where.lon, name: where.label } : null), [where]);
  return <div className="grid overflow-hidden rounded-3xl border border-line lg:grid-cols-[minmax(0,27rem)_1fr]">
    <form className="space-y-5 p-5 sm:p-7" onSubmit={(e) => { e.preventDefault(); if (where) go(q); else setError("Choose your business or town first."); }}>
      <div><WhereInput config={config} label="1. Where is your business?" onPick={(w) => { setWhere(w); setTopic(w?.business?.topic ?? topic); setError(null); }} />
        {demo && !where && <p className="hint">This demo has fictional businesses. Try “Burger Barn”, or any town in the world.</p>}
        {where?.business && <p className="hint">{where.business.address}</p>}</div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="2. Your budget"><span className="flex"><select aria-label="Currency" className="field w-18 rounded-r-none border-r-0 px-2" value={cur} onChange={(e) => setCur(e.target.value)}><option value="GBP">£</option><option value="USD">$</option><option value="EUR">€</option></select><input className="field rounded-l-none" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} /></span></Field>
        <Field label="How far away?"><RadiusSelect value={miles} onChange={setMiles} /></Field>
        <Field className="col-span-2" label="What do you do?"><TopicSelect topics={topics} value={topic} onChange={setTopic} any="Choose a topic" /></Field>
      </div>
      {where?.business?.needsReview && <p className="text-sm text-muted">We are not sure what this business does, so please check the topic above.</p>}
      <Status error={error} />
      <button className="btn-primary w-full text-base">{found && where ? `3. See ${found.total || "all"} matching creator${found.total === 1 ? "" : "s"}` : "3. See matching creators"}</button>
      <details className="text-[0.95rem]"><summary className="link inline-block py-1">Or describe it in your own words</summary>
        <div className="mt-2"><label className="sr-only" htmlFor="ask">Describe what you need</label><textarea id="ask" className="field min-h-20" maxLength={600} placeholder="Find burger reviewers near my restaurant for a £500 campaign" value={words} onChange={(e) => setWords(e.target.value)} /><button type="button" className="btn-plain mt-2" disabled={busy || words.trim().length < 3} onClick={ask}>{busy ? "Working it out…" : "Find creators"}</button></div></details>
    </form>
    <MapView config={config} className="min-h-72 lg:min-h-[33rem]" label="Creators near your business" pins={pins} business={biz} radiusMiles={/^\d/.test(miles) ? Number(miles) : null} fitKey={`${where?.lat},${where?.lon},${miles},${found?.total}`} activeId={active} onPin={(id) => { setActive(id); if (where) { const p = new URLSearchParams(q); p.set("open", id); go(p); } }} />
  </div>;
}
/** The page keeps a few display-only parameters that the API does not take. */
export const apiQuery = (p: URLSearchParams) => { const q = new URLSearchParams(p); for (const k of ["biz", "open", "view", "where"]) q.delete(k); return q.toString(); };
export function briefQuery(b: ParsedBrief, at: { lat: number; lon: number; label: string; countryCode?: string; country?: string | null } | null) {
  const p = new URLSearchParams();
  if (at) { p.set("lat", String(at.lat)); p.set("lon", String(at.lon)); p.set("label", at.label.slice(0, 80)); const c = at.countryCode ?? (at.country?.length === 2 ? at.country : null); if (c) p.set("country", c); }
  if (b.scope === "worldwide" || !at) p.set("scope", "world"); else if (b.scope === "nationwide") p.set("scope", "country"); else p.set("miles", String(b.radiusM ? Math.max(1, Math.round(b.radiusM / 1609.344)) : 25));
  if (b.niches.length) p.set("niches", b.niches.slice(0, 3).join()); if (b.platforms.length) p.set("platforms", b.platforms.join()); if (b.formats.length) p.set("formats", b.formats.join());
  if (b.tier) p.set("tier", b.tier); if (b.creatorType) p.set("type", b.creatorType); if (b.mode) p.set("mode", b.mode);
  if (b.budgetMinor) { p.set("budget", String(b.budgetMinor)); p.set("currency", b.currency ?? "GBP"); }
  return p;
}
export function RadiusSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const custom = /^\d/.test(value) && !RADII_MILES.includes(Number(value));
  return <select className="field" value={value} onChange={(e) => { if (e.target.value !== "custom") return onChange(e.target.value); const n = Number(prompt("How many miles?", "35")); if (n > 0 && n <= 12_500) onChange(String(Math.round(n))); }}>
    {RADII_MILES.map((m) => <option key={m} value={m}>{m} mile{m > 1 ? "s" : ""} ({Math.round(m * 1.609)} km)</option>)}{custom && <option value={value}>{value} miles</option>}<option value="custom">Other distance…</option><option value="country">Whole country</option><option value="world">Worldwide</option></select>;
}
export function TopicSelect({ topics, value, onChange, any = "Any topic", id }: { topics: Topic[]; value: string; onChange: (v: string) => void; any?: string; id?: string }) {
  const roots = topics.filter((t) => !t.parent);
  return <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{any}</option>{roots.map((r) => { const kids = topics.filter((t) => t.parent === r.slug); return kids.length ? <optgroup key={r.slug} label={r.label}><option value={r.slug}>{r.label} (all)</option>{kids.map((k) => <option key={k.slug} value={k.slug}>{k.label}</option>)}</optgroup> : <option key={r.slug} value={r.slug}>{r.label}</option>; })}</select>;
}
