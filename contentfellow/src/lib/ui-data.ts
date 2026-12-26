import { asUser, sys } from "./db";
import { categories, flags } from "./config";
import { env, isDemo } from "./env";
import { getViewer } from "./session";
import { isBrand, isCreator } from "./auth";
import { ratesFor } from "./fees";
export const mapConfig = () => ({ styleUrl: env.MAP_STYLE_URL, google: env.MAP_RENDERER === "google" ? env.GOOGLE_MAPS_BROWSER_KEY ?? null : null });
export async function topicList() { return (await categories()).filter((c) => c.kind === "niche").map((c) => ({ slug: c.slug, label: c.label, parent: c.parent })); }
let cc: { code: string; name: string }[] | null = null;
export const countryList = async () => (cc ??= (await sys`select code, name from countries order by name`).map((r) => ({ code: r.code as string, name: r.name as string })));
export async function currentActor() {
  const v = await getViewer();
  const kind = v && isBrand(v.org) ? ("brand" as const) : v && isCreator(v.org) ? ("creator" as const) : ("guest" as const);
  const who = v?.org ? { userId: v.userId, orgId: v.org.id } : null;
  const [fees, saved, campaigns] = await Promise.all([ratesFor(kind === "brand" ? v!.org!.id : null, "marketplace"), kind === "brand" ? asUser(who, (sql) => sql`select distinct creator_id from shortlist_items`) : [], kind === "brand" ? asUser(who, (sql) => sql`select id, title from campaigns where status = 'live' order by created_at desc limit 50`) : []]);
  return { viewer: v, who, actor: { kind, feeBps: fees.brandFeeBps, campaigns: campaigns.map((c) => ({ id: c.id as string, title: c.title as string })) }, savedIds: saved.map((r) => r.creator_id as string) };
}
export async function marketBase() {
  const [cats, countries, topics, me] = await Promise.all([categories(), countryList(), topicList(), currentActor()]);
  const of = (k: string) => cats.filter((c) => c.kind === k).map((c) => ({ slug: c.slug, label: c.label }));
  return { config: mapConfig(), topics, types: of("creator_type"), tiers: of("tier"), countries, demo: isDemo, me };
}
export const paidPlansOn = async () => !!(await flags()).paid_plans;
