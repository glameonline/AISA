import { classifyNiches, normalise, type NicheRow } from "./classify";
import { MILE, type Platform } from "./units";

export interface ParsedBrief {
  niches: string[]; platforms: Platform[]; formats: string[]; budgetMinor?: number; perCreator?: boolean; currency?: string;
  radiusM?: number; scope?: "nationwide" | "worldwide"; nearMe: boolean; placeText?: string; tier?: string; creatorType?: string; count?: number; mode?: "onsite" | "remote";
}

const PLATFORM_WORDS: [RegExp, Platform][] = [
  [/\byou ?tube(rs?)?\b|\bshorts\b/, "youtube"], [/\binstagram\b|\breels?\b|\binsta\b/, "instagram"], [/\btik ?toks?\b/, "tiktok"], [/\bfacebook\b/, "facebook"],
  [/\btwitch\b/, "twitch"], [/\blinked ?in\b/, "linkedin"], [/\bsnapchat\b/, "snapchat"], [/\bpinterest\b/, "pinterest"], [/\bpodcasts?\b/, "podcast"], [/\bnewsletters?\b/, "newsletter"], [/\bblogs?\b/, "website"],
];
const FORMAT_WORDS: [RegExp, string][] = [
  [/\bshorts\b|\byou ?tube short\b/, "youtube_short"], [/\breels?\b/, "instagram_reel"], [/\bstor(y|ies)\b/, "instagram_story"], [/\btik ?tok videos?\b/, "tiktok_video"], [/\bugc\b/, "ugc_video"], [/\bphotograph?y?\b|\bphotos\b/, "product_photos"],
];
const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(k)?`;

/** Turns "Find burger reviewers within 25 miles of Manchester for £500" into filters. No AI call. */
export function parseBrief(input: string, niches: NicheRow[]): ParsedBrief {
  const raw = input.slice(0, 600).normalize("NFKC");
  const t = normalise(raw);
  const out: ParsedBrief = { niches: [], platforms: [], formats: [], nearMe: false };

  const m = raw.match(new RegExp(String.raw`([£$€])\s*${NUM}|${NUM}\s*(gbp|usd|eur|pounds?|dollars?|euros?)\b`, "i"));
  if (m) {
    const [whole, dec, k] = m[1] ? [m[2], m[3], m[4]] : [m[5], m[6], m[7]];
    out.budgetMinor = Math.round((Number(whole.replaceAll(",", "")) + Number("0." + (dec ?? 0))) * (k ? 1000 : 1) * 100);
    const c = (m[1] ?? m[8]).toLowerCase();
    out.currency = /^(£|gbp|pound)/.test(c) ? "GBP" : /^(\$|usd|dollar)/.test(c) ? "USD" : "EUR";
    out.perCreator = /\b(each|per creator|per influencer|per video|apiece)\b/.test(t);
  }
  const r = t.match(/(\d+(?:\.\d+)?)\s*(miles?|mi|kms?|kilomet(?:re|er)s?)\b/);
  if (r) out.radiusM = Number(r[1]) * (r[2].startsWith("mi") ? MILE : 1000);
  if (/\b(worldwide|international(ly)?|global(ly)?|anywhere)\b/.test(t)) out.scope = "worldwide";
  else if (/\b(nationwide|national(ly)?|across the (uk|us|usa|country))\b/.test(t)) out.scope = "nationwide";
  out.nearMe = /\b(near|around|close to) (me|my|us|our|here)\b|\blocal\b|\bnearby\b/.test(t);
  const place = raw.match(/\b(?:miles? of|km of|near|around|in|from|based in|close to)\s+((?:[A-Z][\p{L}'’.-]+)(?:[ ,]+(?:[A-Z][\p{L}'’.-]+|upon|on|de|la|le|under|by))*)/u);
  if (place && !/^(My|Me|Our|Instagram|YouTube|TikTok|Reels?)\b/i.test(place[1])) out.placeText = place[1].replace(/[.,]+$/, "").trim();

  for (const [re, p] of PLATFORM_WORDS) if (re.test(t) && !out.platforms.includes(p)) out.platforms.push(p);
  for (const [re, f] of FORMAT_WORDS) if (re.test(t)) out.formats.push(f);
  const tier = t.match(/\b(nano|micro|macro|mega|mid[- ]tier|emerging)\b/);
  if (tier) out.tier = tier[1].startsWith("mid") ? "mid" : tier[1];
  if (/\bfaceless\b/.test(t)) out.creatorType = "faceless"; else if (/\bugc\b/.test(t)) out.creatorType = "ugc"; else if (/\bcelebrit/.test(t)) out.creatorType = "celebrity";
  const n = t.match(/\b(\d{1,3}|one|two|three|four|five|ten)\s+(?:\w+\s+){0,3}?(?:creators?|influencers?|youtubers?|reviewers?)\b/);
  if (n) out.count = ({ one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 } as Record<string, number>)[n[1]] ?? Number(n[1]);
  if (/\b(remote|online|digital(ly)?|from home)\b/.test(t)) out.mode = "remote"; else if (/\b(visit|in person|on[- ]site|come (in|to))\b/.test(t)) out.mode = "onsite";

  // Place names must not count as topics.
  const text = out.placeText ? raw.replace(out.placeText, " ") : raw;
  const hits = classifyNiches([{ text, weight: 1 }], niches);
  out.niches = hits.filter((h) => h.score >= 0.5).slice(0, 3).map((h) => h.niche);
  return out;
}
