import { sys, type Sql } from "./db";
export async function audit(kind: "user" | "staff" | "system" | "mgmt_api", actorId: string | null, action: string, target: string | null, detail: Record<string, unknown> = {}, sql: Sql = sys) {
  await sql`insert into audit_log (actor_kind, actor_id, action, target, detail) values (${kind}, ${actorId}, ${action}, ${target}, ${sql.json(detail as never)})`;
}
export async function securityEvent(kind: string, userId: string | null, ip: string | null, detail: Record<string, unknown> = {}) {
  await sys`insert into security_events (kind, user_id, ip_hash, detail) values (${kind}, ${userId}, ${ip}, ${sys.json(detail as never)})`;
}
