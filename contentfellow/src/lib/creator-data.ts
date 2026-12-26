import { asUser } from "./db";
import type { Viewer } from "./auth";
import type { Chan, Pack } from "@/components/creator-forms";
const w = (v: Viewer) => ({ userId: v.userId, orgId: v.org!.id }), id = (v: Viewer) => v.org!.creatorId!;
export const myCreator = async (v: Viewer) => (await asUser(w(v), (sql) => sql`select c.*, p.name as place, coalesce(x.min_acceptable_minor, 0) as min_minor from creators c left join places p on p.id = c.place_id left join creator_private x on x.creator_id = c.id where c.id = ${id(v)}`))[0];
export const myChannels = async (v: Viewer): Promise<Chan[]> => (await asUser(w(v), (sql) => sql`select id, platform, handle, url, followers, avg_views, engagement_rate, metric_source from channels where creator_id = ${id(v)} order by followers desc nulls last`)).map((c) => ({ id: c.id, platform: c.platform, handle: c.handle, url: c.url ?? "", followers: c.followers == null ? null : Number(c.followers), avgViews: c.avg_views == null ? null : Number(c.avg_views), engagement: c.engagement_rate == null ? null : Number(c.engagement_rate), verified: c.metric_source === "verified_api" }));
export const myPackages = async (v: Viewer): Promise<Pack[]> => JSON.parse(JSON.stringify(await asUser(w(v), (sql) => sql`select * from packages where creator_id = ${id(v)} and active order by sort, price_minor`)));
