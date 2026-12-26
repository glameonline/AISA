import { z } from "zod";
import { api } from "@/lib/http";
import { asUser } from "@/lib/db";
import { randomToken } from "@/lib/crypto";
import { notFound } from "@/lib/errors";
export const GET = api({ auth: "brand" }, ({ v }) => asUser({ userId: v.userId, orgId: v.org.id }, async (sql) => ({ ids: (await sql`select distinct creator_id from shortlist_items`).map((r) => r.creator_id) })));
export const POST = api({ auth: "brand", limit: [120, 60], body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("toggle"), creatorId: z.uuid(), on: z.boolean(), listId: z.uuid().optional() }), z.object({ action: z.literal("list"), name: z.string().trim().min(1).max(60) }), z.object({ action: z.literal("share"), listId: z.uuid(), on: z.boolean() }), z.object({ action: z.literal("delete-list"), listId: z.uuid() }),
  z.object({ action: z.literal("search"), name: z.string().trim().min(1).max(80), query: z.record(z.string(), z.string().max(200)) }), z.object({ action: z.literal("delete-search"), id: z.uuid() }),
]) }, ({ v, body: b }) => asUser({ userId: v.userId, orgId: v.org.id }, async (sql) => {
  const org = v.org.id;
  if (b.action === "toggle") {
    if (!b.on) { await sql`delete from shortlist_items where creator_id = ${b.creatorId} ${b.listId ? sql`and shortlist_id = ${b.listId}` : sql``}`; return; }
    let [l] = b.listId ? await sql`select id from shortlists where id = ${b.listId}` : await sql`select id from shortlists order by created_at limit 1`;
    if (!l && b.listId) throw notFound("That list");
    if (!l) [l] = await sql`insert into shortlists (org_id) values (${org}) returning id`;
    await sql`insert into shortlist_items (shortlist_id, creator_id) values (${l.id}, ${b.creatorId}) on conflict do nothing`;
  } else if (b.action === "list") return (await sql`insert into shortlists (org_id, name) values (${org}, ${b.name}) returning id`)[0];
  else if (b.action === "share") { const t = b.on ? randomToken(18) : null; const r = await sql`update shortlists set share_token = ${t} where id = ${b.listId}`; if (!r.count) throw notFound("That list"); return { token: t }; }
  else if (b.action === "delete-list") await sql`delete from shortlists where id = ${b.listId}`;
  else if (b.action === "search") return (await sql`insert into saved_searches (org_id, name, query) values (${org}, ${b.name}, ${sql.json(b.query)}) returning id`)[0];
  else await sql`delete from saved_searches where id = ${b.id}`;
}));
