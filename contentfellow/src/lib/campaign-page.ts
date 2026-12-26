import { listingSchema, searchCampaigns } from "./campaigns";
import { isCreator, type Viewer } from "./auth";
import { sys } from "./db";
export async function campaignPageData(raw: Record<string, string>, v: Viewer | null, local = false) {
  const creatorId = isCreator(v?.org ?? null) ? v!.org!.creatorId : null;
  const [h] = creatorId ? await sys`select st_y(c.geog::geometry) as lat, st_x(c.geog::geometry) as lon, p.name, round(c.travel_radius_km / 1.609344)::int as miles from creators c left join places p on p.id = c.place_id where c.id = ${creatorId}` : [];
  const flat = Object.fromEntries(Object.entries(raw).filter(([, x]) => typeof x === "string"));
  const q = local && h?.lat != null && !flat.lat ? { lat: String(h.lat), lon: String(h.lon), label: h.name, miles: String(Math.min(250, Math.max(10, h.miles))), ...flat } : flat;
  const ok = listingSchema.safeParse(q), initial = await searchCampaigns(ok.success ? ok.data : listingSchema.parse({}), v ? { userId: v.userId, orgId: v.org?.id } : null, creatorId);
  return { initial: JSON.parse(JSON.stringify(initial)) as typeof initial, query: new URLSearchParams(ok.success ? q : {}).toString(), home: h?.lat != null ? { lat: h.lat as number, lon: h.lon as number, name: h.name as string } : null };
}
