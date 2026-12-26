import { sys } from "./db";
import type { NicheRow } from "./classify";
import type { Weights } from "./matching";

const TTL = 15_000;
const store = new Map<string, { at: number; v: Promise<unknown> }>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.v as Promise<T>;
  const v = load();
  v.catch(() => store.delete(key));
  store.set(key, { at: Date.now(), v });
  return v;
}
export const clearConfigCache = () => store.clear();

export interface Settings {
  fees: { creator_marketplace_bps: number; creator_originated_bps: number; featured_listing_minor: number };
  matching: Weights;
  indexing: { min_listings: number };
  retention: Record<string, number>;
  restricted: string[];
}
export const settings = () => cached("settings", async () => Object.fromEntries((await sys`select key, value from settings`).map((r) => [r.key, r.value])) as unknown as Settings);
export const flags = () => cached("flags", async () => Object.fromEntries((await sys`select key, enabled from feature_flags`).map((r) => [r.key, r.enabled])) as Record<string, boolean>);
export const fx = () => cached("fx", async () => ({ GBP: 1, ...Object.fromEntries((await sys`select currency, per_gbp from fx_rates`).map((r) => [r.currency, r.per_gbp])) }) as Record<string, number>);
export interface Category { kind: string; slug: string; label: string; parent: string | null; keywords: string[]; related: string[]; min_followers: number | null; max_followers: number | null }
export const categories = () => cached("cats", async () => (await sys`select kind, slug, label, parent, keywords, related, min_followers, max_followers from categories where active order by kind, sort, label`) as unknown as Category[]);
export const niches = async (): Promise<NicheRow[]> => (await categories()).filter((c) => c.kind === "niche");
export const nicheMap = async () => new Map((await niches()).map((n) => [n.slug, n]));
export const plans = () => cached("plans", async () => (await sys`select * from plans where active order by audience, sort`) as unknown as { id: string; audience: string; name: string; monthly_minor: number; booking_fee_bps: number | null; description: string }[]);

export const toGbp = (minor: number, cur: string, rates: Record<string, number>) => Math.round(minor / (rates[cur] ?? 1));
export const fromGbp = (minor: number, cur: string, rates: Record<string, number>) => Math.round(minor * (rates[cur] ?? 1));
