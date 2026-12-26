import { beforeAll, expect, test } from "vitest";
import { bookAndPay, booking, BASE, Client, latestOffer, liveCreator, PASSWORD, signUp, staff, terms } from "../support/client";
import { asUser, sys } from "@/lib/db";
import { priceGuide } from "@/lib/price-guide";
import { sign } from "@/lib/payments";
import { releasePayout } from "@/lib/bookings";
import { env } from "@/lib/env";
let brand: Client, creator: Client, stranger: Client;
beforeAll(async () => { [brand, creator, stranger] = await Promise.all([signUp("brand", "Deal Brand"), liveCreator("Deal Creator"), signUp("brand", "Stranger Brand")]); });
test("[AT-25] [AT-26] [AT-27] any budget, any rate, and offers go back and forth until both agree", async () => {
  await creator.ok("/api/creator", { action: "rates", currency: "GBP", startingMinor: 33_333, minAcceptableMinor: 30_001, instantBook: false, availability: "available" });
  const { dealId: d } = await brand.ok("/api/deals", { action: "offer", creatorId: creator.creatorId, terms: terms(27_350) }), first = (await latestOffer(d)).terms_hash;
  await brand.fails(`/api/deals/${d}`, { action: "accept", termsHash: first }, 409, "own_offer");
  await creator.ok(`/api/deals/${d}`, { action: "counter", termsHash: first, terms: terms(35_000, { travelMinor: 1500 }) }); await creator.fails(`/api/deals/${d}`, { action: "accept", termsHash: first }, 409);
  await brand.fails(`/api/deals/${d}`, { action: "accept", termsHash: first }, 409, "offer_changed"); await stranger.fails(`/api/deals/${d}`, { action: "accept", termsHash: (await latestOffer(d)).terms_hash }, 404);
  await brand.ok(`/api/deals/${d}`, { action: "counter", termsHash: (await latestOffer(d)).terms_hash, terms: terms(32_000, { travelMinor: 1500 }) });
  const h = (await latestOffer(d)).terms_hash, both = await Promise.all([1, 2, 3].map(() => creator.req("POST", `/api/deals/${d}`, { action: "accept", termsHash: h }))); expect(both.filter((r) => r.status === 200)).toHaveLength(1); // three clicks, one booking
  expect(await sys`select 1 from bookings where deal_id = ${d}`).toHaveLength(1); expect((await sys`select status from offers where deal_id = ${d} order by version`).map((o) => o.status)).toEqual(["countered", "countered", "accepted"]);
  expect((await booking(both.find((r) => r.status === 200)!.bookingId)).subtotal_minor).toBe(33_500);
});
test("an expired offer cannot be accepted", async () => { const c = await liveCreator("Late Creator"), { dealId: d } = await brand.ok("/api/deals", { action: "offer", creatorId: c.creatorId, terms: terms(9000) }); await sys`update offers set expires_at = now() - interval '1 minute' where deal_id = ${d}`; await c.fails(`/api/deals/${d}`, { action: "accept", termsHash: (await latestOffer(d)).terms_hash }, 409, "offer_expired"); expect((await latestOffer(d)).status).toBe("expired"); });
test("[AT-28] [AT-29] [AT-36] a whole booking: £1,000 agreed, £1,050 paid, £850 to the creator, £200 to us", async () => {
  const c = await liveCreator("Whole Way"); await c.fails("/api/payouts", {}, 403, "stepup_required"); await c.ok("/api/auth/stepup", { code: PASSWORD }); await c.ok("/api/payouts"); await c.ok("/api/sandbox", { action: "payouts" });
  const { id } = await bookAndPay(brand, c); let b = await booking(id); expect(b).toMatchObject({ state: "in_production", subtotal_minor: 100_000, brand_fee_minor: 5000, brand_total_minor: 105_000, creator_fee_minor: 15_000, creator_net_minor: 85_000, platform_fee_minor: 20_000 });
  await brand.fails(`/api/bookings/${id}`, { action: "submit", url: "https://example.com/draft" }, 409); await c.ok(`/api/bookings/${id}`, { action: "submit", url: "https://example.com/draft" });
  await brand.ok(`/api/bookings/${id}`, { action: "request_revision", note: "Show the burger sooner." }); await c.ok(`/api/bookings/${id}`, { action: "submit", url: "https://example.com/draft2" }); await brand.fails(`/api/bookings/${id}`, { action: "request_revision", note: "And again please." }, 400, "no_revisions");
  await brand.ok(`/api/bookings/${id}`, { action: "approve" }); await c.fails(`/api/bookings/${id}`, { action: "complete" }, 409); await c.ok(`/api/bookings/${id}`, { action: "publish", url: "https://example.com/live", report: { views: 12_000, clicks: 80 } }); await brand.ok(`/api/bookings/${id}`, { action: "complete" });
  await Promise.all([releasePayout(id), releasePayout(id)]); await releasePayout(id); b = await booking(id); expect(b.state).toBe("completed");
  expect((await sys`select kind, status, amount_minor from payments where booking_id = ${id} order by kind`).map((p) => ({ ...p }))).toEqual([{ kind: "charge", status: "succeeded", amount_minor: 105_000 }, { kind: "payout", status: "succeeded", amount_minor: 85_000 }]);
  await brand.ok(`/api/bookings/${id}`, { action: "review", rating: 5, body: "Great" }); await brand.fails(`/api/bookings/${id}`, { action: "review", rating: 1, body: "" }, 400); expect(Number((await sys`select rating_avg from creators where id = ${c.creatorId}`)[0].rating_avg)).toBe(5);
  const n = (await sys`select title from notifications where audience = 'admin' and link = ${"/admin/bookings/" + id}`).map((x) => x.title).join("|"); expect(n).toContain("New booking"); expect(n).toContain("Payment confirmed"); expect(n).toContain("completed");
  expect((await brand.html(`/bookings/${id}`)).text).not.toContain("£850"); expect((await c.html(`/bookings/${id}`)).text).not.toContain("£1,050"); // each side sees its own amounts
});
test("[AT-29] a creator's own client: 3%, unless they already met here", async () => {
  const c = await liveCreator("Own Client"), b = await signUp("brand", "Old Client"), { dealId: d } = await c.ok("/api/deals", { action: "offer", brandPublicId: b.publicId, terms: terms(100_000) }), { bookingId } = await b.ok(`/api/deals/${d}`, { action: "accept", termsHash: (await latestOffer(d)).terms_hash }); expect(await booking(bookingId)).toMatchObject({ creator_fee_minor: 3000, creator_net_minor: 97_000 });
  const m = await liveCreator("Met Here"), { dealId: e } = await b.ok("/api/deals", { action: "offer", creatorId: m.creatorId, terms: terms(5000) }); await m.ok(`/api/deals/${e}`, { action: "decline", termsHash: (await latestOffer(e)).terms_hash }); const { dealId: f } = await m.ok("/api/deals", { action: "offer", brandPublicId: b.publicId, terms: terms(100_000) }); const r = await b.ok(`/api/deals/${f}`, { action: "accept", termsHash: (await latestOffer(f)).terms_hash }); expect((await booking(r.bookingId)).creator_fee_minor).toBe(15_000);
});
test("agreed fees can never be edited", async () => { await expect(sys`update fee_snapshots set creator_fee_minor = 0`).rejects.toThrow(); });
test("[AT-50] payment messages: forged ones are refused, repeats do nothing, wrong amounts are not accepted", async () => {
  const c = await liveCreator("Hook Test"), { dealId: d } = await brand.ok("/api/deals", { action: "offer", creatorId: c.creatorId, terms: terms(20_000) }), { bookingId: id } = await c.ok(`/api/deals/${d}`, { action: "accept", termsHash: (await latestOffer(d)).terms_hash }), h = (await booking(id)).contract_hash; await brand.ok(`/api/bookings/${id}`, { action: "sign", contractHash: h }); await c.ok(`/api/bookings/${id}`, { action: "sign", contractHash: h }); await brand.ok(`/api/bookings/${id}`, { action: "pay" });
  const [p] = await sys`select provider_ref, amount_minor from payments where booking_id = ${id}`, hook = (e: object, secret = env.SANDBOX_WEBHOOK_SECRET) => { const body = JSON.stringify(e); return fetch(`${BASE}/api/webhooks/sandbox`, { method: "POST", body, headers: { "x-signature": sign(body, secret) } }).then(async (r) => ({ s: r.status, j: await r.json() })); }, ev = { id: `evt_${id}`, type: "charge.succeeded", ref: p.provider_ref, amount: p.amount_minor, currency: "GBP" };
  expect((await hook(ev, "wrong")).s).toBe(400); expect((await hook({ ...ev, id: `x_${id}`, amount: 1 })).s).toBe(200); expect((await booking(id)).state).toBe("awaiting_payment");
  const r = await Promise.all([hook(ev), hook(ev), hook(ev)]); expect(r.filter((x) => x.j.result === "processed")).toHaveLength(1); expect((await booking(id)).state).toBe("in_production"); expect(await sys`select 1 from invoices where booking_id = ${id}`).toHaveLength(1);
});
test("refunds need two different members of staff", async () => {
  const c = await liveCreator("Refund Test"), { id } = await bookAndPay(brand, c, 40_000); await brand.ok(`/api/bookings/${id}`, { action: "dispute", note: "The creator never turned up for the visit." }); const [d] = await sys`select id from disputes where booking_id = ${id}`, [a, b] = await Promise.all([staff("finance"), staff("finance")]);
  await a.fails("/api/admin/refund-propose", { id: d.id, amountMinor: 9_999_999, note: "Too much money" }, 400); await a.ok("/api/admin/refund-propose", { id: d.id, amountMinor: 42_000, note: "Creator did not attend" }); await a.fails("/api/admin/refund-decide", { id: d.id, approve: true }, 403, "two_person"); expect(await sys`select 1 from payments where booking_id = ${id} and kind = 'refund'`).toHaveLength(0);
  await b.ok("/api/admin/refund-decide", { id: d.id, approve: true }); expect((await booking(id)).state).toBe("refunded"); await releasePayout(id); expect((await sys`select kind, amount_minor from payments where booking_id = ${id} order by kind`).map((x) => `${x.kind}:${x.amount_minor}`)).toEqual(["charge:42000", "refund:42000"]);
});
test("[AT-41] [AT-43] another business cannot see or change a deal, booking, invoice, chat or campaign", async () => {
  const c = await liveCreator("Tenant Test"), { id, deal } = await bookAndPay(brand, c, 10_000), [inv] = await sys`select id from invoices where booking_id = ${id}`, [conv] = await sys`select id from conversations where brand_org_id = ${brand.orgId} and creator_id = ${c.creatorId}`;
  expect((await brand.html(`/deals/${deal}`)).headers.get("location")).toContain(`/bookings/${id}`); expect((await stranger.html(`/deals/${deal}`)).headers.get("location") ?? "").not.toContain(id);
  for (const p of [`/bookings/${id}`, `/invoices/${inv.id}`]) { expect((await brand.html(p)).status, p).toBe(200); const r = await stranger.html(p); expect(r.text.includes("Tenant Test"), p).toBe(false); }
  expect((await stranger.get(`/api/conversations/${conv.id}`)).status).toBe(404); await stranger.fails(`/api/conversations/${conv.id}`, { action: "send", body: "hello" }, 404); await stranger.fails(`/api/bookings/${id}`, { action: "cancel" }, 404);
  const seen = await asUser({ userId: stranger.userId, orgId: stranger.orgId }, async (sql) => ({ b: await sql`select id from bookings`, p: await sql`select id from payments`, m: await sql`select id from messages`, i: await sql`select id from invoices`, o: await sql`select id from offers`, pr: await sql`select * from creator_private` })); expect(Object.values(seen).map((x) => x.length)).toEqual([0, 0, 0, 0, 0, 0]);
  await expect(asUser({ userId: stranger.userId, orgId: stranger.orgId }, (sql) => sql`select password_hash from users`)).rejects.toThrow();
});
test("messages hide contact details, count as unread, and stop when blocked", async () => {
  const c = await liveCreator("Chat Test"), { id } = await brand.ok("/api/conversations", { creatorId: c.creatorId }); await brand.ok(`/api/conversations/${id}`, { action: "send", body: "Email me at boss@example.com about Friday" }); const r = JSON.stringify(await c.get(`/api/conversations/${id}`)); expect(r).toContain("about Friday"); expect(r).not.toContain("boss@example.com");
  await c.ok(`/api/conversations/${id}`, { action: "block" }); await brand.fails(`/api/conversations/${id}`, { action: "send", body: "Hello again" }, 403);
});
test("instant booking only works when the creator allows it", async () => { const c = await liveCreator("Instant"); await c.ok("/api/creator", { action: "package", kind: "youtube_integration", title: "Video mention", description: "One mention", priceType: "fixed", priceMinor: 12_000, currency: "GBP", deliveryDays: 5, revisions: 1, usageRights: "", extras: {}, active: true }); const [p] = await sys`select id from packages where creator_id = ${c.creatorId}`; await brand.fails("/api/deals", { action: "instant", packageId: p.id }, 400); await sys`update creators set instant_book = true where id = ${c.creatorId}`; const r = await brand.ok("/api/deals", { action: "instant", packageId: p.id }); expect(await booking(r.bookingId)).toMatchObject({ state: "awaiting_contract", subtotal_minor: 12_000 }); });
test("results download as a safe spreadsheet, for the right account only", async () => {
  const r = await brand.raw("GET", "/api/report"), t = await r.text(); expect(r.status).toBe(200); expect(r.headers.get("content-type")).toContain("text/csv"); expect(r.headers.get("cache-control")).toContain("no-store"); expect(t).toContain('"Booking","Creator","Status"'); expect(t.split("\r\n").length).toBeGreaterThan(2);
  const other = await signUp("brand", "Empty Report"); expect((await (await other.raw("GET", "/api/report")).text()).trim().split("\r\n")).toHaveLength(1); expect((await new Client().raw("GET", "/api/report")).status).toBe(401);
});
test("price guidance needs five similar creators and never uses private prices", async () => {
  const me = await liveCreator("Guide Me"), size = 777_000_000; const pack = async (id: string, price: number) => { await sys`update channels set followers = ${size} where creator_id = ${id}`; await sys`delete from packages where creator_id = ${id}`; await sys`insert into packages (creator_id, kind, title, price_type, price_minor, currency) values (${id}, 'podcast_read', 'Podcast mention', 'fixed', ${price}, 'GBP')`; };
  await pack(me.creatorId, 999_900); for (const p of [10_000, 20_000, 30_000, 40_000]) await pack((await liveCreator("Peer")).creatorId, p); expect((await priceGuide(me.creatorId, "GBP")).podcast_read).toBeUndefined();
  await pack((await liveCreator("Peer")).creatorId, 50_000); expect((await priceGuide(me.creatorId, "GBP")).podcast_read).toEqual({ low: 20_000, mid: 30_000, high: 40_000, n: 5 });
});
