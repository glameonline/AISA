"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, Marker, StyleSpecification, GeoJSONSource } from "maplibre-gl";
import { feature, mesh } from "topojson-client";

export interface Pin { id: string; lat: number; lon: number; text: string; label: string; top?: boolean; outside?: boolean }
export interface MapConfig { styleUrl: string; google: string | null }
export interface MapProps {
  config: MapConfig; pins: Pin[]; business?: { lat: number; lon: number; name: string } | null; radiusMiles?: number | null; activeId?: string | null;
  onPin?: (id: string) => void; onMoved?: (bbox: string, zoom: number) => void; onPick?: (lat: number, lon: number) => void; fitKey?: string; label: string; className?: string;
}
const MILE = 1609.344;
const circle = (lat: number, lon: number, miles: number) => {
  const pts: [number, number][] = [], d = (miles * MILE) / 6371008.8, la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  for (let i = 0; i <= 72; i++) { const b = (i / 72) * 2 * Math.PI, y = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b)); pts.push([((lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(y))) * 180) / Math.PI, (y * 180) / Math.PI]); }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [pts] } };
};
const empty = { type: "FeatureCollection" as const, features: [] };

/** Used when the street-map tiles cannot be reached: country shapes plus town names from our own database. */
async function builtInStyle(): Promise<StyleSpecification> {
  const t = await (await fetch("/geo/world.json")).json();
  return { version: 8, sources: { land: { type: "geojson", data: feature(t, t.objects.land) as never, attribution: "Made with Natural Earth" }, borders: { type: "geojson", data: mesh(t, t.objects.countries, (a: unknown, b: unknown) => a !== b) as never }, towns: { type: "geojson", data: empty, attribution: "Places © GeoNames" } },
    layers: [{ id: "sea", type: "background", paint: { "background-color": "#d3e0e8" } }, { id: "land", type: "fill", source: "land", paint: { "fill-color": "#f7f6f3" } }, { id: "coast", type: "line", source: "land", paint: { "line-color": "#b9c6ce", "line-width": 0.8 } }, { id: "borders", type: "line", source: "borders", paint: { "line-color": "#c4bfb8", "line-width": 0.9 } },
      { id: "dots", type: "circle", source: "towns", paint: { "circle-radius": 2.2, "circle-color": "#8a8580" } },
      { id: "names", type: "symbol", source: "towns", layout: { "text-field": ["get", "name"], "text-font": ["Archivo Variable", "Arial"], "text-size": ["interpolate", ["linear"], ["get", "rank"], 0, 14, 40, 11], "text-anchor": "left", "text-offset": [0.5, 0], "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "#57534e", "text-halo-color": "#fff", "text-halo-width": 1.4 } }] };
}
async function loadStyle(url: string): Promise<{ style: StyleSpecification; own: boolean }> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (r.ok) return { style: await r.json(), own: false };
  } catch { /* fall back below */ }
  return { style: await builtInStyle(), own: true };
}
export function MapView(p: MapProps) { return p.config.google ? <GoogleMap {...p} browserKey={p.config.google} /> : <LibreMap {...p} />; }

function pinButton(pin: Pin, active: boolean, click: () => void) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "pin"; b.textContent = pin.text; b.setAttribute("aria-label", pin.label);
  b.dataset.id = pin.id; b.dataset.top = String(!!pin.top); b.dataset.outside = String(!!pin.outside); b.dataset.active = String(active);
  b.addEventListener("click", (e) => { e.stopPropagation(); click(); });
  return b;
}
const BIZ = '<svg viewBox="0 0 34 42" width="34" height="42" aria-hidden="true"><path d="M17 1C8.200 1 1 8 1 16.700 1 28 17 41 17 41s16-13 16-24.300C33 8 25.800 1 17 1z" fill="#1d4ed8" stroke="#fff" stroke-width="2"/><path d="M10 14.500h14v2.200a2.300 2.300 0 0 1-4.600 0 2.300 2.300 0 0 1-4.700 0 2.300 2.300 0 0 1-4.700 0zM11.200 20.500V25h11.600v-4.500M11 11h12l1 3.500H10z" fill="none" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/></svg>';

function LibreMap({ config, pins, business, radiusMiles, activeId, onPin, onMoved, onPick, fitKey, label, className = "" }: MapProps) {
  const el = useRef<HTMLDivElement>(null), map = useRef<MlMap | null>(null), lib = useRef<typeof import("maplibre-gl") | null>(null), marks = useRef<Marker[]>([]), biz = useRef<Marker | null>(null), fitting = useRef(false);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [tick, setTick] = useState(0);
  const cb = useRef({ onPin, onMoved, onPick }); cb.current = { onPin, onMoved, onPick };
  useEffect(() => {
    let dead = false;
    void (async () => {
      try {
        const ml = await import("maplibre-gl"); lib.current = ml;
        ml.setWorkerUrl("/maplibre-gl-worker.mjs");
        const { style, own } = await loadStyle(config.styleUrl);
        if (dead || !el.current) return;
        const m = new ml.Map({ container: el.current, style, center: business ? [business.lon, business.lat] : [-1.5, 40], zoom: business ? 8 : 1.2, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, cooperativeGestures: false });
        map.current = m;
        m.touchZoomRotate.disableRotation();
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        const towns = async () => {
          if (!own) return;
          const b = m.getBounds(), c = (v: number, x: number) => Math.max(-x, Math.min(x, v));
          try { const r = await (await fetch(`/api/map/labels?w=${c(b.getWest(), 180)}&s=${c(b.getSouth(), 90)}&e=${c(b.getEast(), 180)}&n=${c(b.getNorth(), 90)}&z=${m.getZoom()}`)).json(); (m.getSource("towns") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: (r.labels ?? []).map((x: { name: string; lat: number; lon: number }, i: number) => ({ type: "Feature", properties: { name: x.name, rank: i }, geometry: { type: "Point", coordinates: [x.lon, x.lat] } })) }); } catch { /* labels are optional */ }
        };
        m.on("load", () => {
          if (dead) return;
          m.addSource("radius", { type: "geojson", data: empty });
          m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#f97316", "fill-opacity": 0.09 } });
          m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#c2410c", "line-width": 1.6, "line-dasharray": [3, 2] } });
          setReady(true); void towns();
        });
        m.on("moveend", (e) => { setTick((x) => x + 1); void towns(); if (e.originalEvent && !fitting.current) { const b = m.getBounds(); cb.current.onMoved?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((x) => x.toFixed(4)).join(), m.getZoom()); } fitting.current = false; });
        m.on("click", (e) => cb.current.onPick?.(e.lngLat.lat, e.lngLat.lng));
      } catch (e) { console.error("map", e); if (!dead) setFailed(true); }
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // radius and business pin
    const m = map.current; if (!ready || !m) return;
    (m.getSource("radius") as GeoJSONSource).setData(business && radiusMiles ? circle(business.lat, business.lon, radiusMiles) : empty);
    biz.current?.remove(); biz.current = null;
    if (business) { const d = document.createElement("div"); d.className = "pin-biz"; d.innerHTML = BIZ; d.setAttribute("role", "img"); d.setAttribute("aria-label", `${business.name}: your location`); d.title = business.name; biz.current = new lib.current!.Marker({ element: d, anchor: "bottom" }).setLngLat([business.lon, business.lat]).addTo(m); }
  }, [ready, business?.lat, business?.lon, business?.name, radiusMiles]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // frame the results
    const m = map.current; if (!ready || !m) return;
    const b = new lib.current!.LngLatBounds();
    if (business) { if (radiusMiles) for (const c of circle(business.lat, business.lon, radiusMiles).geometry.coordinates[0]) b.extend(c as [number, number]); else b.extend([business.lon, business.lat]); }
    for (const p of pins) b.extend([p.lon, p.lat]);
    if (b.isEmpty()) return;
    fitting.current = true;
    m.fitBounds(b, { padding: { top: 60, bottom: 60, left: 50, right: 50 }, maxZoom: 11, animate: !matchMedia("(prefers-reduced-motion: reduce)").matches, duration: 500 });
  }, [ready, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // pins, grouped when they would overlap
    const m = map.current; if (!ready || !m) return;
    marks.current.forEach((x) => x.remove()); marks.current = [];
    const groups: { x: number; y: number; items: Pin[] }[] = [];
    for (const p of [...pins].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId) || Number(!!b.top) - Number(!!a.top))) {
      const s = m.project([p.lon, p.lat]), g = p.id === activeId ? null : groups.find((g) => Math.abs(g.x - s.x) < 46 && Math.abs(g.y - s.y) < 30);
      if (g) g.items.push(p); else groups.push({ x: s.x, y: s.y, items: [p] });
    }
    for (const g of groups) {
      let node: HTMLElement; const f = g.items[0];
      if (g.items.length === 1 || f.id === activeId) node = pinButton(f, f.id === activeId, () => cb.current.onPin?.(f.id));
      else {
        node = document.createElement("button"); node.className = "pin-cluster"; node.textContent = String(g.items.length); node.setAttribute("aria-label", `${g.items.length} results here. Zoom in to see them.`);
        node.addEventListener("click", (e) => { e.stopPropagation(); const b = new lib.current!.LngLatBounds(); g.items.forEach((i) => b.extend([i.lon, i.lat])); const z = m.getZoom(); m.fitBounds(b, { padding: 90, maxZoom: Math.max(z + 2, 13), duration: 400 }); });
      }
      const s = business ? m.project([business.lon, business.lat]) : null, hit = s && Math.abs(s.x - g.x) < 42 && g.y - s.y > -58 && g.y - s.y < 18; // keep the pin clear of the business marker
      marks.current.push(new lib.current!.Marker({ element: node, offset: hit ? [0, s.y - g.y + 22] : [0, 0] }).setLngLat([f.lon, f.lat]).addTo(m));
    }
  }, [ready, pins, activeId, tick, business]);

  return <div className={`relative overflow-hidden bg-[#d3e0e8] ${className}`} role="region" aria-label={label}>
    <div ref={el} className="absolute inset-0" />
    {!ready && !failed && <p className="absolute inset-0 grid place-items-center text-muted">Loading map…</p>}
    {failed && <p className="absolute inset-0 grid place-items-center px-6 text-center">The map could not load on this device. The list has the same results.</p>}
  </div>;
}

