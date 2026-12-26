import { sys } from "./db";
import { normalise } from "./classify";
export interface Place { id: number | null; name: string; label: string; region: string | null; country: string; countryCode: string; lat: number; lon: number; population?: number; kind: "place" | "postcode" }

const sel = sys`p.id, p.name, a.name as region, p.admin2_name as county, c.name as country, p.country_code as "countryCode", st_y(p.geog::geometry) as lat, st_x(p.geog::geometry) as lon, p.population`;
const from = sys`places p join countries c on c.code = p.country_code left join admin1 a on a.country_code = p.country_code and a.code = p.admin1_code`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const shape = (r: any): Place => ({ id: r.id, name: r.name, region: r.region, country: r.country, countryCode: r.countryCode, lat: r.lat, lon: r.lon, population: r.population, kind: "place",
  label: [r.name, r.county && r.county !== r.name ? r.county : null, r.region && r.region !== r.name && r.region !== r.county ? r.region : null, r.country].filter(Boolean).join(", ") });

const COUNTRY_ALIAS: Record<string, string> = { uk: "GB", gb: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB", us: "US", usa: "US", america: "US", uae: "AE" };

/** Town, village, city or postcode autocomplete. "burnley uk" and "Burnley, Australia" both narrow by country. */
export async function searchPlaces(input: string, country?: string | null, limit = 8): Promise<Place[]> {
  let q = normalise(input.slice(0, 80)).replace(/[%_\\]/g, "");
  if (q.length < 2) return [];
  let cc = country?.toUpperCase() ?? null;
  const parts = q.split(/\s*,\s*/).filter(Boolean);
  const tail = parts.length > 1 ? parts.at(-1)! : q.includes(" ") ? q.split(" ").at(-1)! : "";
  let area: string | null = null;
  if (tail) {
    const [hit] = COUNTRY_ALIAS[tail] ? [{ code: COUNTRY_ALIAS[tail] }] : await sys`select code from countries where lower(name) = ${tail}`;
    if (hit && !country) { cc = hit.code; q = parts.length > 1 ? parts[0] : q.slice(0, q.lastIndexOf(" ")); }
    else if (parts.length > 1) { q = parts[0]; area = tail; }
  }
  const code = q.replace(/[^a-z0-9]/g, "");
  const out: Place[] = [];
  if (/\d/.test(code) && code.length >= 3) {
    const z = await sys`select z.code, z.place_name, z.country_code as "countryCode", c.name as country, st_y(z.geog::geometry) as lat, st_x(z.geog::geometry) as lon
      from postcodes z join countries c on c.code = z.country_code where z.norm like ${code + "%"} ${cc ? sys`and z.country_code = ${cc}` : sys``} order by length(z.norm), z.norm limit ${limit}`;
    for (const r of z) out.push({ id: null, name: r.code, label: [r.code, r.place_name, r.country].filter(Boolean).join(", "), region: null, country: r.country, countryCode: r.countryCode, lat: r.lat, lon: r.lon, kind: "postcode" });
  }
  const rows = await sys`with hit as materialized (select place_id, bool_or(norm = ${q}) as exact from place_names where norm like ${q + "%"} group by place_id limit 20000)
    select ${sel}, h.exact from ${from} join hit h on h.place_id = p.id where true ${cc ? sys`and p.country_code = ${cc}` : sys``} ${area ? sys`and (lower(a.name) like ${area + "%"} or lower(p.admin2_name) like ${area + "%"} or lower(c.name) like ${area + "%"})` : sys``}
    order by (ln(p.population + 10) + case when h.exact then 6 else 0 end) desc limit ${limit}`;
  out.push(...rows.map(shape));
  if (!out.length && q.length >= 4) { // spelling mistakes
    const fuzzy = await sys`select ${sel}, max(similarity(n.norm, ${q})) as sim from place_names n join places p on p.id = n.place_id join countries c on c.code = p.country_code
      left join admin1 a on a.country_code = p.country_code and a.code = p.admin1_code where n.norm % ${q} and similarity(n.norm, ${q}) >= 0.4 ${cc ? sys`and p.country_code = ${cc}` : sys``}
      group by p.id, a.name, c.name order by max(similarity(n.norm, ${q})) * 10 + ln(p.population + 10) / 4 desc limit ${limit}`;
    out.push(...fuzzy.map(shape));
  }
  return out.slice(0, limit);
}
export async function placeById(id: number): Promise<Place | null> {
  const [r] = await sys`select ${sel} from ${from} where p.id = ${id}`;
  return r ? shape(r) : null;
}
/** Used when someone drops a pin: names the point without storing anything finer than they gave us. */
export async function nearestPlace(lat: number, lon: number): Promise<Place | null> {
  const [r] = await sys`select ${sel} from ${from} order by p.geog <-> st_setsrid(st_makepoint(${lon}, ${lat}), 4326)::geography limit 1`;
  return r ? shape(r) : null;
}
/** Labels for the built-in base map. */
export async function mapLabels(w: number, s: number, e: number, n: number, zoom: number) {
  const min = zoom < 3 ? 5_000_000 : zoom < 4 ? 2_000_000 : zoom < 5 ? 800_000 : zoom < 6 ? 300_000 : zoom < 7 ? 120_000 : zoom < 8 ? 50_000 : zoom < 9 ? 15_000 : zoom < 10 ? 5000 : 0;
  return sys`select name, st_x(geog::geometry) as lon, st_y(geog::geometry) as lat, population as pop from places
    where population >= ${min} and geog::geometry && st_makeenvelope(${w}, ${s}, ${e}, ${n}, 4326) order by population desc limit 220`;
}
