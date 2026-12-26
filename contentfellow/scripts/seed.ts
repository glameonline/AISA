// npm run db:seed          configuration and content pages (safe to re-run; keeps admin edits)
// npm run db:seed -- --demo  adds fictional creators, brands, campaigns and demo logins (refused in live mode)
import { CREATOR_TYPES, DEFAULT_SETTINGS, FLAGS, INDUSTRIES, NICHES, PLANS, TIERS } from "../data/taxonomy";
import { PAGES } from "../data/pages";
import { LOCAL, WORLD, type DemoCreator } from "../data/demo-creators";
import { DEMO_BUSINESSES } from "../data/demo-businesses";
import { closeDb, sys, type Tx } from "../src/lib/db";
import { env, isDemo } from "../src/lib/env";
import { createSession, hashPassword, registerOrg, viewerFromToken, type Viewer } from "../src/lib/auth";
import { encrypt, publicId } from "../src/lib/crypto";
import { FORMATS } from "../src/lib/units";
import { openDeal, respond } from "../src/lib/deals";
import { act, applyProviderEvent, leaveReview, signContract, startCheckout } from "../src/lib/bookings";
import { applyToCampaign } from "../src/lib/campaigns";

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo-Marketplace-2026";
export const DEMO_TOTP = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"; // public on purpose; staff demo logins only

export async function seedBase() {
  await sys.begin(async (sql) => {
    for (const [i, n] of NICHES.entries()) await sql`insert into categories (kind, slug, label, parent, keywords, related, sort) values ('niche', ${n.slug}, ${n.label}, ${n.parent ?? null}, ${n.keywords}, ${n.related ?? []}, ${i}) on conflict do nothing`;
    for (const [i, n] of INDUSTRIES.entries()) await sql`insert into categories (kind, slug, label, keywords, related, sort) values ('industry', ${n.slug}, ${n.label}, ${n.keywords}, ${n.niches}, ${i}) on conflict do nothing`;
    for (const [i, [slug, label]] of CREATOR_TYPES.entries()) await sql`insert into categories (kind, slug, label, sort) values ('creator_type', ${slug}, ${label}, ${i}) on conflict do nothing`;
    for (const [i, [slug, label, lo, hi]] of TIERS.entries()) await sql`insert into categories (kind, slug, label, min_followers, max_followers, sort) values ('tier', ${slug}, ${label}, ${lo}, ${hi}, ${i}) on conflict do nothing`;
    for (const [i, [id, aud, name, minor, bps, desc]] of PLANS.entries()) await sql`insert into plans (id, audience, name, monthly_minor, booking_fee_bps, description, sort) values (${id}, ${aud}, ${name}, ${minor}, ${bps}, ${desc}, ${i}) on conflict do nothing`;
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) await sql`insert into settings (key, value) values (${k}, ${sql.json(v)}) on conflict do nothing`;
    for (const [k, on, d] of FLAGS) await sql`insert into feature_flags (key, enabled, description) values (${k}, ${on}, ${d}) on conflict do nothing`;
    for (const [c, r] of [["GBP", 1], ["USD", 1.27], ["EUR", 1.17]] as const) await sql`insert into fx_rates (currency, per_gbp, source) values (${c}, ${r}, ${c === "GBP" ? "base" : "Example rate. Update before launch"}) on conflict do nothing`;
    for (const p of PAGES) await sql`insert into content_pages (slug, section, title, description, answer, body_md, published) values (${p.slug}, ${p.section}, ${p.title}, ${p.description}, ${p.answer}, ${p.body}, ${p.published ?? true}) on conflict (slug) do update set title = excluded.title, description = excluded.description, answer = excluded.answer, body_md = excluded.body_md where ${process.argv.includes("--refresh-pages")}`;
    for (const [name, data] of [
      ["Restaurant visit", { mode: "onsite", objective: "visits", deliverables: "One short video of your visit, with a clear shot of the food and our location tagged.", formats: ["instagram_reel", "local_visit"], platforms: ["instagram"] }],
      ["Product review from home", { mode: "remote", objective: "sales", deliverables: "One honest review video showing the product in use.", formats: ["youtube_integration"], platforms: ["youtube"] }],
      ["Content for our own channels", { mode: "remote", objective: "content", deliverables: "Three short vertical videos we can post ourselves.", formats: ["ugc_video"], platforms: [] }],
    ] as const) await sql`insert into campaign_templates (name, data) select ${name}, ${sql.json(data as never)} where not exists (select 1 from campaign_templates where org_id is null and name = ${name})`;
  });
}