/** Google renderer. Required whenever business results come from Google Places. Needs GOOGLE_MAPS_BROWSER_KEY. */
/* eslint-disable @typescript-eslint/no-explicit-any */
function GoogleMap({ browserKey, pins, business, radiusMiles, activeId, onPin, onMoved, onPick, fitKey, label, className = "" }: MapProps & { browserKey: string }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<any>(null), shapes = useRef<any[]>([]), moved = useRef(false), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const cb = useRef({ onPin, onMoved, onPick }); cb.current = { onPin, onMoved, onPick };
  useEffect(() => {
    const w = window as any;
    w.__cfMap ??= new Promise<void>((ok, no) => { w.__cfMapReady = ok; const s = document.createElement("script"); s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(browserKey)}&v=weekly&libraries=marker&loading=async&callback=__cfMapReady`; s.onerror = no; document.head.append(s); });
    w.__cfMap.then(() => { if (!el.current) return; const m = new w.google.maps.Map(el.current, { center: business ? { lat: business.lat, lng: business.lon } : { lat: 40, lng: 0 }, zoom: business ? 9 : 2, mapId: "contentfellow", disableDefaultUI: true, zoomControl: true, gestureHandling: "greedy" }); map.current = m;
      m.addListener("dragend", () => { moved.current = true; }); m.addListener("idle", () => { if (!moved.current) return; moved.current = false; const b = m.getBounds(), a = b.getSouthWest(), c = b.getNorthEast(); cb.current.onMoved?.([a.lng(), a.lat(), c.lng(), c.lat()].map((x: number) => x.toFixed(4)).join(), m.getZoom()); });
      m.addListener("click", (e: any) => cb.current.onPick?.(e.latLng.lat(), e.latLng.lng())); setReady(true); }).catch(() => setFailed(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready) return; const g = (window as any).google.maps;
    shapes.current.forEach((s) => (s.setMap ? s.setMap(null) : (s.map = null))); shapes.current = [];
    if (business) { const d = document.createElement("div"); d.className = "pin-biz"; d.innerHTML = BIZ; shapes.current.push(new g.marker.AdvancedMarkerElement({ map: map.current, position: { lat: business.lat, lng: business.lon }, content: d, title: business.name })); if (radiusMiles) shapes.current.push(new g.Circle({ map: map.current, center: { lat: business.lat, lng: business.lon }, radius: radiusMiles * MILE, fillColor: "#f97316", fillOpacity: 0.09, strokeColor: "#c2410c", strokeWeight: 1.5, clickable: false })); }
    for (const p of pins) shapes.current.push(new g.marker.AdvancedMarkerElement({ map: map.current, position: { lat: p.lat, lng: p.lon }, content: pinButton(p, p.id === activeId, () => cb.current.onPin?.(p.id)), zIndex: p.id === activeId ? 5 : p.top ? 3 : 1, title: p.label }));
  }, [ready, pins, activeId, business?.lat, business?.lon, radiusMiles]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ready) return; const g = (window as any).google.maps, b = new g.LatLngBounds(); if (business) for (const [x, y] of radiusMiles ? circle(business.lat, business.lon, radiusMiles).geometry.coordinates[0] : [[business.lon, business.lat]]) b.extend({ lat: y, lng: x }); pins.forEach((p) => b.extend({ lat: p.lat, lng: p.lon })); if (!b.isEmpty()) map.current.fitBounds(b, 50); }, [ready, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={`relative bg-soft ${className}`} role="region" aria-label={label}><div ref={el} className="absolute inset-0" />{failed && <p className="absolute inset-0 grid place-items-center">The map could not load. The list has the same results.</p>}</div>;
}
