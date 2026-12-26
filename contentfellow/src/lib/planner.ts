import type { CreatorCard } from "./search";
import { bps, calculateFees, spendableWithin } from "./money";
export interface PlanPick { id: string; slug: string; name: string; priceGbp: number; avgViews: number | null; tier: string | null; score: number; reason: string }
export interface Strategy { key: string; title: string; why: string; picks: PlanPick[]; creatorSpend: number; bookingFee: number; total: number; left: number; views: number | null; viewsKnownFor: number; cpm: number | null }

/** Options within a budget, booking fee included. Views are the sum of each creator's recent average: an estimate, never a promise. */
export function planStrategies(pool: (CreatorCard & { priceGbp: number })[], budget: number, feeBps: number): Strategy[] {
  const cap = spendableWithin(budget, feeBps);
  const ok = pool.filter((c) => c.priceGbp > 0 && c.priceGbp <= cap);
  const make = (key: string, title: string, why: string, cs: typeof ok): Strategy | null => {
    if (!cs.length) return null;
    const spend = cs.reduce((s, c) => s + c.priceGbp, 0), fee = cs.reduce((s, c) => s + bps(c.priceGbp, feeBps), 0);
    const known = cs.filter((c) => c.avgViews != null), views = known.reduce((s, c) => s + c.avgViews!, 0);
    const knownCost = known.reduce((s, c) => s + calculateFees(c.priceGbp, { brandFeeBps: feeBps, creatorFeeBps: 0 }).brandTotal, 0);
    return { key, title, why, picks: cs.map((c) => ({ id: c.id, slug: c.slug, name: c.name, priceGbp: c.priceGbp, avgViews: c.avgViews, tier: c.tier, score: c.score, reason: c.reason })), creatorSpend: spend, bookingFee: fee, total: spend + fee, left: budget - spend - fee,
      views: known.length ? views : null, viewsKnownFor: known.length, cpm: views > 0 ? Math.round((knownCost / views) * 1000) : null };
  };
  const fill = (order: typeof ok, max: number, spread = false) => {
    const out: typeof ok = []; let left = budget; const seen = new Set<string>();
    for (const c of order) {
      const cost = c.priceGbp + bps(c.priceGbp, feeBps), group = `${c.niches[0]?.slug}:${c.channels[0]?.platform}`;
      if (out.length >= max || cost > left || (spread && seen.has(group))) continue;
      out.push(c); seen.add(group); left -= cost;
    }
    return out;
  };
  const byScore = [...ok].sort((a, b) => b.score - a.score);
  const relevant = byScore.filter((c) => c.score >= (byScore[0]?.score ?? 0) * 0.6);
  const biggest = [...relevant].sort((a, b) => (b.avgViews ?? 0) - (a.avgViews ?? 0) || b.score - a.score);
  const value = [...relevant].sort((a, b) => b.score / Math.sqrt(b.priceGbp) - a.score / Math.sqrt(a.priceGbp));
  const plans = [
    make("one", "One larger creator", "One partner to manage, with the biggest typical audience that fits your budget.", biggest.slice(0, 1)),
    make("several", "Several smaller creators", "Spreads the budget, so one weak post matters less, and gives you more content.", fill(value, 8)),
    make("mixed", "A mix of platforms and topics", "Reaches different audiences and shows you what works before you spend more.", fill(byScore, 6, true)),
  ].filter((x): x is Strategy => !!x);
  const seen = new Set<string>();
  return plans.filter((p) => { const k = p.picks.map((x) => x.id).sort().join(); return !seen.has(k) && !!seen.add(k); });
}
