import { sys } from "./db";
import { categories, settings, toGbp, fx } from "./config";
import { isDemo } from "./env";
import { PLATFORM_LABEL, PLATFORMS, type Platform } from "./units";
import { searchCreators, searchSchema } from "./search";
import { listingSchema, searchCampaigns } from "./campaigns";
import { money } from "./money";

export type SeoKind = "creators" | "sponsorships" | "industries" | "platforms";
export interface Target { h1: string; title: string; noun: string; path: string; crumbs: [string, string][]; query: Record<string, string>; place?: { name: string; country: string }; country?: { code: string; name: string; slug: string }; related: [string, string][] }
/** Topics that suit an industry page. Editable here because it is editorial, not a guess about a business. */
const INDUSTRY: Record<string, string[]> = { restaurants: ["food"], cafes: ["food"], "beauty-salons": ["beauty"], gyms: ["fitness"], "dental-clinics": ["health", "beauty"], retail: ["fashion", "lifestyle"], hotels: ["travel"], software: ["technology", "business"], automotive: ["automotive"], "professional-services": ["business"] };
const SUFFIX = "-influencers";

/** Turns a public path into a search, or null when the page should not exist. */
export async function resolveTarget(kind: SeoKind, path: string[]): Promise<Target | null> {
  if (path.some((p) => !/^[a-z0-9-]{1,80}$/.test(p)) || !path.length || path.length > (kind === "creators" ? 3 : kind === "sponsorships" ? 1 : 1)) return null;
  const cats = await categories(), root: [string, string] = kind === "sponsorships" ? ["Sponsorships", "/sponsorships"] : ["Find creators", "/marketplace"], self = `/${kind}/${path.join("/")}`;
  const cat = (k: string, s: string) => cats.find((c) => c.kind === k && c.slug === s);
  const niche = (s: string) => (s.endsWith(SUFFIX) ? cat("niche", s.slice(0, -SUFFIX.length)) : undefined);
  if (kind === "industries") {
    const i = cat("industry", path[0]); if (!i) return null;
    return { h1: `Creators for ${i.label.toLowerCase()}`, title: `Influencer Marketing for ${i.label}`, noun: `creators suited to ${i.label.toLowerCase()}`, path: self, crumbs: [root, [i.label, self]], query: { scope: "world", niches: (INDUSTRY[i.slug] ?? ["lifestyle"]).join() }, related: cats.filter((c) => c.kind === "industry" && c.slug !== i.slug).slice(0, 8).map((c) => [c.label, `/industries/${c.slug}`]) };
  }
  const plat = (s: string) => ((PLATFORMS as readonly string[]).includes(s) ? (s as Platform) : null);
  const allPlat = (at: string): [string, string][] => PLATFORMS.filter((p) => p !== at).map((p) => [PLATFORM_LABEL[p], `/creators/${p}`]);
  if (kind === "platforms" || (kind === "creators" && path.length === 1 && plat(path[0]))) {
    const p = plat(path[0]); if (!p) return null;
    return { h1: `${PLATFORM_LABEL[p]} creators for hire`, title: `Find ${PLATFORM_LABEL[p]} Creators to Sponsor`, noun: `${PLATFORM_LABEL[p]} creators`, path: `/creators/${p}`, crumbs: [root, [PLATFORM_LABEL[p], `/creators/${p}`]], query: { scope: "world", platforms: p }, related: allPlat(p) };
  }
  if (kind === "creators" && path.length === 1) {
    const n = niche(path[0]);
    if (n) return { h1: `${n.label} influencers and creators`, title: `${n.label} Influencers for Brands`, noun: `${n.label.toLowerCase()} creators`, path: self, crumbs: [root, [n.label, self]], query: { scope: "world", niches: n.slug }, related: cats.filter((c) => c.kind === "niche" && c.slug !== n.slug && (c.parent === n.slug || (n.parent && c.parent === n.parent) || (!n.parent && !c.parent))).slice(0, 10).map((c) => [c.label, `/creators/${c.slug}${SUFFIX}`]) };
    const t = path[0].endsWith(SUFFIX) ? cat("tier", path[0].slice(0, -SUFFIX.length)) : undefined;
    if (t) return { h1: `${t.label} influencers`, title: `Find ${t.label} Influencers`, noun: `${t.label.toLowerCase()} creators`, path: self, crumbs: [root, [t.label, self]], query: { scope: "world", tier: t.slug }, related: cats.filter((c) => c.kind === "tier" && c.slug !== t.slug).map((c) => [c.label, `/creators/${c.slug}${SUFFIX}`]) };
  }
  const [c] = await sys`select code, name, slug from countries where slug = ${path[0]}`;
  if (!c) return null;
  const country = { code: c.code as string, name: c.name as string, slug: c.slug as string }, inC = country.slug === "uk" ? "the UK" : country.slug === "usa" ? "the USA" : country.name;
  if (kind === "sponsorships") return { h1: `Paid brand sponsorships in ${inC}`, title: `Brand Sponsorships in ${inC}`, noun: "sponsorships", path: self, crumbs: [root, [country.name, self]], query: { country: country.code }, country, related: [] };
  if (path.length === 1) return { h1: `Influencers and creators in ${inC}`, title: `Find Influencers in ${inC}`, noun: "creators", path: self, crumbs: [root, [country.name, self]], query: { scope: "country", country: country.code }, country, related: [] };
  const [p] = await sys`select id, name, slug, st_y(geog::geometry) as lat, st_x(geog::geometry) as lon from places where country_code = ${country.code} and slug = any(${[path[1], path[1] + "-city"]}) order by population desc limit 1`;
  if (!p) return null;
  const n = path[2] ? niche(path[2]) : null; if (path[2] && !n) return null;
  const at = (x: number) => String(Math.round(x * 1e4) / 1e4), cityPath = `/creators/${country.slug}/${path[1]}`;
  return { h1: n ? `${n.label} influencers in ${p.name}` : `Influencers and creators in ${p.name}`, title: n ? `${n.label} Influencers in ${p.name}, ${country.name}` : `Find Influencers in ${p.name}, ${country.name}`, noun: n ? `${n.label.toLowerCase()} creators` : "creators", path: self,
    crumbs: [root, [country.name, `/creators/${country.slug}`], [p.name, cityPath], ...(n ? [[n.label, self] as [string, string]] : [])], query: { lat: at(p.lat), lon: at(p.lon), miles: "25", strict: "1", label: p.name, country: country.code, ...(n ? { niches: n.slug } : {}) }, country, place: { name: p.name, country: country.name }, related: [] };
}
/** Page data plus the decision about search engines. Few or no real listings means noindex. */
export async function targetData(kind: SeoKind, t: Target) {
  const min = (await settings()).indexing.min_listings, rates = await fx();
  if (kind === "sponsorships") {
    const r = await searchCampaigns(listingSchema.parse({ ...t.query, limit: "24", sort: "new" }), null, null);
    const pays = r.campaigns.map((c) => toGbp(c.payMaxMinor, c.currency, rates)).sort((a, b) => a - b);
    return { count: r.total, campaigns: r.campaigns, creators: [], index: !isDemo && r.total >= min, nearby: [] as [string, string][], facts: pays.length ? [`${r.total} live sponsorship${r.total === 1 ? "" : "s"} in this list.`, `Pay runs from about ${money(pays[0])} to ${money(pays.at(-1)!)} per creator.`] : [] };
  }
  const r = await searchCreators(searchSchema.parse({ ...t.query, sort: "match", limit: "24" }), null);
  const facts: string[] = [];
  if (r.total) {
    const priced = r.creators.filter((c) => c.priceMinor != null).map((c) => toGbp(c.priceMinor!, c.currency, rates)).sort((a, b) => a - b), tally = new Map<string, number>();
    r.creators.forEach((c) => new Set(c.channels.map((x) => x.platform)).forEach((p) => tally.set(PLATFORM_LABEL[p], (tally.get(PLATFORM_LABEL[p]) ?? 0) + 1)));
    facts.push(`${r.total} ${t.noun}${t.place ? ` within 25 miles of ${t.place.name}` : ""}.`);
    if (priced.length > 2) facts.push(`Starting prices run from ${money(priced[0])} to ${money(priced.at(-1)!)}. The middle price is ${money(priced[Math.floor(priced.length / 2)])}.`);
    const top = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]); if (top.length > 1) facts.push(`Most use ${top.slice(0, -1).join(", ")} and ${top.at(-1)}.`);
  }
  const nearby = t.country ? (await sys`select p.name, p.slug, count(*)::int as n from creators c join places p on p.id = c.place_id where c.status = 'approved' and c.is_demo = ${isDemo} and c.country_code = ${t.country.code} group by p.name, p.slug order by n desc, p.name limit 14`).filter((x) => x.name !== t.place?.name).map((x) => [x.name, `/creators/${t.country!.slug}/${x.slug}`] as [string, string]) : [];
  return { count: r.total, creators: r.creators, campaigns: [], index: !isDemo && r.total >= min, facts, nearby };
}
/** Only pages that would be indexed go into the sitemaps. */
export async function sitemapPaths(part: string): Promise<{ path: string; at?: Date }[]> {
  if (isDemo) return [];
  const min = (await settings()).indexing.min_listings;
  if (part === "pages") return [...["/", "/marketplace", "/sponsorships", "/pricing", "/how-it-works", "/guides", "/help", "/contact"].map((path) => ({ path })), ...(await sys`select slug, section, updated_at from content_pages where published and section <> 'legal'`).map((r) => ({ path: `/${r.section === "guide" ? "guides" : "help"}/${r.slug}`, at: r.updated_at as Date }))];
  if (part === "creators") return (await sys`select slug, updated_at from creators where status = 'approved' and claim = 'claimed' and name_public and not is_demo and length(bio) >= 80 and exists (select 1 from packages k where k.creator_id = creators.id and k.active) order by updated_at desc limit 45000`).map((r) => ({ path: `/creator/${r.slug}`, at: r.updated_at }));
  if (part === "sponsorships") return (await sys`select id, published_at from campaigns where status = 'live' and visibility = 'public' and not is_demo order by published_at desc limit 45000`).map((r) => ({ path: `/sponsorships/${r.id}`, at: r.published_at }));
  if (part === "topics") {
    const cats = await categories(), out: string[] = [];
    const cand: [SeoKind, string[]][] = [...cats.filter((c) => c.kind === "niche" || c.kind === "tier").map((c) => ["creators", [c.slug + SUFFIX]] as [SeoKind, string[]]), ...PLATFORMS.map((p) => ["creators", [p]] as [SeoKind, string[]]), ...cats.filter((c) => c.kind === "industry").map((c) => ["industries", [c.slug]] as [SeoKind, string[]])];
    for (const [k, p] of cand) { const t = await resolveTarget(k, p); if (t && (await targetData(k, t)).index) out.push(t.path); }
    return out.map((path) => ({ path }));
  }
  if (part === "places") {
    const rows = await sys`select co.slug as cc, p.slug as city, count(*)::int as n from creators c join countries co on co.code = c.country_code left join places p on p.id = c.place_id where c.status = 'approved' and not c.is_demo group by grouping sets ((co.slug), (co.slug, p.slug)) having count(*) >= ${min} order by n desc limit 40000`;
    const camp = await sys`select co.slug from campaigns c join countries co on co.code = c.country_code where c.status = 'live' and c.visibility = 'public' and not c.is_demo group by co.slug having count(*) >= ${min}`;
    return [...new Set(rows.map((r) => `/creators/${r.cc}${r.city ? "/" + r.city : ""}`)), ...camp.map((r) => `/sponsorships/${r.slug}`)].map((path) => ({ path }));
  }
  return [];
}
export const SITEMAPS = ["pages", "creators", "sponsorships", "topics", "places"];
