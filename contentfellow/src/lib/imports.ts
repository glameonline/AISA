import { sys } from "./db";
import { bad, notFound } from "./errors";
import { readTable } from "./tabular";
import { categories } from "./config";
import { normalise } from "./classify";
import { searchPlaces } from "./places";
import { uniqueSlug } from "./auth";
import { audit } from "./audit";
import { isDemo } from "./env";
import { PLATFORMS, type Platform } from "./units";

export const IMPORT_FIELDS: Record<string, { label: string; guess: string[] }> = {
  name: { label: "Creator name", guess: ["name", "creator", "display name", "creator name", "influencer"] }, platform: { label: "Platform", guess: ["platform", "network"] }, url: { label: "Channel link", guess: ["url", "link", "channel", "profile", "channel url", "profile url"] },
  followers: { label: "Followers", guess: ["followers", "subscribers", "audience", "subs"] }, avg_views: { label: "Average views", guess: ["average views", "avg views", "views"] }, category: { label: "Category", guess: ["category", "niche", "topic"] },
  city: { label: "City", guess: ["city", "town", "location"] }, country: { label: "Country", guess: ["country", "country code"] }, bio: { label: "Short bio", guess: ["bio", "description", "about"] },
};
export type Mapping = Partial<Record<keyof typeof IMPORT_FIELDS, number>>;
export const guessMapping = (headers: string[]): Mapping => Object.fromEntries(Object.entries(IMPORT_FIELDS).map(([k, f]) => [k, headers.findIndex((h) => f.guess.includes(normalise(h)))]).filter(([, i]) => (i as number) >= 0));

const HOSTS: [RegExp, Platform][] = [[/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)facebook\.com$/, "facebook"], [/(^|\.)twitch\.tv$/, "twitch"], [/(^|\.)linkedin\.com$/, "linkedin"], [/^(www\.)?(x|twitter)\.com$/, "x"], [/(^|\.)snapchat\.com$/, "snapchat"], [/(^|\.)pinterest\.[a-z.]+$/, "pinterest"], [/^open\.spotify\.com$/, "spotify"]];
/** Works out the platform and handle from a public link, and rejects links that do not belong to the platform. */
export function parseChannelUrl(raw: string, claimed?: string): { platform: Platform; handle: string; url: string } | null {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || !u.hostname.includes(".")) return null;
  const host = u.hostname.toLowerCase(), known = HOSTS.find(([re]) => re.test(host))?.[1];
  const c = claimed ? normalise(claimed).replace(/\s/g, "") : "";
  if (known) {
    if (c && (PLATFORMS as readonly string[]).includes(c) && c !== known && !(known === "spotify" && c === "podcast")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    const seg = ["channel", "c", "user", "in", "company", "add", "show"].includes(parts[0]) ? parts[1] : parts[0];
    if (!seg || ["watch", "p", "reel", "explore"].includes(seg)) return null;
    return { platform: known, handle: decodeURIComponent(seg).replace(/^@/, "").toLowerCase(), url: `https://${host}${u.pathname.replace(/\/$/, "")}` };
  }
  const p = (["podcast", "newsletter", "website"] as const).find((x) => c.startsWith(x)) ?? (c ? null : "website");
  return p ? { platform: p, handle: host.replace(/^www\./, "") + u.pathname.replace(/\/$/, ""), url: u.href } : null;
}
const parseCount = (s: string) => { const m = s.replace(/[, ]/g, "").match(/^(\d+(?:\.\d+)?)([kmb])?$/i); return m ? Math.round(Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]?.toLowerCase() as "k"] ?? 1)) : null; };

