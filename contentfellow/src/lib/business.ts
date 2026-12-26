import { DEMO_BUSINESSES } from "@data/demo-businesses";
import { normalise } from "./classify";
import { sys } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { nearestPlace } from "./places";
import { assertBudget, recordUsage } from "./usage";

export interface Suggestion { ref: string; name: string; detail: string }
export interface BusinessDetail { provider: string; ref: string | null; name: string; category: string | null; address: string | null; city: string | null; countryCode: string | null; lat: number; lon: number; website: string | null; description: string | null; attribution: string; cacheUntil: Date | null }
interface Provider { id: string; attribution: string; suggest(q: string, near: { lat: number; lon: number } | null, session: string): Promise<Suggestion[]>; detail(ref: string, session: string): Promise<BusinessDetail> }

const sandbox: Provider = {
  id: "sandbox", attribution: "Fictional demo businesses",
  async suggest(q) {
    const words = normalise(q).split(" ");
    return DEMO_BUSINESSES.filter((b) => { const t = normalise(`${b.name} ${b.address} ${b.city} ${b.cc === "GB" ? "uk" : b.cc}`); return words.every((w) => t.includes(w)); })
      .slice(0, 6).map((b) => ({ ref: b.ref, name: b.name, detail: `${b.address}, ${b.city}` }));
  },
  async detail(ref) {
    const b = DEMO_BUSINESSES.find((x) => x.ref === ref);
    if (!b) throw new AppError(404, "not_found", "That business could not be found.");
    return { provider: "sandbox", ref, name: b.name, category: b.category, address: b.address, city: b.city, countryCode: b.cc, lat: b.lat, lon: b.lon, website: b.website ?? null, description: b.description ?? null, attribution: this.attribution, cacheUntil: null };
  },
};

/** OpenStreetMap via Photon. Suggestions carry everything, so the ref is resolved from a short-lived cache. */
const seen = new Map<string, BusinessDetail>();
const photon: Provider = {
  id: "photon", attribution: "© OpenStreetMap contributors",
  async suggest(q, near) {
    const u = new URL("/api/", env.PHOTON_URL);
    u.searchParams.set("q", q); u.searchParams.set("limit", "8"); u.searchParams.set("lang", "en");
    if (near) { u.searchParams.set("lat", String(near.lat)); u.searchParams.set("lon", String(near.lon)); }
    const r = await call("photon", "search", u);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((r.features ?? []) as any[]).filter((f) => f.properties?.name && f.properties.osm_key !== "place" && f.properties.osm_key !== "highway").slice(0, 6).map((f) => {
      const p = f.properties, ref = `${p.osm_type}${p.osm_id}`;
      const address = [p.housenumber, p.street].filter(Boolean).join(" ") || null;
      if (seen.size > 5000) seen.clear();
      seen.set(ref, { provider: "photon", ref, name: p.name, category: p.osm_value ?? null, address, city: p.city ?? p.town ?? p.village ?? p.district ?? null, countryCode: p.countrycode ?? null, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], website: null, description: null, attribution: photon.attribution, cacheUntil: null });
      return { ref, name: p.name, detail: [address, p.city ?? p.district, p.postcode, p.country].filter(Boolean).join(", ") };
    });
  },
  async detail(ref) {
    const hit = seen.get(ref);
    if (hit) return hit;
    throw new AppError(404, "not_found", "Please pick the business from the list again."); // another instance served the suggestion
  },
};

/** Google Places API (New). Written to the public documentation; not exercised here because no key was available. */
const google: Provider = {
  id: "google", attribution: "Google Maps",
  async suggest(q, near, session) {
    await assertBudget(["google_maps"], env.MAPS_MONTHLY_BUDGET_USD);
    const r = await call("google_maps", "autocomplete", new URL("https://places.googleapis.com/v1/places:autocomplete"), {
      input: q, sessionToken: session, ...(near ? { locationBias: { circle: { center: { latitude: near.lat, longitude: near.lon }, radius: 50000 } } } : {}),
    }, "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((r.suggestions ?? []) as any[]).filter((s) => s.placePrediction).map(({ placePrediction: p }) => ({ ref: p.placeId, name: p.structuredFormat.mainText.text, detail: p.structuredFormat.secondaryText?.text ?? "" }));
  },
  async detail(ref, session) {
    await assertBudget(["google_maps"], env.MAPS_MONTHLY_BUDGET_USD);
    const u = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(ref)}`);
    u.searchParams.set("sessionToken", session);
    const p = await call("google_maps", "place_details_pro", u, undefined, "id,displayName,formattedAddress,location,primaryType,addressComponents");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const part = (t: string) => p.addressComponents?.find((a: any) => a.types.includes(t));
    return { provider: "google", ref: p.id, name: p.displayName.text, category: p.primaryType ?? null, address: p.formattedAddress, city: (part("postal_town") ?? part("locality"))?.longText ?? null, countryCode: part("country")?.shortText ?? null, lat: p.location.latitude, lon: p.location.longitude, website: null, description: null, attribution: google.attribution,
      cacheUntil: new Date(Date.now() + 29 * 86_400_000) }; // Google allows coordinates to be kept for 30 days at most
  },
};
const COST_MICROS: Record<string, number> = { autocomplete: 0, place_details_pro: 17_000 }; // autocomplete within a session is not billed when it ends in Place Details

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(provider: string, sku: string, url: URL, body?: unknown, mask?: string): Promise<any> {
  try {
    const r = await fetch(url, { method: body ? "POST" : "GET", signal: AbortSignal.timeout(4000), headers: { accept: "application/json", "user-agent": "marketplace-app/1.0", ...(body ? { "content-type": "application/json" } : {}), ...(mask ? { "x-goog-api-key": env.GOOGLE_PLACES_API_KEY!, "x-goog-fieldmask": mask } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(`${provider} answered ${r.status}`);
    await recordUsage(provider, sku, { costMicros: COST_MICROS[sku] ?? 0 });
    return await r.json();
  } catch (e) {
    await recordUsage(provider, sku, { error: true });
    console.error("[business-search]", (e as Error).message);
    throw new AppError(503, "business_search_down", "Business search is not available right now. Type your town instead, or drop a pin on the map.");
  }
}
export const businessProvider = (): Provider => ({ sandbox, photon, google })[env.BUSINESS_PROVIDER];

export async function businessDetail(ref: string, session: string): Promise<BusinessDetail> {
  const d = await businessProvider().detail(ref, session);
  if (!d.city || !d.countryCode) { const p = await nearestPlace(d.lat, d.lon); d.city ??= p?.name ?? null; d.countryCode ??= p?.countryCode ?? null; }
  return d;
}
/** Licence housekeeping: drop provider coordinates once their permitted cache time ends. The place id is kept. */
export const purgeExpiredCoordinates = () => sys`update businesses set geog = null, address = null, geog_expires_at = null where geog_expires_at < now()`;
