import { sys, type Sql } from "./db";
import { enqueue } from "./jobs";
interface N { category: string; title: string; body?: string; link?: string; priority?: "low" | "normal" | "high" | "critical"; dedupe?: string; sql?: Sql }

export async function notifyAdmin(n: N) {
  const sql = n.sql ?? sys;
  await sql`insert into notifications (audience, category, priority, title, body, link, dedupe_key)
    values ('admin', ${n.category}, ${n.priority ?? "normal"}, ${n.title}, ${n.body ?? ""}, ${n.link ?? null}, ${n.dedupe ? "admin:" + n.dedupe : null}) on conflict (dedupe_key) do nothing`;
}
/** Notifies every member of an organisation, respecting each person's preferences. */
export async function notifyOrg(orgId: string | null, n: N) {
  if (!orgId) return;
  const sql = n.sql ?? sys;
  const people = await sql`select u.id, u.email, coalesce(p.in_app, true) as in_app, coalesce(p.email, true) as by_email
    from org_members m join users u on u.id = m.user_id and u.status = 'active'
    left join notification_prefs p on p.user_id = u.id and p.category = ${n.category} where m.org_id = ${orgId}`;
  for (const p of people) {
    const key = n.dedupe ? `${p.id}:${n.dedupe}` : null;
    if (p.in_app) await sql`insert into notifications (user_id, category, priority, title, body, link, dedupe_key)
      values (${p.id}, ${n.category}, ${n.priority ?? "normal"}, ${n.title}, ${n.body ?? ""}, ${n.link ?? null}, ${key}) on conflict (dedupe_key) do nothing`;
    if (p.by_email) await enqueue("email", { to: p.email, template: n.category, subject: n.title, body: n.body ?? "", link: n.link ?? null }, { dedupe: key ? `email:${key}` : undefined, sql });
  }
}
/** Mirrors a record to the operations spreadsheet. The database stays the source of truth. */
export const syncSheet = (sheet: string, id: string, sql?: Sql) => enqueue("sheet_sync", { sheet, id }, { sql });
