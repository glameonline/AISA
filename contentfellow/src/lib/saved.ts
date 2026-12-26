import { asUser, sys, type Who } from "./db";
import { getCreator, type CreatorCard } from "./search";
export async function savedCreators(listId: string, who: Who): Promise<CreatorCard[]> {
  const ids = await asUser(who, (sql) => sql`select creator_id from shortlist_items where shortlist_id = ${listId} order by added_at desc limit 60`);
  return (await Promise.all(ids.map((r) => getCreator(r.creator_id, who)))).filter((c) => !!c).map((c) => JSON.parse(JSON.stringify(c)));
}
/** A shared link shows only what a visitor could already see. */
export async function sharedList(token: string) {
  const [l] = await sys`select s.id, s.name, o.name as org from shortlists s join orgs o on o.id = s.org_id where s.share_token = ${token} and o.status = 'active'`;
  if (!l) return null;
  const ids = await sys`select creator_id from shortlist_items where shortlist_id = ${l.id} limit 60`;
  return { name: l.name as string, org: l.org as string, creators: (await Promise.all(ids.map((r) => getCreator(r.creator_id, null)))).filter((c) => !!c).map((c) => JSON.parse(JSON.stringify(c)) as CreatorCard) };
}
