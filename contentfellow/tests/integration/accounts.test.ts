import { expect, test } from "vitest";
import { Client, liveCreator, PASSWORD, signUp, staff, uid } from "../support/client";
import { sys } from "@/lib/db";
import { tick } from "@/lib/worker";
import { totpAt, totpStep } from "@/lib/crypto";
import { mailToken } from "../support/mail";
test.each([["2", "brand"], ["3", "creator"]] as const)("[AT-%s] a %s joins free, with one record", async (n, kind) => {
  const c = await signUp(kind, `Joiner ${kind}`, false); const [o] = await sys`select o.*, p.monthly_minor from orgs o join plans p on p.id = o.plan_id where o.id = ${c.orgId}`; expect(o.monthly_minor).toBe(0); expect(o.public_id).toMatch(n === "2" ? /^BR-/ : /^CR-/);
  expect((await c.html(kind === "brand" ? "/brand" : "/creator")).status).toBe(200);
});
test("[AT-33] [AT-35] [AT-38] joining creates the record, tells the admin once and fills one spreadsheet row", async () => {
  const c = await signUp("creator", "Notify Me"); await sys`update jobs set run_at = now() where status = 'queued'`; for (let i = 0; i < 40 && (await tick()).ran; i++);
  expect((await sys`select title from notifications where audience = 'admin' and title like '%Notify Me%'`)).toHaveLength(1);
  const rows = await sys`select row from sheet_sandbox where sheet = 'Creator registrations' and record_id = ${c.publicId}`; expect(rows).toHaveLength(1); expect(rows[0].row).toMatchObject({ "Display name": "Notify Me", Country: "GB" }); expect(JSON.stringify(rows[0].row)).not.toContain("@");
});
test("joining twice with one email never makes a second account", async () => { const c = await signUp("brand", "Once Only"), d = new Client(), b = { email: c.email.toUpperCase(), password: PASSWORD, name: "Someone Else", kind: "brand", orgName: "Copy", countryCode: "GB", adult: true, terms: true }; await Promise.all([d.ok("/api/auth/register", b), new Client().ok("/api/auth/register", b)]); expect(d.cookie).toBe(""); expect((await sys`select 1 from users where email = ${c.email}`)).toHaveLength(1); });
test("weak passwords, under-18s and missing consent are refused", async () => { const b = { email: `${uid()}@test.example`, password: PASSWORD, name: "Test", kind: "brand", orgName: "Test", countryCode: "GB", adult: true, terms: true }, c = new Client(); await c.fails("/api/auth/register", { ...b, password: "password123" }, 400); await c.fails("/api/auth/register", { ...b, adult: false }, 400); await c.fails("/api/auth/register", { ...b, terms: false }, 400); });
test("email links work once: confirm the address, then reset the password", async () => {
  const c = await signUp("brand", "Mail Test", false); await c.fails("/api/deals", { action: "instant", packageId: crypto.randomUUID() }, 403, "email_unverified");
  const v = await mailToken(c.email, "verify"); await c.ok("/api/auth/verify", { token: v }); await c.fails("/api/auth/verify", { token: v }, 400);
  await new Client().ok("/api/auth/forgot", { email: c.email }); const t = await mailToken(c.email, "reset"); await new Client().ok("/api/auth/reset", { token: t, password: "Another-Good-Pass-77" }); await new Client().fails("/api/auth/reset", { token: t, password: "Another-Good-Pass-78" }, 400);
  expect((await c.get("/api/notifications")).status).toBe(401); // old sessions end
  await new Client().fails("/api/auth/login", { email: c.email, password: PASSWORD }, 401); await new Client().ok("/api/auth/login", { email: c.email, password: "Another-Good-Pass-77" });
});
test("asking to reset an unknown address looks the same", async () => { const a = await new Client().req("POST", "/api/auth/forgot", { email: `${uid()}@nobody.example` }), b = await new Client().req("POST", "/api/auth/forgot", { email: (await signUp("brand", "Known")).email }); expect(a).toEqual(b); });
test("eight wrong passwords lock the account", async () => { const c = await signUp("brand", "Lock Me"); for (let i = 0; i < 8; i++) await new Client().fails("/api/auth/login", { email: c.email, password: "nope-nope-nope" }, 401); await new Client().fails("/api/auth/login", { email: c.email, password: PASSWORD }, 429, "locked"); });
test("[AT-51] staff cannot use admin tools without two-step login, and a code works once", async () => {
  const c = await signUp("brand", "New Admin"); await sys`update users set staff_role = 'owner' where id = ${c.userId}`;
  await c.fails("/api/admin/creator", { id: crypto.randomUUID(), status: "approved" }, 403); expect((await c.html("/admin")).headers.get("location")).toContain("/admin/two-step");
  const s = (await c.ok("/api/auth/mfa-begin")).secret as string, code = totpAt(s, totpStep()); await c.fails("/api/auth/mfa-enable", { code: "000000" }, 400); await c.ok("/api/auth/mfa-enable", { code });
  const d = new Client(); expect(await d.ok("/api/auth/login", { email: c.email, password: PASSWORD })).toMatchObject({ mfa: true }); expect(d.cookie).toBe(""); expect((await d.req("POST", "/api/auth/login", { email: c.email, password: PASSWORD, code })).status).toBe(401);
});
test("[AT-42] [AT-49] private pages need the right account", async () => {
  const g = new Client(), b = await signUp("brand", "Nosy Brand"), c = await signUp("creator", "Nosy Creator");
  for (const p of ["/brand", "/brand/deals", "/brand/campaigns", "/brand/payments", "/creator", "/creator/earnings", "/creator/settings", "/admin", "/admin/finance", "/admin/security", "/messages", "/account"]) { const r = await g.html(p); expect([302, 303, 307], p).toContain(r.status); expect(r.headers.get("location"), p).toContain("/login"); }
  for (const x of [b, c]) for (const p of ["/admin", "/admin/creators", "/admin/finance", "/admin/imports", "/admin/security"]) { const r = await x.html(p); expect(r.status === 307 || r.status === 404, p).toBe(true); }
  for (const a of ["creator", "refund-decide", "settings", "staff", "token", "erase", "import-commit"]) for (const x of [g, b, c]) expect([401, 403], a).toContain((await x.req("POST", `/api/admin/${a}`, {})).status);
  expect((await c.req("POST", "/api/businesses", { action: "remove", id: crypto.randomUUID() })).status).toBe(403);
});
test("staff roles only reach their own area", async () => { const s = await staff("support"); await s.fails("/api/admin/settings", { action: "flag.set", payload: { key: "referrals", enabled: true } }, 403); await s.fails("/api/admin/refund-decide", { id: crypto.randomUUID(), approve: true }, 403); expect((await s.html("/admin/security")).headers.get("location")).toContain("denied"); expect((await s.html("/admin/enquiries")).status).toBe(200); });
test("one login can hold a brand and a creator account", async () => { const c = await signUp("brand", "Two Hats"); await c.ok("/api/orgs", { action: "add", kind: "creator", orgName: "Two Hats Films", countryCode: "GB" }); expect((await c.html("/creator")).status).toBe(200); await c.ok("/api/orgs", { action: "switch", orgId: c.orgId }); expect((await c.html("/brand")).status).toBe(200); await c.fails("/api/orgs", { action: "switch", orgId: (await signUp("brand", "Stranger")).orgId }, 404); expect((await sys`select 1 from users where email = ${c.email}`)).toHaveLength(1); });
test("requests from another website are blocked", async () => { const c = await signUp("brand", "Csrf"); expect((await c.raw("POST", "/api/saved", { action: "list", name: "x" }, { origin: "https://evil.example" })).status).toBe(403); expect((await fetch(process.env.APP_URL + "/api/saved", { method: "POST", headers: { cookie: c.cookie }, body: "{}" })).status).toBe(403); });
test("extra fields cannot raise anyone's powers", async () => { const c = await liveCreator("Mass Assign"); await c.ok("/api/creator", { action: "privacy", namePublic: true, linksPublic: true, slug: `mass-${uid()}`, verification: "verified", featured_until: "2099-01-01", rating_avg: 5 }); expect((await sys`select verification, featured_until, rating_avg from creators where id = ${c.creatorId}`)[0]).toMatchObject({ verification: "unverified", featured_until: null, rating_avg: null }); });
test("a person can download their data, without secrets, and staff can erase it", async () => {
  const c = await signUp("brand", "Forget Me"); await c.ok("/api/auth/stepup", { code: PASSWORD }); const e = JSON.stringify(await c.get("/api/privacy")); expect(e).toContain(c.email); expect(e).not.toMatch(/argon2|password_hash|mfa_secret|token_hash/);
  await c.ok("/api/privacy", { kind: "delete" }); const s = await staff("owner"); await s.ok("/api/admin/erase", { userId: c.userId }); expect((await sys`select 1 from users where email = ${c.email}`)).toHaveLength(0); expect((await c.get("/api/privacy")).status).toBe(401); expect(JSON.stringify(await sys`select * from users where id = ${c.userId}`)).not.toContain("Test Person");
});
test("[AT-41] sessions are safe cookies and logging out ends them", async () => { const c = await signUp("brand", "Cookie"); const r = await new Client().raw("POST", "/api/auth/login", { email: c.email, password: PASSWORD }), s = r.headers.getSetCookie().join(";"); expect(s).toMatch(/HttpOnly/i); expect(s).toMatch(/SameSite=(Lax|Strict)/i); const old = c.cookie; await c.ok("/api/auth/logout"); c.cookie = old; expect((await c.get("/api/notifications")).status).toBe(401); expect((await sys`select password_hash from users where id = ${c.userId}`)[0].password_hash).toMatch(/^\$argon2id\$/); });
test("a login from an unknown browser emails the owner, a known one does not", async () => {
  const c = await signUp("brand", "Devices"), go = (ua: string) => new Client().raw("POST", "/api/auth/login", { email: c.email, password: PASSWORD }, { "user-agent": ua }), n = async () => (await sys`select count(*)::int as n from security_events where kind = 'login_new_device' and user_id = ${c.userId}`)[0].n;
  await go("Strange Browser/1.0"); expect(await n()).toBe(1); await go("Strange Browser/2.5"); expect(await n()).toBe(1);
});
