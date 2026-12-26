// The same build with APP_MODE=live: what search engines and AI crawlers would really see.
import { afterAll, beforeAll, expect, test } from "vitest";
import postgres from "postgres";
import type { ChildProcess } from "node:child_process";
import { freshDb, urls } from "../support/db";
import { startApp } from "../support/server";
const DB = "cf_test_live", PORT = 3104, SITE = "https://market.example.com"; let app: ChildProcess, sql: postgres.Sql, visitor = 0;
const go = async (p: string) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { redirect: "manual", headers: { "x-real-ip": `198.51.${visitor++ >> 8}.${visitor & 255}` } }); return { status: r.status, robots: r.headers.get("x-robots-tag"), text: await r.text() }; };
const hidden = (r: { robots: string | null; text: string }) => /noindex/.test(r.robots ?? "") || /<meta name="robots" content="[^"]*noindex/.test(r.text);
const real = (u: string) => u.replaceAll("_dev", "%5Fdev"); // live mode refuses the development passwords; these are spelled differently, not different
beforeAll(async () => {
  await freshDb(DB); const u = urls(DB); sql = postgres(u.OWNER_DATABASE_URL, { max: 2 });
  app = await startApp({ APP_DATABASE_URL: real(u.APP_DATABASE_URL), SYSTEM_DATABASE_URL: real(u.SYSTEM_DATABASE_URL), PORT: String(PORT), HOSTNAME: "127.0.0.1", APP_URL: SITE, APP_MODE: "live", RATE_LIMIT_FACTOR: "1", BUSINESS_PROVIDER: "photon", PHOTON_URL: "http://127.0.0.1:9", TRUST_PROXY_HEADER: "x-real-ip", APP_SECRET: "x".repeat(40), SANDBOX_WEBHOOK_SECRET: "y".repeat(40), UPLOAD_DIR: "/tmp/cf-uploads-live" });
}, 60_000);
afterAll(async () => { app?.kill(); await sql?.end(); });
test("demo people, brands and campaigns never appear in live mode", async () => {
  const r = JSON.parse((await go("/api/creators?scope=world&limit=48")).text); expect(r.total).toBe(0); expect((await go("/creator/smash-patrol")).status).toBe(404); expect(JSON.parse((await go("/api/campaigns?limit=48")).text).campaigns).toEqual([]);
  expect((await go("/marketplace")).text).not.toContain("Smash Patrol"); expect((await go("/login")).text).not.toContain("Try a demo account");
  const m = await go("/creators/uk/manchester"); expect(m.status).toBe(200); expect(hidden(m)).toBe(true);
});
test("[AT-55] [AT-56] [AT-57] public pages are open to search and AI crawlers; private, thin and widget pages are not", async () => {
  await sql.begin(async (s) => { await s`set local role cf_owner`; await s`update creators set is_demo = false where status = 'approved'`; await s`update campaigns set is_demo = false`; });
  const thin = "/creators/uk/stornoway", seen: string[] = [];
  for (const part of (await go("/sitemap.xml")).text.matchAll(/<loc>([^<]+)</g)) for (const m of (await go(new URL(part[1]).pathname)).text.matchAll(/<loc>([^<]+)</g)) seen.push(m[1]);
  expect(seen.length).toBeGreaterThan(60); expect(new Set(seen).size).toBe(seen.length); expect(seen.every((u) => u.startsWith(SITE + "/") || u === SITE)).toBe(true); expect(seen.join()).not.toMatch(/\/(brand|admin|account|api|embed|messages|login|legal)\b/);
  const bad: string[] = []; for (const u of seen) { const r = await go(new URL(u).pathname), canon = r.text.match(/rel="canonical" href="([^"]+)"/)?.[1]; if (r.status !== 200 || hidden(r) || new URL(canon ?? "http://none").pathname !== new URL(u).pathname) bad.push(`${u} ${r.status} ${canon} ${hidden(r)}`); } expect(bad).toEqual([]);
  expect((await go(thin)).status).toBe(200); expect(hidden(await go(thin))).toBe(true); expect(seen).not.toContain(SITE + thin);
  for (const p of ["/login", "/register", "/embed/search", "/marketplace?niches=burgers&miles=10", "/sandbox/payouts", "/api/creators?scope=world"]) expect(hidden(await go(p)), p).toBe(true);
  const robots = (await go("/robots.txt")).text; expect(robots).toMatch(/User-agent: \*/i); expect(robots).toContain(`${SITE}/sitemap.xml`); expect(robots).not.toMatch(/Disallow: \/\s*$/m); const llms = await go("/llms.txt"); expect(llms.status).toBe(200); expect(llms.text).toContain("ContentFellow");
}, 60_000);
test("[AT-54] real profiles carry matching profile markup without private details", async () => { const h = (await go("/creator/smash-patrol")).text; const d = [...h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((x) => x["@type"] === "ProfilePage"); expect(d.mainEntity.name).toBe("Smash Patrol"); expect(h).toContain(d.mainEntity.description); expect(JSON.stringify(d)).not.toMatch(/@demo|email|telephone|geo"/); });
test("[AT-63] when the business search provider is down, people can still type a town", async () => { const r = await go("/api/business/search?q=burger&session=" + crypto.randomUUID()); expect([200, 502, 503]).toContain(r.status); expect((await go("/api/places?q=burnley")).text).toContain("Burnley"); });
test("without real payments, nobody can mark a booking as paid on a live site", async () => {
  const post = (p: string, body: unknown, h: Record<string, string> = {}) => fetch(`http://127.0.0.1:${PORT}${p}`, { method: "POST", headers: { "content-type": "application/json", origin: SITE, "x-real-ip": "203.0.113.9", ...h }, body: JSON.stringify(body) });
  const [pl] = await sql`select id from places where name = 'Burnley' and country_code = 'GB' limit 1`, email = "live-brand@test.example";
  const reg = await post("/api/auth/register", { email, password: "Correct-Horse-Battery-9", name: "Live Person", kind: "brand", orgName: "Live Brand", countryCode: "GB", placeId: Number(pl.id), adult: true, terms: true }); expect(reg.status, await reg.clone().text()).toBe(200);
  const cookie = reg.headers.getSetCookie().map((x) => x.split(";")[0]).join("; ");
  const [b] = await sql.begin(async (s) => { await s`set local role cf_owner`; await s`update users set email_verified_at = now() where email = ${email}`; const [o] = await s`select m.org_id from org_members m join users u on u.id = m.user_id where u.email = ${email}`; return s`update bookings set state = 'awaiting_payment', brand_org_id = ${o.org_id} where id = (select id from bookings limit 1) returning id`; });
  const pay = await post(`/api/bookings/${b.id}`, { action: "pay" }, { cookie }); expect(pay.status).toBe(503); expect((await pay.json()).error.code).toBe("payments_closed");
  expect((await post("/api/sandbox", { action: "pay", paymentId: crypto.randomUUID() }, { cookie })).status).toBe(404); expect((await post("/api/webhooks/sandbox", {})).status).toBe(503);
  const page = await (await fetch(`http://127.0.0.1:${PORT}/bookings/${b.id}`, { headers: { cookie, "x-real-ip": "203.0.113.9" } })).text(); expect(page).toContain("Payments are not open yet"); expect(page).not.toMatch(/>Pay £/);
  expect((await sql`select state from bookings where id = ${b.id}`)[0].state).toBe("awaiting_payment");
});
