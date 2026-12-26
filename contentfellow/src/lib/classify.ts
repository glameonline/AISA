// Deterministic text classification. Works with no AI provider; the AI layer can refine it.
export interface NicheRow { slug: string; label: string; parent: string | null; keywords: string[]; related: string[] }
export interface NicheHit { niche: string; score: number }

export const normalise = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[_/|]+/g, " ").replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function countKeyword(text: string, kw: string) {
  return (text.match(new RegExp(`(?<![a-z0-9])${esc(normalise(kw))}(?![a-z0-9])`, "g")) ?? []).length;
}

/** Weighted keyword hits. Texts listed first (names, titles) should carry more weight. */
export function classifyNiches(texts: { text: string; weight: number }[], niches: NicheRow[]): NicheHit[] {
  const hits: NicheHit[] = [];
  for (const n of niches) {
    let s = 0;
    for (const t of texts) {
      const norm = normalise(t.text);
      for (const k of new Set(n.keywords.map(normalise))) s += Math.min(countKeyword(norm, k), 4) * t.weight * (k.includes(" ") ? 1.5 : 1);
    }
    if (s > 0) hits.push({ niche: n.slug, score: n.parent ? s * 1.4 : s }); // a specific niche beats its general parent
  }
  hits.sort((a, b) => b.score - a.score);
  const top = hits[0]?.score ?? 1;
  return hits.map((h) => ({ niche: h.niche, score: Math.round((h.score / top) * 100) / 100 }));
}

/** How well one niche serves another: 1 identical, 0 unrelated. */
export function nicheAffinity(wanted: string, has: string, all: Map<string, NicheRow>): number {
  if (wanted === has) return 1;
  const w = all.get(wanted), h = all.get(has);
  if (!w || !h) return 0;
  if (w.related.includes(has) || h.related.includes(wanted)) return 0.7;
  if (h.slug === w.parent) return 0.5; // general food creator for a burger brief
  if (w.slug === h.parent) return 0.8; // burger specialist for a general food brief
  if (w.parent && w.parent === h.parent) return 0.2; // Chinese-food reviewer for a burger brief
  return 0;
}
