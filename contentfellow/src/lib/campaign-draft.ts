import { asUser } from "./db";
import type { Viewer } from "./auth";
import { countryList, topicList } from "./ui-data";
import { ratesFor } from "./fees";
import { OBJECTIVES } from "./campaigns";
export async function campaignFormData(v: Viewer) {
  const [topics, countries, rates, biz] = await Promise.all([topicList(), countryList(), ratesFor(v.org!.id, "marketplace"), asUser({ userId: v.userId, orgId: v.org!.id }, (sql) => sql`select id, name, profile from businesses where org_id = ${v.org!.id} order by created_at`)]);
  return { topics, countries, objectives: OBJECTIVES, feeBps: rates.brandFeeBps, businesses: biz.map((b) => ({ id: b.id as string, name: b.name as string, niches: (b.profile?.niches ?? []) as string[] })) };
}