const place = async (name: string, cc: string) => (await sys`select id, st_y(geog::geometry) as lat, st_x(geog::geometry) as lon from places where name = ${name} and country_code = ${cc} order by population desc limit 1`)[0] ?? (() => { throw new Error(`No place ${name}, ${cc}. Run npm run geo:import first.`); })();
async function user(sql: Tx, email: string, name: string, staff: string | null = null) {
  const [u] = await sql`insert into users (public_id, email, name, password_hash, email_verified_at, adult_confirmed_at, terms_version, staff_role, mfa_secret_enc, mfa_enabled_at) values (${publicId("US")}, ${email}, ${name}, ${await hashPassword(DEMO_PASSWORD)}, now(), now(), 'draft-1', ${staff}, ${staff ? encrypt(DEMO_TOTP) : null}, ${staff ? new Date() : null}) returning id`;
  return u.id as string;
}
const DEFAULT_FORMAT: Partial<Record<string, string>> = { youtube: "youtube_integration", instagram: "instagram_reel", tiktok: "tiktok_video", podcast: "podcast_read", newsletter: "newsletter_slot" };

async function fillCreator(sql: Tx, id: string, c: DemoCreator, i: number) {
  const status = c.status ?? "approved";
  await sql`update creators set headline = ${c.bio}, bio = ${`${c.bio} This is a fictional profile made for the ContentFellow demo.`}, travel_radius_km = ${Math.round(c.travel * 1.609)}, starting_minor = ${c.price == null ? null : c.price * 100}, currency = ${c.cur}, languages = ${c.langs ?? ["en"]},
    audience = ${sql.json(c.aud ? { countries: c.aud, source: "self_reported", as_of: "2026-11-30" } : {})}, name_public = ${!c.hidden}, links_public = false, status = ${status}, availability = ${i % 9 === 4 ? "limited" : "available"}, instant_book = ${i % 4 === 1 && c.price != null}, verification = ${i % 3 === 0 && status === "approved" ? "verified" : "unverified"} where id = ${id}`;
  await sql`insert into creator_private (creator_id, min_acceptable_minor) values (${id}, ${c.price == null ? 0 : Math.round(c.price * 80)}) on conflict (creator_id) do update set min_acceptable_minor = excluded.min_acceptable_minor`;
  for (const [k, n] of c.niches.entries()) await sql`insert into creator_niches (creator_id, niche, is_primary, confidence, source) values (${id}, ${n}, ${k === 0}, 1, 'creator')`;
  const handle = "demo_" + c.name.normalize("NFKD").replace(/[^A-Za-z]/g, "").toLowerCase();
  for (const [p, f, v, e] of c.platforms) {
    const [ch] = await sql`insert into channels (creator_id, platform, handle, followers, avg_views, median_views, engagement_rate, metric_source, metrics_at) values (${id}, ${p}, ${handle}, ${f}, ${v}, ${v == null ? null : Math.round(v * 0.86)}, ${e}, 'self_reported', now() - interval '12 days') returning id`;
    await sql`insert into content_items (channel_id, title, views, published_at) select ${ch.id}, t, ${v == null ? null : v}, now() - n * interval '9 days' from unnest(${[`${c.bio.split(".")[0]}: what we found`, `Five honest thoughts on ${c.niches[0].replace("-", " ")}`]}::text[]) with ordinality x(t, n)`;
  }
  const formats = c.formats ?? [...new Set(c.platforms.map(([p]) => DEFAULT_FORMAT[p] ?? "custom"))];
  if (c.niches.some((n) => n.includes("food") || ["burgers", "pizza", "coffee", "desserts", "fine-dining"].includes(n)) && !formats.includes("local_visit")) formats.push("local_visit");
  for (const [k, f] of formats.entries()) await sql`insert into packages (creator_id, kind, platform, title, description, price_type, price_minor, currency, delivery_days, revisions, sort, extras) values (${id}, ${f}, ${FORMATS[f].platform ?? null}, ${FORMATS[f].label}, ${f === "local_visit" ? "I visit, film and publish one post about your business." : `One ${FORMATS[f].label.toLowerCase()}, planned with you and clearly labelled as an ad.`}, ${c.price == null ? "quote" : k === 0 ? "fixed" : "from"}, ${c.price == null ? null : Math.round(c.price * (1 + k * 0.3)) * 100}, ${c.cur}, ${10 + k * 4}, ${1 + (k % 2)}, ${k}, ${sql.json(c.price == null ? {} : { travel_minor: 2500, rush_minor: Math.round(c.price * 25), licence_minor: Math.round(c.price * 30) })})`;
}

