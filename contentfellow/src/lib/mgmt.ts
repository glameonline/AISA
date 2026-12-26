// Scoped management API for Muse. Reads and content edits only; anything sensitive becomes a request that a person approves.
import { z } from "zod";
import { NextResponse } from "next/server";
import { sha256 } from "./crypto";
import { sys } from "./db";
import { AppError, bad } from "./errors";
import { errorResponse } from "./http";
import { rateLimit } from "./ratelimit";
import { audit } from "./audit";
import { notifyAdmin } from "./notify";
import { clearConfigCache } from "./config";

export const SCOPES = { "metrics:read": "Read totals", "activity:read": "Read recent registrations, campaigns, enquiries and alerts, without names or contact details", "health:read": "Read job and integration health", "content:write": "Create and edit draft guides and help pages", "categories:write": "Edit category labels and keywords", "changes:request": "Ask for a sensitive change that a person must approve" } as const;
export type Scope = keyof typeof SCOPES;
export function mgmt(scope: Scope, fn: (c: { tokenId: string; req: Request; params: Record<string, string> }) => Promise<unknown>) {
  return async (req: Request, x: { params: Promise<any> }) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      const raw = req.headers.get("authorization")?.match(/^Bearer (cfm_[\w-]{20,})$/)?.[1];
      const [t] = raw ? await sys`update mgmt_tokens set last_used_at = now() where token_hash = ${sha256(raw)} and revoked_at is null and expires_at > now() returning id, scopes` : [];
      if (!t) throw new AppError(401, "bad_token", "A valid management token is needed.");
      await rateLimit(`mgmt:${t.id}`, 120, 60);
      if (!t.scopes.includes(scope)) { await audit("mgmt_api", t.id, "denied", new URL(req.url).pathname, { needs: scope }); throw new AppError(403, "missing_scope", `This token does not have the ${scope} permission.`); }
      const out = await fn({ tokenId: t.id, req, params: await x.params });
      if (req.method !== "GET") await audit("mgmt_api", t.id, `${req.method} ${new URL(req.url).pathname}`, null);
      return NextResponse.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) { return errorResponse(e); }
  };
}
const bpsv = z.number().int().min(0).max(5000);
/** The complete list of sensitive changes Muse may request. There is no deploy, delete-user, refund or payout action. */
export const CHANGES = {
  "fees.update": z.object({ creator_marketplace_bps: bpsv, creator_originated_bps: bpsv, featured_listing_minor: z.number().int().min(0).max(1_000_000) }),
  "plan.update": z.object({ id: z.string(), monthly_minor: z.number().int().min(0).max(10_000_000), booking_fee_bps: bpsv.nullable() }),
  "flag.set": z.object({ key: z.string(), enabled: z.boolean() }),
  "matching.update": z.object({ content: z.number().min(0).max(100), audience: z.number().min(0).max(100), budget: z.number().min(0).max(100), performance: z.number().min(0).max(100), geography: z.number().min(0).max(100), reliability: z.number().min(0).max(100) }).refine((w) => Object.values(w).reduce((a, b) => a + b, 0) === 100, "Weights must add up to 100."),
  "content.publish": z.object({ slug: z.string(), published: z.boolean() }),
} as const;
export type ChangeAction = keyof typeof CHANGES;
export async function requestChange(tokenId: string, action: string, payload: unknown) {
  if (!Object.hasOwn(CHANGES, action)) throw bad(`Allowed actions: ${Object.keys(CHANGES).join(", ")}.`);
  const p = CHANGES[action as ChangeAction].parse(payload);
  const [c] = await sys`insert into mgmt_changes (token_id, action, payload) values (${tokenId}, ${action}, ${sys.json(p as never)}) returning id, status`;
  await notifyAdmin({ category: "change_request", priority: "high", title: `Muse asks to change: ${action}`, body: JSON.stringify(p).slice(0, 200), link: "/admin/changes" });
  return c;
}
export async function applyChange(action: ChangeAction, raw: unknown, actor: string) {
  const p = CHANGES[action].parse(raw) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  let n: { count: number };
  if (action === "fees.update") n = await sys`update settings set value = ${sys.json(p)}, updated_at = now() where key = 'fees'`;
  else if (action === "matching.update") n = await sys`update settings set value = ${sys.json(p)}, updated_at = now() where key = 'matching'`;
  else if (action === "plan.update") n = await sys`update plans set monthly_minor = ${p.monthly_minor}, booking_fee_bps = ${p.booking_fee_bps} where id = ${p.id}`;
  else if (action === "flag.set") n = await sys`update feature_flags set enabled = ${p.enabled} where key = ${p.key}`;
  else n = await sys`update content_pages set published = ${p.published}, updated_at = now() where slug = ${p.slug}`;
  if (!n.count) throw bad("Nothing matched that change.");
  clearConfigCache();
  await audit("staff", actor, `change.${action}`, null, p);
}
