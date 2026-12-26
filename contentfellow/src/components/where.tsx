"use client";
import { useMemo, useRef, useState } from "react";
import { call, Combo, Dialog, Field, type PlaceHit } from "./client";
import { MapView, type MapConfig } from "./map";

export interface Where { lat: number; lon: number; label: string; country: string | null; business?: { ref: string | null; name: string; address?: string | null; website?: string | null; niches: string[]; topic: string | null; needsReview: boolean } }
interface Hit { kind: "business" | "place"; text: string; detail: string; ref?: string; place?: PlaceHit }

/** One box for "where is your business": finds real businesses and any town, village or postcode. */
export function WhereInput({ onPick, initial = "", label = "Your business or town", config, hideLabel, placeholder = "Business name, town or postcode" }: { onPick: (w: Where | null) => void; initial?: string; label?: string; config: MapConfig; hideLabel?: boolean; placeholder?: string }) {
  const session = useRef<string>(""), [attribution, setAttribution] = useState(""), [manual, setManual] = useState(false), [error, setError] = useState<string | null>(null), [key, setKey] = useState(0), [text, setText] = useState(initial);
  const sess = () => (session.current ||= crypto.randomUUID());
  const load = async (q: string): Promise<Hit[]> => {
    const [b, p] = await Promise.allSettled([q.length >= 3 ? call(`/api/business/search?q=${encodeURIComponent(q)}&session=${sess()}`) : Promise.resolve({ suggestions: [], attribution: "" }), call(`/api/places?q=${encodeURIComponent(q)}`)]);
    if (b.status === "rejected" && p.status === "rejected") throw p.reason;
    const biz: Hit[] = b.status === "fulfilled" ? b.value.suggestions.map((s: { ref: string; name: string; detail: string }) => ({ kind: "business", text: s.name, detail: s.detail, ref: s.ref })) : [];
    if (b.status === "fulfilled") setAttribution(b.value.attribution ?? "");
    const pl: Hit[] = p.status === "fulfilled" ? p.value.places.map((x: PlaceHit) => ({ kind: "place", text: x.label, detail: "Town or area", place: x })) : [];
    return [...biz.slice(0, 5), ...pl.slice(0, biz.length ? 4 : 8)];
  };
  const pick = async (h: Hit | null) => {
    setError(null);
    if (!h) return onPick(null);
    if (h.place) return onPick({ lat: h.place.lat, lon: h.place.lon, label: h.place.label, country: h.place.countryCode });
    try {
      const { business: b, profile } = await call(`/api/business/detail?ref=${encodeURIComponent(h.ref!)}&session=${sess()}`);
      session.current = ""; // a new billing session starts after each selection
      onPick({ lat: b.lat, lon: b.lon, label: b.name, country: b.countryCode, business: { ref: b.ref, name: b.name, address: [b.address, b.city].filter(Boolean).join(", "), website: b.website, niches: profile.niches, topic: profile.niches[0] ?? null, needsReview: profile.needsReview } });
    } catch (e) { setError((e as Error).message); onPick(null); }
  };
  return <div>
    <Combo<Hit> key={key} label={label} hideLabel={hideLabel} placeholder={placeholder} initial={text} load={load} text={(h) => h.text} detail={(h) => (h.kind === "business" ? h.detail : "Town or area")} onPick={pick}
      footer={<div className="flex items-center justify-between gap-2 border-t border-line px-3 py-1.5 text-sm text-muted"><button type="button" className="link min-h-9" onMouseDown={(e) => { e.preventDefault(); setManual(true); }}>Can’t find it? Add it yourself</button>{attribution && <span>{attribution}</span>}</div>} />
    {error && <p className="mt-1 text-sm text-bad" role="alert">{error}</p>}
    {manual && <ManualBusiness config={config} onClose={() => setManual(false)} onDone={(w) => { setManual(false); setText(w.label); setKey((k) => k + 1); onPick(w); }} />}
  </div>;
}
function ManualBusiness({ config, onClose, onDone }: { config: MapConfig; onClose: () => void; onDone: (w: Where) => void }) {
  const [name, setName] = useState(""), [about, setAbout] = useState(""), [at, setAt] = useState<{ lat: number; lon: number; label: string; country: string | null } | null>(null), [busy, setBusy] = useState(false);
  const biz = useMemo(() => (at ? { lat: at.lat, lon: at.lon, name: name || "Your business" } : null), [at, name]);
  return <Dialog title="Add your business" onClose={onClose} wide><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (!at) return; setBusy(true); let niches: string[] = [], review = true; try { const r = await call("/api/business/understand", { name, description: about }); niches = r.profile.niches; review = r.profile.needsReview; } catch { /* the topic can be picked later */ } onDone({ ...at, label: name, business: { ref: null, name, niches, topic: niches[0] ?? null, needsReview: review } }); }}>
    <Field label="Business name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} /></Field>
    <Field label="What do you sell?" hint="A short line is enough, such as “smash burgers and shakes”."><input className="field" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={300} /></Field>
    <Combo<PlaceHit> key={at?.label ?? "x"} label="Town or postcode" initial={at?.label ?? ""} placeholder="Start typing" load={async (q) => (await call(`/api/places?q=${encodeURIComponent(q)}`)).places} text={(p) => p.label} onPick={(p) => setAt(p ? { lat: p.lat, lon: p.lon, label: p.label, country: p.countryCode } : null)} />
    <div><p className="label">Move the pin</p><MapView config={config} label="Choose your location" className="h-56 rounded-xl" pins={NONE} business={biz} fitKey={at?.label ?? ""} onPick={async (lat, lon) => { const p = (await call(`/api/places?lat=${lat}&lon=${lon}`)).places[0] as PlaceHit | undefined; setAt({ lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, label: p?.label ?? "Chosen point", country: p?.countryCode ?? null }); }} /><p className="hint">Click or tap the map to place the pin.</p></div>
    <button className="btn-primary w-full" disabled={!at || !name || busy}>{busy ? "Please wait…" : "Use this location"}</button></form></Dialog>;
}
const NONE: never[] = [];
