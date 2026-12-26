import { expect } from "vitest";
import { sys } from "@/lib/db";
import { encrypt, newTotpSecret, totpAt, totpStep } from "@/lib/crypto";
export const BASE = process.env.APP_URL!;
export const PASSWORD = "Correct-Horse-Battery-9";
let n = 0; export const uid = () => `${Date.now().toString(36)}${process.pid.toString(36)}${n++}`;
/* eslint-disable @typescript-eslint/no-explicit-any */
export class Client {
  cookie = ""; email = ""; orgId = ""; userId = ""; creatorId = ""; publicId = "";
  async raw(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const form = body instanceof FormData, r = await fetch(BASE + path, { method, redirect: "manual", headers: { ...(method === "GET" ? {} : { origin: BASE }), ...(this.cookie ? { cookie: this.cookie } : {}), ...(body && !form ? { "content-type": "application/json" } : {}), ...headers }, body: form ? body : body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
    const c = r.headers.getSetCookie().map((x) => x.split(";")[0]).filter((x) => !x.endsWith("=")); if (c.length) this.cookie = c.join("; ");
    return r;
  }
  async req(method: string, path: string, body?: unknown) { const r = await this.raw(method, path, body), t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = { text: t }; } return { status: r.status, ...j } as any; }
  get = (p: string) => this.req("GET", p);
  html = async (p: string) => { const r = await this.raw("GET", p); return { status: r.status, headers: r.headers, text: await r.text() }; };
  async ok(path: string, body: unknown = {}) { const r = await this.req("POST", path, body); expect(r.status, `${path} ${JSON.stringify(r)}`).toBe(200); return r; }
  async fails(path: string, body: unknown, status: number, code?: string) { const r = await this.req("POST", path, body); expect(r.status, `${path} ${JSON.stringify(r)}`).toBe(status); if (code) expect(r.error.code).toBe(code); return r; }
}
export async function place(name: string, cc: string) { const [p] = await sys`select id from places where name = ${name} and country_code = ${cc} order by population desc limit 1`; return p.id as number; }
export async function signUp(kind: "brand" | "creator" | "agency", orgName: string, verified = true) {
  const c = new Client(); c.email = `${uid()}@test.example`;
  await c.ok("/api/auth/register", { email: c.email, password: PASSWORD, name: "Test Person", kind, orgName, countryCode: "GB", placeId: await place("Burnley", "GB"), adult: true, terms: true });
  const [o] = await sys`select u.id as user_id, o.id, o.public_id, c.id as creator_id from users u join org_members m on m.user_id = u.id join orgs o on o.id = m.org_id left join creators c on c.org_id = o.id where u.email = ${c.email}`;
  Object.assign(c, { userId: o.user_id, orgId: o.id, creatorId: o.creator_id, publicId: o.public_id });
  if (verified) await sys`update users set email_verified_at = now() where id = ${c.userId}`;
  return c;
}
/** A creator with a finished, approved profile. */
export async function liveCreator(name = "Test Creator", price = 100_000) {
  const c = await signUp("creator", name);
  await c.ok("/api/creator", { action: "profile", displayName: name, headline: "Burger reviews", bio: "Honest burger reviews around Lancashire, every single week.", creatorType: "influencer", placeId: await place("Burnley", "GB"), travelMiles: 50, onsiteOk: true, remoteOk: true, languages: ["en"], niches: ["burgers"] });
  await c.ok("/api/creator", { action: "channel", url: `https://www.youtube.com/@${uid()}`, followers: 20_000, avgViews: 8000, engagementPct: 5 });
  await c.ok("/api/creator", { action: "rates", currency: "GBP", startingMinor: price, minAcceptableMinor: Math.round(price * 0.8), instantBook: false, availability: "available" });
  await sys`update creators set status = 'approved' where id = ${c.creatorId}`;
  return c;
}
/** Staff log in through the real two-step login. */
export async function staff(role: "owner" | "finance" | "support" | "moderator") {
  const c = await signUp("brand", `Staff ${role}`), secret = newTotpSecret();
  await sys`update users set staff_role = ${role}, mfa_secret_enc = ${encrypt(secret)}, mfa_enabled_at = now() where id = ${c.userId}`; await sys`delete from sessions where user_id = ${c.userId}`;
  c.cookie = ""; await c.ok("/api/auth/login", { email: c.email, password: PASSWORD, code: totpAt(secret, totpStep()) });
  return c;
}
export const terms = (priceMinor: number, x = {}) => ({ currency: "GBP", priceMinor, deliverables: "One burger video on YouTube", dueDate: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), revisions: 1, usageRights: "Share on your own channels", ...x });
export const latestOffer = async (deal: string) => (await sys`select * from offers where deal_id = ${deal} order by version desc limit 1`)[0];
export const booking = async (id: string) => (await sys`select b.*, f.subtotal_minor, f.brand_fee_minor, f.brand_total_minor, f.creator_fee_minor, f.creator_net_minor, f.platform_fee_minor, f.brand_fee_bps, f.creator_fee_bps from bookings b join fee_snapshots f on f.id = b.fee_id where b.id = ${id}`)[0];
/** Offer, accept, sign and pay through the public API. */
export async function bookAndPay(brand: Client, creator: Client, price = 100_000) {
  const o = await brand.ok("/api/deals", { action: "offer", creatorId: creator.creatorId, terms: terms(price) }), deal = o.dealId ?? o.id ?? (o.next as string)?.split("/").pop();
  const r = await creator.ok(`/api/deals/${deal}`, { action: "accept", termsHash: (await latestOffer(deal)).terms_hash }), id = r.bookingId as string, hash = (await booking(id)).contract_hash;
  await brand.ok(`/api/bookings/${id}`, { action: "sign", contractHash: hash }); await creator.ok(`/api/bookings/${id}`, { action: "sign", contractHash: hash });
  const pay = await brand.ok(`/api/bookings/${id}`, { action: "pay" }); await brand.ok("/api/sandbox", { action: "pay", paymentId: (pay.url as string).split("/").pop() });
  return { id, deal };
}