export async function seedDemo() {
  if (!isDemo) throw new Error("Demo data can only be loaded when APP_MODE=demo.");
  if ((await sys`select 1 from orgs where is_demo limit 1`).length) { console.log("Demo data is already loaded."); return; }
  const ids: Record<string, string> = {};
  const all = [...LOCAL, ...WORLD];
  const places = await Promise.all(all.map((c) => place(c.place, c.cc)));
  await sys.begin(async (sql) => {
    const staff = await user(sql, "admin@demo.contentfellow.example", "Demo Admin", "owner"); void staff;
    await user(sql, "finance@demo.contentfellow.example", "Demo Finance", "finance");
    const brandUser = await user(sql, "brand@demo.contentfellow.example", "Demo Brand Owner"), creatorUser = await user(sql, "creator@demo.contentfellow.example", "Demo Creator"), pool = await user(sql, "roster@demo.contentfellow.example", "Demo Roster");
    ids.brandUser = brandUser; ids.creatorUser = creatorUser; ids.pool = pool;
    const burnley = await place("Burnley", "GB");
    ids.brandOrg = await registerOrg(sql, brandUser, { name: "Demo Brand Owner", kind: "brand", orgName: "Burger Barn Burnley", countryCode: "GB", placeId: burnley.id });
    for (const [i, c] of all.entries()) {
      const mine = c.name === "Smash Patrol";
      const org = await registerOrg(sql, mine ? creatorUser : pool, { name: c.name, kind: "creator", orgName: c.name, countryCode: c.cc, placeId: places[i].id, creatorType: c.type });
      const [cr] = await sql`select id from creators where org_id = ${org}`;
      ids[c.name] = cr.id; ids["org:" + c.name] = org;
      await fillCreator(sql, cr.id, c, i);
    }
    await sql`update orgs set payout_ref = 'sbx_acct_demo', payout_ready = true where id = ${ids["org:Smash Patrol"]}`;
    // Fictional brands and their live campaigns
    const camp: [string, string, string, string[], string, string[], string[], number, number, number, number, string, string][] = [
      ["demo-burger-barn", "Try our new double smash burger", "restaurants", ["burgers", "street-food"], "onsite", ["instagram", "tiktok"], ["instagram_reel", "local_visit"], 600, 80, 250, 3, "GBP", "One short video of your visit, with the burger being cut open and our address in the caption."],
      ["demo-karahi", "Family karahi night", "restaurants", ["pakistani-food"], "onsite", ["instagram", "youtube"], ["local_visit"], 800, 120, 300, 3, "GBP", "Bring your family, film the meal and share your honest view."],
      ["demo-smile", "Clear aligner journey", "dental-clinics", ["dental", "beauty"], "hybrid", ["tiktok", "instagram"], ["tiktok_video"], 2400, 300, 600, 4, "GBP", "Three updates across treatment. All health claims are checked by the clinic before posting."],
      ["demo-iron", "Six-week strength challenge", "gyms", ["fitness"], "onsite", ["instagram", "youtube"], ["instagram_reel"], 1500, 200, 400, 3, "GBP", "Weekly check-in stories and one closing Reel."],
      ["demo-tasting", "Autumn tasting menu", "restaurants", ["fine-dining"], "onsite", ["instagram", "newsletter"], ["instagram_reel", "newsletter_slot"], 3000, 400, 1000, 3, "GBP", "Dine with a guest and publish one considered review."],
      ["demo-ny-pizza", "Best slice in the city?", "restaurants", ["pizza", "food"], "onsite", ["youtube", "tiktok"], ["youtube_short"], 5000, 500, 2800, 2, "USD", "Rank our slice honestly against two others."],
      ["demo-la-boba", "Slow mornings series", "cafes", ["coffee"], "onsite", ["instagram"], ["instagram_reel"], 2000, 300, 800, 2, "USD", "Two Reels filmed in the café before 10 am."],
      ["demo-toronto", "Winter layers lookbook", "retail", ["fashion"], "hybrid", ["instagram"], ["instagram_post"], 2500, 250, 500, 5, "USD", "Style three outfits. We send the clothes."],
      ["demo-berlin", "48 hours in Friedrichshain", "hotels", ["travel"], "onsite", ["website", "instagram"], ["instagram_story"], 1500, 200, 500, 3, "EUR", "Two free nights plus payment for a guide and stories."],
      ["demo-sydney", "Salon stories", "beauty-salons", ["beauty"], "onsite", ["instagram"], ["ugc_video"], 1200, 150, 400, 3, "USD", "Film your appointment as raw clips we can edit."],
      ["demo-lagos", "Skincare from home", "retail", ["beauty"], "remote", ["instagram", "tiktok"], ["tiktok_video"], 1800, 150, 450, 4, "USD", "Use the products for two weeks, then share your routine."],
    ];
    for (const [ref, title, industry, niches, mode, platforms, formats, total, lo, hi, n, cur, deliverables] of camp) {
      const b = DEMO_BUSINESSES.find((x) => x.ref === ref)!, p = await place(b.city, b.cc);
      const org = ref === "demo-burger-barn" ? ids.brandOrg : await registerOrg(sql, pool, { name: b.name, kind: "brand", orgName: b.name, countryCode: b.cc, placeId: p.id });
      ids["org:" + ref] = org;
      const [biz] = await sql`insert into businesses (org_id, provider, provider_ref, name, category, address, city, country_code, description, geog, profile, profile_source, profile_confidence) values (${org}, 'sandbox', ${ref}, ${b.name}, ${b.category}, ${b.address}, ${b.city}, ${b.cc}, ${b.description ?? null}, st_setsrid(st_makepoint(${b.lon}, ${b.lat}), 4326)::geography, ${sql.json({ industry, niches })}, 'brand', 1) returning id`;
      const [c] = await sql`insert into campaigns (public_id, org_id, business_id, title, summary, industry, niches, mode, platforms, formats, deliverables, total_budget_minor, pay_min_minor, pay_max_minor, creators_wanted, currency, target_countries, deadline, place_id, country_code, geog, status, published_at, is_demo)
        values (${publicId("CA")}, ${org}, ${biz.id}, ${title}, ${b.description ?? ""}, ${industry}, ${niches}, ${mode}, ${platforms}, ${formats}, ${deliverables}, ${total * 100}, ${lo * 100}, ${hi * 100}, ${n}, ${cur}, ${[b.cc]}, current_date + ${35 + n * 7}::int, ${p.id}, ${b.cc}, st_setsrid(st_makepoint(${b.lon}, ${b.lat}), 4326)::geography, 'live', now(), true) returning id`;
      ids["camp:" + ref] = c.id;
    }
  });
  // Demo history is produced by the real booking code, so the figures are consistent.
  const as = async (userId: string, orgId: string): Promise<Viewer> => { const v = (await viewerFromToken(await createSession(userId, false, "seed", "seed", false)))!; return { ...v, org: v.orgs.find((o) => o.id === orgId)! }; };
  const brand = await as(ids.brandUser, ids.brandOrg), smash = await as(ids.creatorUser, ids["org:Smash Patrol"]), bun = await as(ids.pool, ids["org:Bun Voyage"]), sam = await as(ids.pool, ids["org:Street Eats Sam"]);
  const due = new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10);
  const terms = (price: number, deliverables: string) => ({ currency: "GBP" as const, priceMinor: price * 100, travelMinor: 0, licenceMinor: 0, exclusivityMinor: 0, deliverables, dueDate: due, usageRights: "Organic use on our own channels for 90 days", exclusivity: "", revisions: 1, message: "", expiresInDays: 14 });
  const offer = async (id: string) => (await sys`select terms_hash from offers where deal_id = ${id} order by version desc limit 1`)[0].terms_hash as string;
  const contract = async (id: string) => (await sys`select contract_hash from bookings where id = ${id}`)[0].contract_hash as string;
  const pay = async (id: string) => { await startCheckout(brand, id); const [p] = await sys`select * from payments where booking_id = ${id} and kind = 'charge' and status = 'pending'`; await applyProviderEvent("sandbox", { id: `seed_${id}`, type: "charge.succeeded", ref: p.provider_ref, amount: p.amount_minor, currency: p.currency }); };
  // 1. Completed, with the £1,000 example from the brief
  const d1 = await openDeal(brand, { creatorId: ids["Smash Patrol"], terms: terms(1000, "One dedicated YouTube burger review and one Reel, filmed at the restaurant.") });
  const b1 = (await respond(smash, d1, "accept", await offer(d1))).bookingId!;
  await signContract(brand, b1, await contract(b1)); await signContract(smash, b1, await contract(b1)); await pay(b1);
  await act(smash, b1, "submit", { url: "https://example.com/demo-draft", note: "First cut" }); await act(brand, b1, "approve", {});
  await act(smash, b1, "publish", { url: "https://example.com/demo-video", report: { views: 23800, clicks: 412 } }); await act(brand, b1, "complete", {});
  await leaveReview(brand, b1, 5, "Turned up on time, knew burgers inside out and the video was ready early."); await leaveReview(smash, b1, 5, "Clear brief and quick replies.");
  // 2. In production
  const d2 = await openDeal(brand, { creatorId: ids["Bun Voyage"], terms: terms(160, "One TikTok about the double smash burger.") });
  const b2 = (await respond(bun, d2, "accept", await offer(d2))).bookingId!;
  await signContract(bun, b2, await contract(b2)); await signContract(brand, b2, await contract(b2)); await pay(b2);
  // 3. Being negotiated
  const d3 = await openDeal(brand, { creatorId: ids["Street Eats Sam"], terms: terms(110, "One TikTok at our Saturday market stall.") });
  await respond(sam, d3, "counter", await offer(d3), terms(130, "One TikTok at the Saturday market stall, plus three stories."));
  await applyToCampaign({ userId: ids.creatorUser, orgId: ids["org:Smash Patrol"] }, ids["Smash Patrol"], ids["camp:demo-burger-barn"], "I would love to try the double. I can visit any weekday.", 25000);
  await sys`update sessions set revoked_at = now() where user_agent = 'seed'`;
  console.log(`Demo data loaded: ${all.length} creators, 11 campaigns.\nLogins (password ${DEMO_PASSWORD}):\n  brand@demo.contentfellow.example\n  creator@demo.contentfellow.example\n  admin@demo.contentfellow.example    code: npm run demo:code\n  finance@demo.contentfellow.example  code: npm run demo:code`);
}
if (process.argv[1]?.endsWith("seed.ts")) {
  await seedBase(); console.log("Configuration loaded.");
  if (process.argv.includes("--demo")) await seedDemo();
  await closeDb();
}
