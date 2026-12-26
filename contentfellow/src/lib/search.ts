import { z } from "zod";
import { asUser, type Tx, type Who } from "./db";
import { categories, flags, fromGbp, fx, nicheMap, settings, toGbp } from "./config";
import { labelMatches, LABEL_TEXT, match, pickOutside, type Brief, type Candidate, type Label, type Match } from "./matching";
import { FORMATS, MILE, PLATFORMS, type Platform } from "./units";
import { CURRENCIES } from "./money";
import { env, isDemo } from "./env";

const list = z.string().transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 10));
const num = z.coerce.number().nonnegative();
const flag = z.enum(["1", "0"]).transform((v) => v === "1");
export const searchSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(), lon: z.coerce.number().min(-180).max(180).optional(),
  miles: num.max(12_500).optional(), scope: z.enum(["radius", "country", "world"]).default("radius"), country: z.string().length(2).toUpperCase().optional(),
  bbox: z.string().regex(/^-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+$/).optional(),
  niches: list.optional(), platforms: list.optional(), formats: list.optional(), type: z.string().max(30).optional(), tier: z.string().max(20).optional(),
  budget: num.max(10_000_000).optional(), currency: z.enum(CURRENCIES).default("GBP"),
  minFollowers: num.optional(), minViews: num.optional(), minEngagement: num.max(100).optional(), language: z.string().length(2).optional(),
  audience: z.string().length(2).toUpperCase().optional(), verified: flag.optional(), available: flag.optional(), strict: flag.optional(), instant: flag.optional(),
  mode: z.enum(["onsite", "remote", "hybrid"]).default("hybrid"), objective: z.string().max(20).optional(), by: z.iso.date().optional(),
  q: z.string().max(60).optional(), label: z.string().max(80).optional(),
  sort: z.enum(["match", "price", "distance", "views", "engagement", "rating", "available"]).default("match"),
  offset: num.max(500).default(0), limit: num.min(1).max(48).default(12),
});
export type SearchQuery = z.output<typeof searchSchema>;

export interface ChannelView { platform: Platform; handle: string | null; url: string | null; followers: number | null; avgViews: number | null; engagement: number | null; source: string; at: string }
export interface CreatorCard {
  id: string; slug: string; name: string; avatar: string | null; type: string; niches: { slug: string; label: string }[]; tier: string | null; headline: string;
  city: string | null; country: string | null; countryCode: string | null; lat: number | null; lon: number | null; distanceMiles: number | null;
  channels: ChannelView[]; followers: number | null; avgViews: number | null; engagement: number | null; metricSource: string;
  priceMinor: number | null; currency: string; verified: boolean; claimed: boolean; availability: string; instantBook: boolean; rating: number | null; ratingCount: number; isDemo: boolean;
  outside: boolean; score: number; reason: string; estimated: string[]; label: string | null;
}
export const tierOf = (f: number, tiers: { slug: string; min_followers: number | null; max_followers: number | null }[]) => tiers.find((t) => f >= (t.min_followers ?? 0) && (t.max_followers == null || f <= t.max_followers))?.slug ?? null;

/** Everything a public card may contain. Confidential tables are never joined here. */
const publicColumns = (sql: Tx) => sql`c.id, c.slug, c.display_name, c.headline, c.avatar_upload_id, c.creator_type, c.country_code, co.name as country, p.name as city,
  st_y(c.geog::geometry) as lat, st_x(c.geog::geometry) as lon, c.travel_radius_km, c.currency, c.starting_minor, c.audience, c.availability, c.name_public, c.links_public, c.instant_book,
  c.featured_until, c.claim, c.verification, c.rating_avg, c.rating_count, c.completed_bookings, c.cancelled_bookings, c.is_demo, ch.channels, n.niches`;
