import { nicheAffinity, type NicheRow } from "./classify";
import { MILE } from "./units";

export interface Weights { content: number; audience: number; budget: number; performance: number; geography: number; reliability: number }
export type Factor = keyof Weights;
export interface Brief {
  niches: string[]; mode: "onsite" | "remote" | "hybrid"; objective?: string;
  budgetGbp?: number | null;         // per creator, minor units in GBP
  targetCountries: string[]; radiusM?: number | null; businessLabel?: string;
}
export interface Candidate {
  id: string; niches: { niche: string; primary: boolean; confidence: number }[]; nicheLabels: string[];
  priceGbp: number | null; distanceM: number | null; travelRadiusM: number;
  audienceCountries: Record<string, number>; audienceSource?: string | null; countryCode: string | null;
  followers: number; avgViews: number | null; engagement: number | null;
  availability: string; ratingAvg: number | null; ratingCount: number; completed: number; cancelled: number; verified: boolean;
}
export interface Match { id: string; score: number; factors: Record<Factor, number>; estimated: Factor[]; outside: boolean; reason: string }

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Campaign goals shift the configured weights; the result always sums to 1. */
export function effectiveWeights(base: Weights, brief: Pick<Brief, "mode" | "objective">): Weights {
  const w = { ...base };
  if (brief.mode === "remote") w.geography *= 0.15;
  if (brief.mode === "onsite") w.geography *= 1.3;
  if (brief.objective === "awareness") w.performance *= 1.5;
  if (brief.objective === "sales" || brief.objective === "visits") w.audience *= 1.2;
  if (brief.objective === "content") { w.audience *= 0.3; w.performance *= 0.3; w.reliability *= 2; } // UGC: reach matters little
  const sum = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(w) as Factor[]) w[k] /= sum;
  return w;
}

export function scoreContent(brief: Brief, c: Candidate, all: Map<string, NicheRow>) {
  if (!brief.niches.length) return 0.5;
  let best = 0;
  brief.niches.forEach((want, i) => {
    const rank = i === 0 ? 1 : 0.85;
    for (const n of c.niches) best = Math.max(best, nicheAffinity(want, n.niche, all) * rank * (n.primary ? 1 : 0.85) * (0.7 + 0.3 * n.confidence));
  });
  return clamp(best);
}

export function match(brief: Brief, c: Candidate, base: Weights, all: Map<string, NicheRow>): Match {
  const est: Factor[] = [];
  const content = scoreContent(brief, c, all);

  let audience: number;
  const known = Object.keys(c.audienceCountries).length > 0;
  if (!brief.targetCountries.length) audience = 0.5;
  else if (known) audience = clamp(brief.targetCountries.reduce((s, k) => s + (c.audienceCountries[k] ?? 0), 0));
  else { audience = c.countryCode && brief.targetCountries.includes(c.countryCode) ? 0.5 : 0.15; est.push("audience"); } // home country is only a weak hint
  if (known && c.audienceSource !== "verified_api") est.push("audience");

  let budget = 0.5;
  if (brief.budgetGbp && c.priceGbp != null) budget = c.priceGbp > brief.budgetGbp ? 0 : clamp(1 - 0.35 * (c.priceGbp / brief.budgetGbp));
  else if (c.priceGbp == null) est.push("budget");

  let performance = 0.3;
  if (c.avgViews != null && c.followers > 0) performance = 0.6 * clamp(c.avgViews / c.followers / 0.4) + 0.4 * clamp((c.engagement ?? 0.02) / 0.08);
  else est.push("performance");

  let geography = 0.5;
  if (brief.mode === "remote") geography = 1;
  else if (c.distanceM != null) geography = clamp(1 - c.distanceM / Math.max(1, Math.max(c.travelRadiusM, brief.radiusM ?? 0) * 1.5));

  const jobs = c.completed + c.cancelled;
  const reliability = clamp((c.availability === "available" ? 0.5 : c.availability === "limited" ? 0.3 : 0) + (jobs ? 0.3 * (c.completed / jobs) : 0.15) + (c.ratingCount ? 0.2 * ((c.ratingAvg ?? 0) / 5) : 0.1));

  const factors = { content, audience, budget, performance, geography, reliability };
  const w = effectiveWeights(base, brief);
  const score = Math.round(100 * (Object.keys(w) as Factor[]).reduce((s, k) => s + w[k] * factors[k], 0));
  const outside = brief.radiusM != null && c.distanceM != null && c.distanceM > brief.radiusM;
  return { id: c.id, score, factors, estimated: [...new Set(est)], outside, reason: explain(brief, c, factors, outside) };
}

