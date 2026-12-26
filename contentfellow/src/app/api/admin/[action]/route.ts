import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { can, requireStepUp, type Viewer } from "@/lib/auth";
import { bad, forbidden, notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { moderateCampaign } from "@/lib/campaigns";
import { decideRefund, proposeRefund } from "@/lib/bookings";
import { applyChange, CHANGES, SCOPES, type ChangeAction } from "@/lib/mgmt";
import { clearConfigCache } from "@/lib/config";
import { notifyOrg, syncSheet } from "@/lib/notify";
import { randomToken, sha256 } from "@/lib/crypto";
import { eraseUser } from "@/lib/privacy";
import { commitImport, previewImport, type Mapping } from "@/lib/imports";
import { CURRENCIES } from "@/lib/money";

const id = z.uuid(), note = z.string().trim().max(1000).default("");
type H = { perm: string; stepup?: boolean; body: z.ZodType; run: (v: Viewer, b: any) => Promise<unknown> }; // eslint-disable-line @typescript-eslint/no-explicit-any
const h = <B extends z.ZodType>(perm: string, body: B, run: (v: Viewer, b: z.output<B>) => Promise<unknown>, stepup = false): H => ({ perm, body, run, stepup });

const ACTIONS: Record<string, H> = {
  creator: h("moderate", z.object({ id, status: z.enum(["approved", "rejected", "suspended"]), note }), async (v, b) => {
    const [c] = await sys`update creators set status = ${b.status}, updated_at = now() where id = ${b.id} returning org_id, display_name, slug`;
    if (!c) throw notFound("That creator");
    await audit("staff", v.userId, `creator.${b.status}`, b.id, { note: b.note });
    if (c.org_id) { await notifyOrg(c.org_id, { category: "profile", priority: "high", title: { approved: "Your profile is live", rejected: "Your profile needs changes", suspended: "Your profile has been paused" }[b.status], body: b.note, link: "/creator" }); await syncSheet("Creator registrations", c.org_id); }
  }),
  campaign: h("moderate", z.object({ id, approve: z.boolean(), note }), (v, b) => moderateCampaign(v.userId, b.id, b.approve, b.note)),
  verification: h("moderate", z.object({ kind: z.enum(["brand", "creator"]), id, approve: z.boolean(), note }), async (v, b) => {
    const st = b.approve ? "verified" : "rejected";
    if (b.kind === "creator") { const [c] = await sys`update creators set verification = ${st} where id = ${b.id} returning org_id`; if (!c) throw notFound(); await notifyOrg(c.org_id, { category: "profile", title: b.approve ? "You are verified" : "We could not verify you yet", body: b.note, link: "/creator" }); }
    else { const [o] = await sys`update orgs set verification = ${st} where id = ${b.id} returning id`; if (!o) throw notFound(); await sys`update businesses set ownership = ${st} where org_id = ${b.id} and ownership = 'pending'`; await notifyOrg(b.id, { category: "profile", title: b.approve ? "Your business is verified" : "We could not verify your business yet", body: b.note, link: "/brand/settings" }); await syncSheet("Brand registrations", b.id); }
    await audit("staff", v.userId, `verification.${st}`, b.id, { note: b.note });
  }),
  account: h("moderate", z.object({ id, status: z.enum(["active", "suspended"]), note: z.string().trim().min(3, "Give a reason.") }), async (v, b) => {
    const [o] = await sys`update orgs set status = ${b.status} where id = ${b.id} and status <> 'closed' returning id, kind`; if (!o) throw notFound("That account");
    if (b.status === "suspended") { await sys`update creators set status = 'suspended' where org_id = ${b.id}`; await sys`update campaigns set status = 'paused' where org_id = ${b.id} and status = 'live'`; }
    await audit("staff", v.userId, `account.${b.status}`, b.id, { note: b.note });
  }, true),
  "refund-propose": h("finance.propose", z.object({ id, amountMinor: z.number().int().nonnegative(), note: z.string().trim().min(5, "Explain the decision.") }), (v, b) => proposeRefund(v, b.id, b.amountMinor, b.note), true),
  "refund-decide": h("finance.decide", z.object({ id, approve: z.boolean() }), (v, b) => decideRefund(v, b.id, b.approve), true),
  enquiry: h("support", z.object({ id, status: z.enum(["open", "in_progress", "closed"]) }), async (v, b) => { await sys`update enquiries set status = ${b.status} where id = ${b.id}`; await syncSheet("Enquiries", b.id); }),
  report: h("moderate", z.object({ id, status: z.enum(["open", "closed"]) }), async (v, b) => { await sys`update reports set status = ${b.status} where id = ${b.id}`; await audit("staff", v.userId, `report.${b.status}`, b.id); }),
  review: h("moderate", z.object({ id, hidden: z.boolean() }), async (v, b) => { await sys`update reviews set status = ${b.hidden ? "hidden" : "published"} where id = ${b.id}`; await audit("staff", v.userId, b.hidden ? "review.hidden" : "review.shown", b.id); }),
  settings: h("*", z.object({ action: z.enum(Object.keys(CHANGES) as [ChangeAction, ...ChangeAction[]]), payload: z.unknown() }), (v, b) => applyChange(b.action, b.payload, v.userId), true),
  change: h("*", z.object({ id, approve: z.boolean() }), async (v, b) => {
    const [c] = await sys`update mgmt_changes set status = ${b.approve ? "applied" : "rejected"}, decided_by = ${v.userId}, decided_at = now() where id = ${b.id} and status = 'awaiting_approval' returning action, payload`;
    if (!c) throw notFound("That request");
    if (b.approve) await applyChange(c.action, c.payload, v.userId); else await audit("staff", v.userId, "change.rejected", b.id);
  }, true),
  "settings-other": h("*", z.object({ key: z.enum(["indexing", "retention", "restricted"]), value: z.union([z.record(z.string(), z.number().int().min(0).max(1000)), z.array(z.string().trim().min(2).max(60)).max(100)]) }), async (v, b) => {
    if (Array.isArray(b.value) !== (b.key === "restricted")) throw bad("That value does not fit this setting.");
    await sys`update settings set value = ${sys.json(b.value as never)}, updated_at = now(), updated_by = ${v.userId} where key = ${b.key}`; clearConfigCache(); await audit("staff", v.userId, `settings.${b.key}`, null, { value: b.value });
  }),
  fx: h("finance.decide", z.object({ currency: z.enum(CURRENCIES), rate: z.number().positive().max(1000), source: z.string().trim().min(2).max(80) }), async (v, b) => { if (b.currency === "GBP") throw bad("GBP is the base currency."); await sys`update fx_rates set per_gbp = ${b.rate}, source = ${b.source}, updated_at = now() where currency = ${b.currency}`; clearConfigCache(); await audit("staff", v.userId, "fx.updated", b.currency, { rate: b.rate }); }),
  category: h("*", z.object({ kind: z.enum(["niche", "industry", "creator_type"]), slug: z.string().regex(/^[a-z0-9-]{2,40}$/, "Use lower-case letters, numbers and hyphens."), label: z.string().trim().min(2).max(60), parent: z.string().max(40).nullish(), keywords: z.array(z.string().trim().min(1).max(40)).max(60), related: z.array(z.string().max(40)).max(20).default([]), active: z.boolean().default(true) }), async (v, b) => {
    await sys`insert into categories (kind, slug, label, parent, keywords, related, active, sort) values (${b.kind}, ${b.slug}, ${b.label}, ${b.parent || null}, ${b.keywords}, ${b.related}, ${b.active}, 500) on conflict (kind, slug) do update set label = excluded.label, parent = excluded.parent, keywords = excluded.keywords, related = excluded.related, active = excluded.active`; clearConfigCache(); await audit("staff", v.userId, "category.saved", `${b.kind}/${b.slug}`);
  }),
  page: h("content", z.object({ slug: z.string().regex(/^[a-z0-9-]{3,80}$/), section: z.enum(["guide", "help", "legal"]), title: z.string().trim().min(5).max(120), description: z.string().trim().min(20).max(300), answer: z.string().trim().max(600).default(""), body: z.string().max(40_000), published: z.boolean() }), async (v, b) => {
    await sys`insert into content_pages (slug, section, title, description, answer, body_md, published) values (${b.slug}, ${b.section}, ${b.title}, ${b.description}, ${b.answer}, ${b.body}, ${b.published}) on conflict (slug) do update set section = excluded.section, title = excluded.title, description = excluded.description, answer = excluded.answer, body_md = excluded.body_md, published = excluded.published, updated_at = now()`; await audit("staff", v.userId, "page.saved", b.slug, { published: b.published });
  }),
  job: h("*", z.object({ id }), async (v, b) => { const r = await sys`update jobs set status = 'queued', attempts = 0, run_at = now() where id = ${b.id} and status in ('dead','queued')`; if (!r.count) throw notFound("That job"); await audit("staff", v.userId, "job.retried", b.id); }),
  "notify-read": h("users.read", z.object({ id: id.optional() }), async (_v, b) => { await sys`update notifications set read_at = now() where audience = 'admin' and read_at is null ${b.id ? sys`and id = ${b.id}` : sys``}`; }),
  staff: h("*", z.object({ email: z.email(), role: z.enum(["owner", "finance", "support", "moderator"]).nullable() }), async (v, b) => {
    const [u] = await sys`select id from users where email = ${b.email} and status = 'active'`; if (!u) throw notFound("An account with that email");
    if (u.id === v.userId) throw bad("Ask another owner to change your own role.");
    await sys`update users set staff_role = ${b.role} where id = ${u.id}`; await sys`update sessions set revoked_at = now() where user_id = ${u.id} and revoked_at is null`; await audit("staff", v.userId, "staff.role", u.id, { role: b.role });
  }, true),
  token: h("*", z.object({ name: z.string().trim().min(2).max(60), scopes: z.array(z.enum(Object.keys(SCOPES) as [string, ...string[]])).min(1, "Choose at least one permission."), days: z.number().int().min(1).max(365).default(90) }), async (v, b) => {
    const t = "cfm_" + randomToken(32); await sys`insert into mgmt_tokens (name, token_hash, scopes, created_by, expires_at) values (${b.name}, ${sha256(t)}, ${b.scopes}, ${v.userId}, now() + make_interval(days => ${b.days}))`; await audit("staff", v.userId, "token.created", b.name, { scopes: b.scopes }); return { token: t };
  }, true),
  "token-revoke": h("*", z.object({ id }), async (v, b) => { await sys`update mgmt_tokens set revoked_at = now() where id = ${b.id}`; await audit("staff", v.userId, "token.revoked", b.id); }),
  erase: h("*", z.object({ userId: id }), (v, b) => { if (b.userId === v.userId) throw bad("You cannot erase your own account."); return eraseUser(b.userId, v.userId); }, true),
  "import-commit": h("*", z.object({ id }), async (v, b) => ({ created: await commitImport(b.id, v.userId) }), true),
};
export const POST = api({ auth: "user", limit: [120, 60] }, async ({ params: { action }, req, v }) => {
  if (!v.staffRole) throw forbidden();
  if (action === "import-preview") {
    if (!can(v, "*")) throw forbidden();
    if (Number(req.headers.get("content-length") ?? 0) > 6_000_000) throw bad("Import files can be up to 5 MB.");
    const f = await req.formData(), file = f.get("file"), s = (k: string) => String(f.get(k) ?? "").trim();
    if (!(file instanceof File)) throw bad("Choose a CSV or Excel file.");
    if (s("source").length < 3 || s("basis").length < 3) throw bad("Say where the list came from and why you may use it.");
    const mapping = JSON.parse(s("mapping") || "{}") as Mapping;
    return previewImport({ filename: file.name, bytes: new Uint8Array(await file.arrayBuffer()), mapping, source: s("source").slice(0, 200), lawfulBasis: s("basis").slice(0, 200), bulkCategory: s("category") || null, userId: v.userId });
  }
  const a = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
  if (!a) throw notFound();
  if (!can(v, a.perm)) throw forbidden(v.mfaPassed ? undefined : "Set up two-step login first.");
  if (a.stepup) requireStepUp(v);
  return a.run(v, a.body.parse(await req.json().catch(() => ({}))));
});