const joins = (sql: Tx) => sql`left join places p on p.id = c.place_id left join countries co on co.code = c.country_code
  join lateral (select coalesce(jsonb_agg(jsonb_build_object('platform', x.platform, 'handle', x.handle, 'url', x.url, 'followers', x.followers, 'avgViews', x.avg_views, 'engagement', x.engagement_rate, 'source', x.metric_source, 'at', x.metrics_at) order by x.followers desc nulls last), '[]') as channels
    from channels x where x.creator_id = c.id) ch on true
  join lateral (select coalesce(jsonb_agg(jsonb_build_object('niche', y.niche, 'primary', y.is_primary, 'confidence', y.confidence) order by y.is_primary desc, y.confidence desc), '[]') as niches from creator_niches y where y.creator_id = c.id) n on true`;

/** Spreads creators who share a city centre so their pins do not stack. Purely visual and always approximate. */
function spread(id: string, lat: number, lon: number) {
  const h = parseInt(id.slice(0, 8), 16), a = ((h & 0xffff) / 0xffff) * 2 * Math.PI, r = 0.004 + (((h >>> 16) & 0xffff) / 0xffff) * 0.012;
  return { lat: Math.round((lat + r * Math.sin(a)) * 1e4) / 1e4, lon: Math.round((lon + (r * Math.cos(a)) / Math.max(0.2, Math.cos((lat * Math.PI) / 180))) * 1e4) / 1e4 };
}
export interface CardContext { signedIn: boolean; labels: Map<string, string>; tiers: Parameters<typeof tierOf>[1]; platforms?: string[] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toCard(r: any, ctx: CardContext, m?: Match, label?: Label): CreatorCard {
  const showName = r.name_public || ctx.signedIn, showLinks = (r.links_public && showName) || ctx.signedIn;
  const primaryNiche = r.niches[0] ? ctx.labels.get(r.niches[0].niche) : null;
  const lead = r.channels.find((c: ChannelView) => !ctx.platforms?.length || ctx.platforms.includes(c.platform)) ?? null;
  const pos = r.lat == null ? null : spread(r.id, r.lat, r.lon);
  return {
    id: r.id, slug: r.slug && showName ? r.slug : r.id, name: showName ? r.display_name : `${primaryNiche ?? "Content"} creator${r.city ? ` in ${r.city}` : ""}`, headline: showName ? r.headline : "",
    avatar: showName && r.avatar_upload_id ? `/api/files/${r.avatar_upload_id}` : null, type: r.creator_type,
    niches: r.niches.map((n: { niche: string }) => ({ slug: n.niche, label: ctx.labels.get(n.niche) ?? n.niche })), tier: lead?.followers != null ? tierOf(lead.followers, ctx.tiers) : null,
    city: r.city, country: r.country, countryCode: r.country_code, lat: pos?.lat ?? null, lon: pos?.lon ?? null, distanceMiles: r.dist == null ? null : Math.max(1, (m?.outside ? Math.ceil : Math.round)(r.dist / MILE)),
    channels: r.channels.map((c: ChannelView) => ({ ...c, handle: showLinks ? c.handle : null, url: showLinks ? c.url : null })),
    followers: lead?.followers ?? null, avgViews: lead?.avgViews ?? null, engagement: lead?.engagement ?? null, metricSource: lead?.source ?? "missing",
    priceMinor: r.starting_minor, currency: r.currency, verified: r.verification === "verified", claimed: r.claim === "claimed", availability: r.availability, instantBook: r.instant_book,
    rating: r.rating_avg, ratingCount: r.rating_count, isDemo: r.is_demo, outside: m?.outside ?? false, score: m?.score ?? 0, reason: m?.reason ?? "", estimated: m?.estimated ?? [], label: label ? LABEL_TEXT[label] : null,
  };
}
export async function cardContext(signedIn: boolean, platforms?: string[]): Promise<CardContext> {
  const cats = await categories();
  return { signedIn, platforms, labels: new Map(cats.filter((c) => c.kind === "niche").map((c) => [c.slug, c.label])), tiers: cats.filter((c) => c.kind === "tier") as CardContext["tiers"] };
}
const CAP = 1500;

export async function searchCreators(q: SearchQuery, who: Who | null) {
  const [cats, all, cfg, rates, ff] = await Promise.all([categories(), nicheMap(), settings(), fx(), flags()]);
  const platforms = (q.platforms ?? []).filter((p) => (PLATFORMS as readonly string[]).includes(p));
  const formats = (q.formats ?? []).filter((f) => FORMATS[f]);
  const wanted = (q.niches ?? []).filter((n) => all.has(n));
  const tier = cats.find((c) => c.kind === "tier" && c.slug === q.tier);
  const hasPoint = q.lat != null && q.lon != null;
  const radiusM = q.scope === "radius" && hasPoint && !q.bbox ? (q.miles ?? 25) * MILE : null;
  const budgetGbp = q.budget ? toGbp(q.budget, q.currency, rates) : null;
  const smart = radiusM != null && !q.strict && !!ff.smart_search;
  const reach = smart ? Math.max(radiusM! * 4, 75 * MILE) : radiusM;
  // Relevant topics come first when there are more creators than we can score.
  const near = wanted.length ? [...all.values()].filter((n) => wanted.some((w) => n.slug === w || n.slug === all.get(w)?.parent || all.get(w)?.related.includes(n.slug) || n.parent === w)).map((n) => n.slug) : [];
  const box = q.bbox?.split(",").map(Number);

  const rows = await asUser(who, (sql) => {
    const pt = hasPoint ? sql`st_setsrid(st_makepoint(${q.lon!}, ${q.lat!}), 4326)::geography` : null;
    const top = (col: ReturnType<typeof sql>) => sql`(select max(${col}) from channels x where x.creator_id = c.id ${platforms.length ? sql`and x.platform = any(${platforms})` : sql``})`;
    // Choose who can match first, then load their cards: joining every card before the limit is slow with many creators.
    return sql`with pick as materialized (select c.id from creators c where c.status = 'approved' and c.is_demo = ${isDemo}
      ${pt && reach != null ? sql`and st_dwithin(c.geog, ${pt}, ${reach})` : sql``}
      ${box ? sql`and c.geog::geometry && st_makeenvelope(${box[0]}, ${box[1]}, ${box[2]}, ${box[3]}, 4326)` : sql``}
      ${q.scope === "country" && q.country ? sql`and c.country_code = ${q.country}` : sql``}
      ${q.mode === "onsite" ? sql`and c.onsite_ok ${pt ? sql`and st_dwithin(c.geog, ${pt}, c.travel_radius_km * 1000.0)` : sql``}` : q.mode === "remote" ? sql`and c.remote_ok` : pt && radiusM ? sql`and (c.remote_ok or st_dwithin(c.geog, ${pt}, c.travel_radius_km * 1000.0))` : sql``}
      ${platforms.length ? sql`and exists (select 1 from channels x where x.creator_id = c.id and x.platform = any(${platforms}))` : sql``}
      ${formats.length ? sql`and exists (select 1 from packages k where k.creator_id = c.id and k.active and k.kind = any(${formats}))` : sql``}
      ${q.type ? sql`and c.creator_type = ${q.type}` : sql``}
      ${tier ? sql`and ${top(sql`followers`)} between ${tier.min_followers ?? 0} and ${tier.max_followers ?? 1e12}` : sql``}
      ${q.minFollowers ? sql`and ${top(sql`followers`)} >= ${q.minFollowers}` : sql``} ${q.minViews ? sql`and ${top(sql`avg_views`)} >= ${q.minViews}` : sql``} ${q.minEngagement ? sql`and (select max(engagement_rate) from channels x where x.creator_id = c.id) >= ${q.minEngagement / 100}` : sql``}
      ${q.language ? sql`and ${q.language} = any(c.languages)` : sql``} ${q.verified ? sql`and c.verification = 'verified'` : sql``} ${q.available ? sql`and c.availability <> 'unavailable'` : sql``} ${q.instant ? sql`and c.instant_book` : sql``}
      ${q.audience ? sql`and coalesce((c.audience->'countries'->>${q.audience})::numeric, case when c.country_code = ${q.audience} then 0.5 else 0 end) >= 0.2` : sql``}
      ${q.by ? sql`and not exists (select 1 from unavailable_dates d where d.creator_id = c.id and d.starts <= current_date and d.ends >= ${q.by}::date)` : sql``}
      ${q.q ? sql`and c.name_public and c.display_name ilike ${"%" + q.q.replace(/[%_\\]/g, "") + "%"}` : sql``}
      ${budgetGbp ? sql`and (c.starting_minor is null or c.starting_minor / (select per_gbp from fx_rates where currency = c.currency) <= ${budgetGbp})` : sql``}
      order by ${near.length ? sql`exists (select 1 from creator_niches y where y.creator_id = c.id and y.niche = any(${near})) desc,` : sql``} ${pt ? sql`c.geog <-> ${pt}` : sql`c.rating_count desc, c.id`} limit ${CAP})
      select ${publicColumns(sql)}, ${pt ? sql`st_distance(c.geog, ${pt})` : sql`null::float8`} as dist from pick join creators c on c.id = pick.id ${joins(sql)}`;
  });

  const labels = new Map([...all.values()].map((n) => [n.slug, n.label]));
  const brief: Brief = { niches: wanted, mode: q.mode, objective: q.objective, budgetGbp, targetCountries: q.audience ? [q.audience] : q.country ? [q.country] : [], radiusM, businessLabel: q.label };
  const cand = new Map<string, Candidate>();
  for (const r of rows) {
    const lead = r.channels.find((c: ChannelView) => !platforms.length || platforms.includes(c.platform));
    cand.set(r.id, { id: r.id, niches: r.niches, nicheLabels: orderNiches(r.niches, wanted).map((n) => labels.get(n) ?? n), priceGbp: r.starting_minor == null ? null : toGbp(r.starting_minor, r.currency, rates), distanceM: r.dist, travelRadiusM: r.travel_radius_km * 1000,
      audienceCountries: r.audience?.countries ?? {}, audienceSource: r.audience?.source, countryCode: r.country_code, followers: lead?.followers ?? 0, avgViews: lead?.avgViews ?? null, engagement: lead?.engagement ?? null,
      availability: r.availability, ratingAvg: r.rating_avg, ratingCount: r.rating_count, completed: r.completed_bookings, cancelled: r.cancelled_bookings, verified: r.verification === "verified" });
  }
  const scored = [...cand.values()].map((c) => match(brief, c, cfg.matching, all)).filter((m) => !wanted.length || m.factors.content > 0); // unrelated topics are not a match
  const inside = scored.filter((m) => !m.outside), outsideAll = scored.filter((m) => m.outside);
  const picked = smart ? pickOutside(inside, outsideAll) : [];
  const by = (id: string) => cand.get(id)!;
  const cmp: Record<SearchQuery["sort"], (a: Match, b: Match) => number> = {
    match: (a, b) => b.score - a.score || (by(a.id).distanceM ?? 1e12) - (by(b.id).distanceM ?? 1e12) || a.id.localeCompare(b.id),
    price: (a, b) => (by(a.id).priceGbp ?? 1e12) - (by(b.id).priceGbp ?? 1e12), distance: (a, b) => (by(a.id).distanceM ?? 1e12) - (by(b.id).distanceM ?? 1e12),
    views: (a, b) => (by(b.id).avgViews ?? -1) - (by(a.id).avgViews ?? -1), engagement: (a, b) => (by(b.id).engagement ?? -1) - (by(a.id).engagement ?? -1),
    rating: (a, b) => (by(b.id).ratingAvg ?? 0) - (by(a.id).ratingAvg ?? 0), available: (a, b) => a.score && b.score ? ["available", "limited", "unavailable"].indexOf(by(a.id).availability) - ["available", "limited", "unavailable"].indexOf(by(b.id).availability) || b.score - a.score : 0,
  };
  const results = [...inside, ...picked].sort(cmp[q.sort]);
  const given = wanted.length || hasPoint ? labelMatches(results, cand) : {};
  const ctx = await cardContext(!!who?.userId, platforms);
  const raw = new Map(rows.map((r) => [r.id, r]));
  const page = results.slice(q.offset, q.offset + q.limit);
  return {
    total: results.length, insideCount: inside.length, outsideCount: picked.length, capped: rows.length === CAP,
    creators: page.map((m) => toCard(raw.get(m.id), ctx, m, given[m.id])),
    hint: results.length ? null : emptyHint(q, outsideAll.length), demo: env.APP_MODE === "demo",
    budgetCurrency: q.currency, medianPriceMinor: median(results.map((m) => by(m.id).priceGbp).filter((x): x is number => x != null), (x) => fromGbp(x, q.currency, rates)),
  };
}
const orderNiches = (ns: { niche: string }[], wanted: string[]) => [...ns].map((n) => n.niche).sort((a, b) => Number(wanted.includes(b)) - Number(wanted.includes(a)));
const median = (xs: number[], f: (x: number) => number) => (xs.length ? f([...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]) : null);
function emptyHint(q: SearchQuery, outside: number) {
  if (outside && q.strict) return "No creators inside this radius. Turn off “only show this radius” to see stronger matches further away.";
  if (q.budget) return "No creators match this budget and these filters. Try a higher budget or fewer filters.";
  if (q.scope === "radius") return "No creators here yet. Try a wider radius, or search the whole country.";
  return "No creators match all of these filters. Remove one and try again.";
}

/** One public profile (or the owner's own, before approval). Accepts a slug, or an id for creators who hide their name. */
export async function getCreator(slugOrId: string, who: Who | null) {
  const isId = /^[0-9a-f-]{36}$/.test(slugOrId);
  const ctx = await cardContext(!!who?.userId);
  return asUser(who, async (sql) => {
    const [r] = await sql`select ${publicColumns(sql)}, c.bio, c.languages, c.remote_ok, c.onsite_ok, c.previous_sponsorships, c.status, c.celebrity_verified, c.org_id, null::float8 as dist from creators c ${joins(sql)}
      where ${isId ? sql`c.id = ${slugOrId}` : sql`c.slug = ${slugOrId}`} and c.is_demo in (${isDemo}, app.is_member(c.org_id))`;
    if (!r) return null;
    if (!isId && !r.name_public && !who?.userId) return null; // the slug would reveal a hidden name
    const packages = await sql`select id, kind, platform, title, description, price_type, price_minor, price_max_minor, currency, delivery_days, revisions, usage_rights, extras from packages where creator_id = ${r.id} and active order by sort, price_minor nulls last`;
    const content = r.links_public || who?.userId ? await sql`select ci.title, ci.url, ci.views, ci.published_at, ci.source, ch.platform from content_items ci join channels ch on ch.id = ci.channel_id where ch.creator_id = ${r.id} order by ci.published_at desc nulls last limit 6` : [];
    const reviews = await sql`select rating, body, created_at from public_reviews where creator_id = ${r.id} order by created_at desc limit 10`;
    const away = await sql`select starts, ends from unavailable_dates where creator_id = ${r.id} and ends >= current_date order by starts limit 10`;
    const card = toCard(r, ctx);
    const aud = r.audience ?? {};
    return { ...card, bio: card.name === r.display_name ? (r.bio as string) : "", languages: r.languages as string[], remoteOk: r.remote_ok as boolean, onsiteOk: r.onsite_ok as boolean, travelMiles: Math.round(r.travel_radius_km / 1.609), previousSponsorships: r.previous_sponsorships as number, completed: r.completed_bookings as number,
      celebrityVerified: r.celebrity_verified as boolean, status: r.status as string, namePublic: r.name_public as boolean, audience: { countries: (aud.countries ?? {}) as Record<string, number>, source: (aud.source ?? null) as string | null, asOf: (aud.as_of ?? null) as string | null, ages: (aud.ages ?? {}) as Record<string, number> },
      packages: packages as unknown as PackageView[], content: content as unknown as { title: string; url: string | null; views: number | null; published_at: Date | null; source: string; platform: Platform }[], reviews: reviews as unknown as { rating: number; body: string; created_at: Date }[], away: away as unknown as { starts: string; ends: string }[] };
  });
}
export interface PackageView { id: string; kind: string; platform: string | null; title: string; description: string; price_type: "fixed" | "from" | "range" | "quote"; price_minor: number | null; price_max_minor: number | null; currency: string; delivery_days: number; revisions: number; usage_rights: string; extras: Record<string, number> }
export type CreatorProfile = NonNullable<Awaited<ReturnType<typeof getCreator>>>;