/** "Burgers" -> "burgers", but "Chinese food" keeps its capital. */
export const midSentence = (s: string) => (/^(Chinese|Pakistani|Indian|Italian|[A-Z]{2})/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** One factual sentence built only from stored data. */
export function explain(brief: Brief, c: Candidate, f: Record<Factor, number>, outside: boolean): string {
  const miles = c.distanceM == null ? null : Math.max(1, Math.round(c.distanceM / MILE));
  const topic = midSentence(c.nicheLabels[0] ?? "");
  const why: string[] = [];
  if (topic) why.push(f.content >= 0.6 ? `specialises in ${topic}` : `covers ${topic}`);
  if (f.audience >= 0.6 && Object.keys(c.audienceCountries).length) {
    const share = Math.round(100 * brief.targetCountries.reduce((s, k) => s + (c.audienceCountries[k] ?? 0), 0));
    why.push(`has ${share}% of their ${c.audienceSource === "verified_api" ? "" : "reported "}audience in your target country`);
  } else if (f.budget >= 0.65 && brief.budgetGbp) why.push("fits comfortably within your budget");
  else if (c.ratingCount >= 3 && (c.ratingAvg ?? 0) >= 4.5) why.push(`is rated ${c.ratingAvg!.toFixed(1)} by past brands`);
  if (!why.length) return "Meets your filters. There is not enough data yet for a stronger recommendation.";
  const label = brief.businessLabel ? ` for your ${brief.businessLabel}` : "";
  const tail = brief.mode === "remote" || miles == null ? "" : outside ? `, despite being about ${miles} miles away` : `, about ${miles} ${miles === 1 ? "mile" : "miles"} away`;
  return `${f.content >= 0.6 ? "Recommended" : "Suggested"}${label}: this creator ${why.slice(0, 2).join(" and ")}${tail}.`;
}

/**
 * Smart Search: which out-of-radius creators deserve a place.
 * They must be a strong content match and beat what is already available nearby.
 */
export function pickOutside(inside: Match[], outside: Match[], max = Math.max(5, 10 - inside.length)): Match[] {
  const bestInside = Math.max(0, ...inside.map((m) => m.factors.content));
  const strong = outside.filter((m) => m.factors.content >= 0.6 && (m.factors.content > bestInside - 0.05 || inside.filter((i) => i.factors.content >= 0.6).length < 5));
  return strong.sort((a, b) => b.score - a.score).slice(0, max);
}

export type Label = "best" | "closest" | "budget" | "content" | "audience";
export const LABEL_TEXT: Record<Label, string> = { best: "Best overall match", closest: "Closest suitable", budget: "Best budget option", content: "Best content match", audience: "Strongest audience match" };
/** One label per creator, first come first served, in order of usefulness. */
export function labelMatches(ms: Match[], info: Map<string, Candidate>): Record<string, Label> {
  const out: Record<string, Label> = {};
  const suitable = ms.filter((m) => m.factors.content >= 0.5);
  if (!suitable.length) return out;
  const give = (l: Label, list: Match[]) => { const m = list.find((x) => !out[x.id]); if (m) out[m.id] = l; };
  const by = (f: (m: Match) => number) => [...suitable].sort((a, b) => f(b) - f(a));
  give("best", by((m) => m.score));
  give("closest", by((m) => -(info.get(m.id)!.distanceM ?? Infinity)).filter((m) => info.get(m.id)!.distanceM != null));
  give("budget", by((m) => -(info.get(m.id)!.priceGbp ?? Infinity)).filter((m) => info.get(m.id)!.priceGbp != null));
  give("content", by((m) => m.factors.content));
  give("audience", by((m) => m.factors.audience).filter((m) => Object.keys(info.get(m.id)!.audienceCountries).length > 0));
  return out;
}
