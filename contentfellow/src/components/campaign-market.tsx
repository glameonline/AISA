"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { List, Map as MapIcon } from "lucide-react";
import { call, Field, Status, toMinor } from "./client";
import { MapView, type MapConfig, type Pin } from "./map";
import { WhereInput } from "./where";
import { RadiusSelect, TopicSelect, type Topic } from "./finder";
import { CampaignCardView } from "./cards";
import { payText } from "@/lib/card-text";
import type { CampaignCard } from "@/lib/campaigns";
import { PLATFORM_LABEL, PLATFORMS } from "@/lib/units";
/** The same map in reverse: creators see what brands pay, and where. */
export function CampaignMarket({ config, topics, initial, query, creator, base, home }: { config: MapConfig; topics: Topic[]; initial: { total: number; campaigns: CampaignCard[] }; query: string; creator: boolean; base: string; home: { lat: number; lon: number; name: string } | null }) {
  const [q, setQ] = useState(() => new URLSearchParams(query)), [d, setD] = useState(initial), [err, setErr] = useState<string | null>(null), [active, setActive] = useState<string | null>(null), [pin, setPin] = useState<string | null>(null), [map, setMap] = useState(false), [fit, setFit] = useState(0), [offset, setOffset] = useState(0), [busy, setBusy] = useState(false);
  const first = useRef(true), seq = useRef(0);
  const change = (s: Record<string, string | null>) => { setOffset(0); setQ((o) => { const n = new URLSearchParams(o); n.delete("bbox"); for (const [k, v] of Object.entries(s)) if (v) n.set(k, v); else n.delete(k); return n; }); };
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.history.replaceState(window.history.state, "", `${base}${q.size ? "?" + q : ""}`);
    const n = ++seq.current, p = new URLSearchParams(q); p.delete("label"); setBusy(true);
    call(`/api/campaigns?${p}&offset=${offset}`).then((r) => { if (n !== seq.current) return; setD((o) => (offset ? { ...r, campaigns: [...o.campaigns, ...r.campaigns] } : r)); setErr(null); if (!offset && !q.get("bbox")) setFit(n); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  }, [q, offset, base]);
  const save = async (c: CampaignCard) => { if (!creator) { location.assign(`/register?as=creator&next=${encodeURIComponent(location.pathname + location.search)}`); return; } try { await call(`/api/campaigns/${c.id}`, { action: "save", on: !c.saved }); setD((o) => ({ ...o, campaigns: o.campaigns.map((x) => (x.id === c.id ? { ...x, saved: !c.saved } : x)) })); } catch (e) { setErr((e as Error).message); } };
  const pins = useMemo<Pin[]>(() => d.campaigns.filter((c) => c.lat != null && c.mode !== "remote").map((c) => ({ id: c.id, lat: c.lat!, lon: c.lon!, text: payText({ ...c, payMinMinor: c.payMaxMinor }), top: creator && c.score >= 75, label: `${c.title} by ${c.brand}, pays ${payText(c)}` })), [d, creator]);
  const lat = q.get("lat"), lon = q.get("lon"), at = useMemo(() => (lat && lon ? { lat: +lat, lon: +lon, name: q.get("label") ?? "Your area" } : home), [lat, lon, home]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = d.campaigns.find((c) => c.id === pin), miles = q.get("miles");
  return <div>
    <div className="border-b border-line"><div className="mx-auto grid max-w-[100rem] grid-cols-2 items-end gap-3 px-4 py-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:px-6">
      <div className="col-span-2 md:col-span-1"><WhereInput config={config} label="Near" placeholder="Your town" initial={q.get("label") ?? ""} onPick={(w) => w && change({ lat: String(w.lat), lon: String(w.lon), label: w.label, miles: miles ?? "50" })} /></div>
      <Field label="Distance"><RadiusSelect value={miles ?? "world"} onChange={(v) => change({ miles: /^\d/.test(v) ? v : null })} /></Field>
      <Field label="Topic"><TopicSelect topics={topics} value={q.get("niches") ?? ""} onChange={(v) => change({ niches: v })} /></Field>
      <Field label="How"><select className="field" value={q.get("mode") ?? ""} onChange={(e) => change({ mode: e.target.value })}><option value="">Any</option><option value="onsite">In person</option><option value="remote">From anywhere</option><option value="hybrid">Either</option></select></Field>
      <Field label="Platform"><select className="field" value={q.get("platforms") ?? ""} onChange={(e) => change({ platforms: e.target.value })}><option value="">Any</option>{PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}</select></Field>
    </div></div>
    <div className="mx-auto max-w-[100rem] lg:grid lg:grid-cols-2">
      <section aria-label="Sponsorships" className="px-4 py-4 lg:px-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-lg!" aria-live="polite">{d.total} paid sponsorship{d.total === 1 ? "" : "s"}</h1><div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm">Pays at least <input className="field min-h-9 w-24 py-1" inputMode="decimal" placeholder="£" defaultValue={q.get("minPay") ? Number(q.get("minPay")) / 100 : ""} onBlur={(e) => change({ minPay: toMinor(e.target.value) ? String(toMinor(e.target.value)) : null })} /></label><select aria-label="Sort by" className="field min-h-9 w-auto py-1 text-sm" value={q.get("sort") ?? "match"} onChange={(e) => change({ sort: e.target.value })}><option value="match">Best match</option><option value="pay">Highest pay</option><option value="distance">Nearest</option><option value="deadline">Ending soon</option><option value="new">Newest</option></select></div></div>
        <Status error={err} />
        {d.campaigns.length ? <div className={`grid grid-cols-[minmax(0,1fr)] gap-3 ${busy ? "opacity-60" : ""}`}>{d.campaigns.map((c) => <CampaignCardView key={c.id} c={c} active={active === c.id} onHover={(on) => setActive(on ? c.id : null)} onSave={() => save(c)} />)}</div>
          : <div className="rounded-2xl bg-soft px-6 py-10 text-center"><p className="font-semibold">No sponsorships match yet</p><p className="mx-auto mt-1 max-w-md text-muted">Try a wider distance or fewer filters. We only list campaigns from brands we have reviewed.</p><button className="btn-plain mt-4" onClick={() => setQ(new URLSearchParams())}>Show all sponsorships</button></div>}
        {d.campaigns.length < d.total && <button className="btn-plain mt-4 w-full" disabled={busy} onClick={() => setOffset(d.campaigns.length)}>Show more</button>}
      </section>
      <div className={map ? "fixed inset-0 z-40 bg-white" : "hidden lg:sticky lg:top-16 lg:z-0 lg:block lg:h-[calc(100dvh-4rem)]"}>
        <MapView config={config} className="h-full" label="Map of sponsorships" pins={pins} business={at} radiusMiles={miles ? Number(miles) : null} activeId={active ?? pin} onPin={(id) => { setPin(id); setActive(id); }} fitKey={fit + String(map)} onMoved={(bbox) => setQ((o) => { const n = new URLSearchParams(o); n.set("bbox", bbox); return n; })} />
        {map && <button className="btn-plain btn-sm absolute top-3 left-3 shadow-sm lg:hidden" onClick={() => setMap(false)}><List size={16} aria-hidden />List</button>}
        {sel && <div className="absolute inset-x-4 bottom-8 shadow-xl lg:right-auto lg:w-96"><CampaignCardView c={sel} active onSave={() => save(sel)} /></div>}
      </div></div>
    {!map && <button className="btn fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full bg-ink px-5 text-white shadow-lg lg:hidden" onClick={() => setMap(true)}><MapIcon size={18} aria-hidden />Map</button>}
  </div>;
}
