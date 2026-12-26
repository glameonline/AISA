import { z } from "zod";
import { api } from "@/lib/http";
import { asUser } from "@/lib/db";
export const GET = api({ auth: "user" }, ({ v }) => asUser({ userId: v.userId, orgId: v.org?.id }, async (sql) => ({
  items: await sql`select id, category, priority, title, body, link, read_at, created_at from notifications where user_id = ${v.userId} order by created_at desc limit 30`,
  unread: (await sql`select count(*)::int as n from notifications where user_id = ${v.userId} and read_at is null`)[0].n,
})));
export const POST = api({ auth: "user", body: z.discriminatedUnion("action", [z.object({ action: z.literal("read"), id: z.uuid().optional() }), z.object({ action: z.literal("prefs"), category: z.string().max(40), inApp: z.boolean(), email: z.boolean() })]) }, ({ v, body: b }) => asUser({ userId: v.userId, orgId: v.org?.id }, async (sql) => {
  if (b.action === "read") await sql`update notifications set read_at = now() where user_id = ${v.userId} and read_at is null ${b.id ? sql`and id = ${b.id}` : sql``}`;
  else await sql`insert into notification_prefs (user_id, category, in_app, email) values (${v.userId}, ${b.category}, ${b.inApp}, ${b.email}) on conflict (user_id, category) do update set in_app = excluded.in_app, email = excluded.email`;
}));