export async function previewImport(i: { filename: string; bytes: Uint8Array; mapping: Mapping; source: string; lawfulBasis: string; bulkCategory: string | null; userId: string }) {
  const t = readTable(i.filename, i.bytes), map = Object.keys(i.mapping).length ? i.mapping : guessMapping(t.headers);
  if (map.name == null || map.url == null) throw bad("Match at least the creator name and channel link columns.", "mapping");
  const cats = (await categories()).filter((c) => c.kind === "niche");
  const [imp] = await sys`insert into imports (filename, mapping, source, lawful_basis, created_by) values (${i.filename.slice(0, 200)}, ${sys.json(map as never)}, ${i.source}, ${i.lawfulBasis}, ${i.userId}) returning id`;
  const seen = new Set<string>(), totals = { create: 0, duplicate: 0, invalid: 0 }, out = [];
  for (const [n, r] of t.rows.entries()) {
    const get = (k: string) => (map[k as "name"] == null ? "" : r[map[k as "name"]!] ?? "");
    const issues: string[] = [], ch = parseChannelUrl(get("url"), get("platform"));
    let action: "create" | "duplicate" | "invalid" = "create";
    if (!get("name")) { issues.push("No name"); action = "invalid"; }
    if (!ch) { issues.push("The channel link is missing, or does not match the platform"); action = "invalid"; }
    const followers = parseCount(get("followers")), views = parseCount(get("avg_views"));
    if (get("followers") && followers == null) issues.push("Followers could not be read, so they stay blank");
    const catText = normalise(i.bulkCategory ?? get("category")), cat = cats.find((c) => c.slug === catText || normalise(c.label) === catText || c.keywords.some((k) => normalise(k) === catText));
    if (!cat && catText) issues.push(`Category “${get("category")}” is not on your list`);
    let place = null;
    if (get("city")) { place = (await searchPlaces(get("city") + (get("country") ? `, ${get("country")}` : ""), null, 1))[0] ?? null; if (!place?.id) issues.push("City not found"); }
    let existing: string | null = null;
    if (ch && action === "create") {
      const key = `${ch.platform}:${ch.handle}`;
      const [d] = await sys`select creator_id from channels where platform = ${ch.platform} and lower(handle) = ${ch.handle}`;
      if (d || seen.has(key)) { action = "duplicate"; existing = d?.creator_id ?? null; issues.push(d ? "This channel is already in the marketplace" : "This channel appears twice in the file"); }
      seen.add(key);
    }
    totals[action]++;
    const data = { name: get("name").slice(0, 80), channel: ch, followers, avgViews: views, niche: cat?.slug ?? null, placeId: place?.id ?? null, place: place?.label ?? null, countryCode: place?.countryCode ?? null, bio: get("bio").slice(0, 600) };
    out.push({ import_id: imp.id, line: n + 2, data: sys.json(data as never), issues, action, creator_id: existing });
  }
  for (let k = 0; k < out.length; k += 500) await sys`insert into import_rows ${sys(out.slice(k, k + 500) as never[])}`;
  await sys`update imports set totals = ${sys.json(totals)} where id = ${imp.id}`;
  return { id: imp.id as string, headers: t.headers, mapping: map, totals };
}
/** Imported people did not sign up, so they stay unclaimed, unverified and hidden until staff approve them. */
export async function commitImport(id: string, staffId: string) {
  const n = await sys.begin(async (sql) => {
    const [imp] = await sql`update imports set status = 'committed' where id = ${id} and status = 'preview' returning *`;
    if (!imp) throw notFound("That import");
    let n = 0;
    for (const r of await sql`select line, data from import_rows where import_id = ${id} and action = 'create' order by line`) {
      const d = r.data;
      if ((await sql`select 1 from channels where platform = ${d.channel.platform} and lower(handle) = ${d.channel.handle}`).length) continue;
      const [c] = await sql`insert into creators (slug, display_name, bio, place_id, country_code, geog, claim, status, is_demo) values (${await uniqueSlug(sql, d.name)}, ${d.name}, ${d.bio}, ${d.placeId}, ${d.countryCode}, (select geog from places where id = ${d.placeId}), 'unclaimed', 'pending', ${isDemo}) returning id`;
      await sql`insert into creator_private (creator_id, lawful_basis, data_source) values (${c.id}, ${imp.lawful_basis}, ${imp.source})`;
      await sql`insert into channels (creator_id, platform, handle, url, followers, avg_views, metric_source) values (${c.id}, ${d.channel.platform}, ${d.channel.handle}, ${d.channel.url}, ${d.followers}, ${d.avgViews}, ${d.followers == null ? "missing" : "public"})`;
      if (d.niche) await sql`insert into creator_niches (creator_id, niche, is_primary, confidence, source) values (${c.id}, ${d.niche}, true, 0.6, 'import')`;
      await sql`update import_rows set creator_id = ${c.id} where import_id = ${id} and line = ${r.line}`;
      n++;
    }
    return n;
  });
  await audit("staff", staffId, "import.committed", id, { created: n });
  return n;
}
