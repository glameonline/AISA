import { z } from "zod";
import { askAi } from "./ai";
import { classifyNiches, countKeyword, normalise } from "./classify";
import { categories, niches } from "./config";
import { fetchPublicPage } from "./safefetch";
import { parseBrief, type ParsedBrief } from "./nl";
import { PLATFORMS } from "./units";

export interface BusinessProfile { industry: string | null; niches: string[]; themes: string[]; audience: string; objectives: string[]; confidence: number; source: "rules" | "ai" | "brand"; needsReview: boolean }

/** Works out what a business sells, so matching can be specific. Unknown stays unknown. */
export async function understandBusiness(i: { name: string; category?: string | null; description?: string | null; website?: string | null }, caller: string): Promise<BusinessProfile> {
  const [cats, ns] = await Promise.all([categories(), niches()]);
  let site = "";
  if (i.website) site = await fetchPublicPage(i.website).catch(() => "");
  const texts = [{ text: i.name, weight: 4 }, { text: i.description ?? "", weight: 3 }, { text: i.category ?? "", weight: 2 }, { text: site, weight: 1 }];
  const hits = classifyNiches(texts, ns);
  const all = normalise(texts.map((t) => t.text).join(" "));
  const industry = cats.filter((c) => c.kind === "industry").map((c) => ({ c, n: c.keywords.reduce((s, k) => s + countKeyword(all, k), 0) })).sort((a, b) => b.n - a.n)[0];
  const evidence = Math.min(1, (hits.length ? 0.45 : 0) + (industry?.n ? 0.15 : 0) + (i.description ? 0.2 : 0) + (site ? 0.15 : 0));
  const rules: BusinessProfile = { industry: industry?.n ? industry.c.slug : null, niches: hits.filter((h) => h.score >= 0.4).slice(0, 4).map((h) => h.niche), themes: [], audience: "", objectives: ["visits", "awareness"], confidence: Math.round(evidence * 100) / 100, source: "rules", needsReview: evidence < 0.6 };

  const slugs = ns.map((n) => n.slug) as [string, ...string[]], inds = cats.filter((c) => c.kind === "industry").map((c) => c.slug) as [string, ...string[]];
  const ai = await askAi("business_profile", z.object({
    industry: z.enum(inds).nullable(), niches: z.array(z.enum(slugs)), themes: z.array(z.string()), audience: z.string(), confidence: z.number(),
  }), "You classify a business so that suitable content creators can be found for it. Use only what the data states. Choose the most specific niches first, at most 4. If something is not stated, leave it empty or null and lower the confidence (0 to 1).", texts.map((t) => t.text).filter(Boolean).join("\n"), caller);
  if (!ai) return rules;
  const confidence = Math.max(0, Math.min(1, ai.confidence));
  return { industry: ai.industry, niches: ai.niches.slice(0, 4), themes: ai.themes.slice(0, 6).map((t) => t.slice(0, 60)), audience: ai.audience.slice(0, 200), objectives: rules.objectives, confidence, source: "ai", needsReview: confidence < 0.6 };
}

/** Creator topics from bio, channel names and recent titles. The creator can always correct the result. */
export async function classifyCreator(i: { name: string; headline: string; bio: string; titles: string[] }, caller: string) {
  const ns = await niches();
  const hits = classifyNiches([{ text: i.titles.join(" . "), weight: 3 }, { text: i.headline, weight: 3 }, { text: i.bio, weight: 2 }, { text: i.name, weight: 2 }], ns);
  const strength = Math.min(0.95, 0.35 + i.titles.length * 0.05 + (i.bio ? 0.15 : 0));
  let list = hits.filter((h) => h.score >= 0.35).slice(0, 5).map((h) => ({ niche: h.niche, confidence: Math.round(h.score * strength * 100) / 100, source: "rules" as "rules" | "ai" }));
  const ai = await askAi("creator_niches", z.object({ niches: z.array(z.object({ niche: z.enum(ns.map((n) => n.slug) as [string, ...string[]]), confidence: z.number() })) }),
    "You identify the topics a content creator covers, from their bio and recent titles. List the most specific topic first, at most 5. Use only the evidence given.", [i.name, i.headline, i.bio, ...i.titles].join("\n"), caller);
  if (ai?.niches.length) list = ai.niches.slice(0, 5).map((n) => ({ niche: n.niche, confidence: Math.max(0, Math.min(1, n.confidence)), source: "ai" }));
  const general = list.length >= 3 && list[2].confidence > list[0]?.confidence * 0.7;
  return { niches: list, kind: general ? "general" : "specialist" };
}

/** "Find burger reviewers near my restaurant for a £500 campaign" -> filters. AI may add to the rules, never remove an explicit budget or radius. */
export async function understandBrief(text: string, caller: string): Promise<ParsedBrief & { source: "rules" | "ai" }> {
  const ns = await niches();
  const base = parseBrief(text, ns);
  if (base.niches.length && (base.budgetMinor || base.placeText)) return { ...base, source: "rules" }; // clear enough: do not pay for a call
  const ai = await askAi("brief", z.object({ niches: z.array(z.enum(ns.map((n) => n.slug) as [string, ...string[]])), platforms: z.array(z.enum(PLATFORMS)), place: z.string().nullable(), creatorType: z.enum(["faceless", "ugc", "celebrity"]).nullable() }),
    "Turn a request for content creators into search filters. Use only what the request says.", text, caller);
  if (!ai) return { ...base, source: "rules" };
  return { ...base, niches: base.niches.length ? base.niches : ai.niches.slice(0, 3), platforms: base.platforms.length ? base.platforms : ai.platforms, placeText: base.placeText ?? ai.place ?? undefined, creatorType: base.creatorType ?? ai.creatorType ?? undefined, source: "ai" };
}
