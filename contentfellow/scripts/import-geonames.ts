/**
 * Loads world places. Safe to re-run: rows are upserted by GeoNames id.
 *
 *   npm run geo:import                      bundled snapshot (data/geo)
 *   npm run geo:import -- --dir ./geonames  official dumps, unzipped into one folder:
 *       countryInfo.txt, admin1CodesASCII.txt, admin2Codes.txt, and cities500.txt or allCountries.txt
 *       optional: allCountriesPostal.txt (the postal "allCountries.txt", renamed), alternateNamesV2.txt
 */
import { createReadStream, existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import postgres from "postgres";
import { OWNER_URL } from "./migrate";
import { normalise } from "../src/lib/classify";

async function* lines(file: string) {
  const raw = createReadStream(file);
  const input = file.endsWith(".gz") ? raw.pipe(createGunzip()) : raw;
  for await (const l of createInterface({ input, crlfDelay: Infinity })) if (l && !l.startsWith("#")) yield l.split("\t");
}
const ascii = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[øØ]/g, "o").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").replace(/[æÆ]/g, "ae");
export const slugify = (s: string) => ascii(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "place";
const COUNTRY_SLUG: Record<string, string> = { GB: "uk", US: "usa" };
const esc = (v: unknown) => (v === null || v === undefined || v === "" ? "\\N" : String(v).replace(/[\\\t\n\r]/g, " "));

export async function importGeo(dir?: string) {
  const sql = postgres(OWNER_URL, { max: 1, onnotice: () => {} });
  const t0 = Date.now();
  const src = dir ? `geonames:${dir}` : "geonames:bundled-snapshot";
  const copy = async (table: string, cols: string, rows: AsyncIterable<unknown[]>) => {
    const w = await sql`copy ${sql.unsafe(table)} (${sql.unsafe(cols)}) from stdin`.writable();
    let n = 0;
    async function* buf() { let b = ""; for await (const r of rows) { n++; b += r.map(esc).join("\t") + "\n"; if (b.length > 1 << 18) { yield b; b = ""; } } if (b) yield b; }
    await pipeline(Readable.from(buf()), w);
    return n;
  };
  await sql`create temp table t_c (code text, gid bigint, name text, cont text, cur text, lang text, pop bigint, slug text)`;
  await sql`create temp table t_a (cc text, code text, name text, slug text)`;
  await sql`create temp table t_p (id bigint, name text, ascii text, cc text, a1 text, a2 text, fc text, pop bigint, tz text, slug text, lon float8, lat float8)`;
  await sql`create temp table t_n (id bigint, name text, norm text)`;

  await copy("t_c", "code,gid,name,cont,cur,lang,pop,slug", (async function* () {
    if (dir) for await (const c of lines(`${dir}/countryInfo.txt`)) yield [c[0], c[16], c[4], c[8], c[10], c[15], c[7], COUNTRY_SLUG[c[0]] ?? slugify(c[4])];
    else for await (const c of lines("data/geo/countries.tsv.gz")) yield [c[0], c[1], c[2], c[3], c[4], c[5], c[6], COUNTRY_SLUG[c[0]] ?? slugify(c[2])];
  })());
  await copy("t_a", "cc,code,name,slug", (async function* () {
    if (dir) for await (const a of lines(`${dir}/admin1CodesASCII.txt`)) { const [cc, code] = a[0].split("."); yield [cc, code, a[1], slugify(a[1])]; }
    else for await (const a of lines("data/geo/admin1.tsv.gz")) yield [a[0], a[1], a[2], slugify(a[2])];
  })());

  const names: [number, string][] = [];
  const admin2 = new Map<string, string>();
  if (dir && existsSync(`${dir}/admin2Codes.txt`)) for await (const a of lines(`${dir}/admin2Codes.txt`)) admin2.set(a[0], a[1]);
  const ids = new Set<number>();
  const rows = await copy("t_p", "id,name,ascii,cc,a1,a2,fc,pop,tz,slug,lon,lat", (async function* () {
    if (dir) {
      const file = existsSync(`${dir}/allCountries.txt`) ? `${dir}/allCountries.txt` : `${dir}/cities500.txt`;
      for await (const p of lines(file)) {
        if (p[6] !== "P" || ["PPLH", "PPLQ", "PPLW", "PPLCH"].includes(p[7])) continue; // historical or abandoned
        const id = Number(p[0]); ids.add(id);
        for (const n of p[3].split(",").slice(0, 40)) if (n && !n.startsWith("http")) names.push([id, n]);
        yield [p[0], p[1], p[2] || ascii(p[1]), p[8], p[10], admin2.get(`${p[8]}.${p[10]}.${p[11]}`) ?? "", p[7], p[14] || 0, p[17], slugify(p[1]), p[5], p[4]];
      }
    } else for await (const p of lines("data/geo/places.tsv.gz")) {
      const id = Number(p[0]); ids.add(id);
      for (const n of p[9].split("|")) if (n) names.push([id, n]);
      yield [p[0], p[1], ascii(p[1]), p[2], p[3], p[4], "PPL", p[7], p[8], slugify(p[1]), p[6], p[5]];
    }
  })());
  if (dir && existsSync(`${dir}/alternateNamesV2.txt`)) for await (const a of lines(`${dir}/alternateNamesV2.txt`)) {
    const id = Number(a[1]);
    if (ids.has(id) && a[2].length <= 3 && a[7] !== "1") names.push([id, a[3]]); // skip links, codes and historic names
  }
  await copy("t_n", "id,name,norm", (async function* () { for (const [id, n] of names) { const m = normalise(n); if (m && n.length <= 80) yield [id, n, m]; } })());

  await sql.begin(async (tx) => {
    // First load: build the trigram index afterwards, which is several times faster.
    const [{ fresh }] = await tx`select not exists (select 1 from place_names) as fresh`;
    if (fresh) await tx`drop index if exists place_names_trgm_ix`;
    await tx`insert into countries (code, geoname_id, name, continent, currency, languages, population, slug)
      select code, gid, name, cont, cur, lang, pop, slug from t_c where length(code) = 2
      on conflict (code) do update set name = excluded.name, continent = excluded.continent, currency = excluded.currency, languages = excluded.languages, population = excluded.population`;
    await tx`insert into admin1 (country_code, code, name, slug) select cc, code, name, slug from t_a where code is not null and cc in (select code from countries)
      on conflict (country_code, code) do update set name = excluded.name, slug = excluded.slug`;
    await tx`insert into places (id, name, ascii_name, country_code, admin1_code, admin2_name, feature_code, population, timezone, slug, geog)
      select id, name, ascii, cc, a1, a2, fc, coalesce(pop, 0), tz, slug, st_setsrid(st_makepoint(lon, lat), 4326)::geography from t_p where cc in (select code from countries)
      on conflict (id) do update set name = excluded.name, ascii_name = excluded.ascii_name, admin1_code = excluded.admin1_code, admin2_name = excluded.admin2_name,
        population = excluded.population, timezone = excluded.timezone, slug = excluded.slug, geog = excluded.geog`;
    await tx`insert into place_names (place_id, name, norm)
      select distinct on (id, norm) id, name, norm from (
        select id, name, norm from t_n union all select id, name, lower(ascii) from t_p) x
      where id in (select id from places) on conflict do nothing`;
    await tx`create index if not exists place_names_trgm_ix on place_names using gin (norm gin_trgm_ops)`;
    await tx`insert into geo_imports (source, rows) values (${src}, ${rows})`;
  });
  let codes = 0;
  if (dir && existsSync(`${dir}/allCountriesPostal.txt`)) {
    await sql`create temp table t_z (cc text, code text, norm text, name text, lat float8, lon float8)`;
    codes = await copy("t_z", "cc,code,norm,name,lat,lon", (async function* () { for await (const z of lines(`${dir}/allCountriesPostal.txt`)) if (z[9] && z[10]) yield [z[0], z[1], z[1].toLowerCase().replace(/[^a-z0-9]/g, ""), z[2], z[9], z[10]]; })());
    await sql.begin(async (tx) => {
      await tx`truncate postcodes`;
      await tx`insert into postcodes (country_code, code, norm, place_name, geog) select distinct on (cc, norm) cc, code, norm, name, st_setsrid(st_makepoint(lon, lat), 4326)::geography from t_z where norm <> ''`;
    });
  }
  await sql`analyze places`; await sql`analyze place_names`;
  await sql.end();
  console.log(`Imported ${rows} places and ${codes} postcodes from ${src} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (process.argv[1]?.endsWith("import-geonames.ts")) {
  const i = process.argv.indexOf("--dir");
  importGeo(i > 0 ? process.argv[i + 1] : undefined).catch((e) => { console.error(e); process.exit(1); });
}
