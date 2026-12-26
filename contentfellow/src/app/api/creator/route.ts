import { z } from "zod";
import { api } from "@/lib/http";
import { asUser, sys } from "@/lib/db";
import { nicheMap } from "@/lib/config";
import { parseChannelUrl } from "@/lib/imports";
import { bad, notFound } from "@/lib/errors";
import { notifyAdmin, syncSheet } from "@/lib/notify";
import { enqueue } from "@/lib/jobs";
import { RESERVED_SLUGS } from "@/lib/auth";
import { CURRENCIES } from "@/lib/money";
import { FORMATS, PLATFORMS } from "@/lib/units";
import { completeness } from "@/lib/completeness";
const minor = z.number().int().nonnegative().max(1e9), n = z.number().int().nonnegative().max(1e11).nullish();
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), displayName: z.string().trim().min(2).max(80), headline: z.string().trim().max(140), bio: z.string().trim().max(2000), creatorType: z.string().max(30), placeId: z.number().int().nullable(), travelMiles: z.number().min(0).max(12_000), onsiteOk: z.boolean(), remoteOk: z.boolean(), languages: z.array(z.string().length(2)).min(1).max(8), niches: z.array(z.string().max(40)).max(6), avatarId: z.uuid().nullish() }),
  z.object({ action: z.literal("rates"), currency: z.enum(CURRENCIES), startingMinor: minor.nullable(), minAcceptableMinor: minor, instantBook: z.boolean(), availability: z.enum(["available", "limited", "unavailable"]) }),
  z.object({ action: z.literal("privacy"), namePublic: z.boolean(), linksPublic: z.boolean(), slug: z.string().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{1,48}$/, "Use 2 to 49 letters, numbers or hyphens.") }),
  z.object({ action: z.literal("audience"), countries: z.record(z.string().length(2), z.number().min(0).max(1)), ages: z.record(z.string().max(10), z.number().min(0).max(1)).default({}) }),
  z.object({ action: z.literal("channel"), id: z.uuid().nullish(), url: z.string().trim().max(300), platform: z.enum(PLATFORMS).optional(), followers: n, avgViews: n, engagementPct: z.number().min(0).max(100).nullish() }), z.object({ action: z.literal("remove-channel"), id: z.uuid() }),
  z.object({ action: z.literal("content"), channelId: z.uuid(), title: z.string().trim().min(3).max(200), url: z.url().optional(), views: n }),
  z.object({ action: z.literal("package"), id: z.uuid().nullish(), kind: z.enum(Object.keys(FORMATS) as [string, ...string[]]), title: z.string().trim().min(3).max(100), description: z.string().trim().max(1000), priceType: z.enum(["fixed", "from", "range", "quote"]), priceMinor: minor.nullable(), priceMaxMinor: minor.nullish(), currency: z.enum(CURRENCIES), deliveryDays: z.number().int().min(1).max(365), revisions: z.number().int().min(0).max(20), usageRights: z.string().trim().max(500), extras: z.object({ travel_minor: minor, revision_minor: minor, rush_minor: minor, licence_minor: minor, exclusivity_minor: minor }).partial() }), z.object({ action: z.literal("remove-package"), id: z.uuid() }),
  z.object({ action: z.literal("away"), starts: z.iso.date(), ends: z.iso.date() }), z.object({ action: z.literal("remove-away"), starts: z.iso.date() }), z.object({ action: z.literal("submit") }), z.object({ action: z.literal("verify") }),
]);
export const POST = api({ auth: "creator", limit: [120, 600], body }, async ({ v, body: b }) => {
  const id = v.org.creatorId, who = { userId: v.userId, orgId: v.org.id };
  if (b.action === "submit") {
    const c = await completeness(id);
    if (c.missing.length) throw bad(`Finish these first: ${c.missing.join(", ")}.`, "incomplete");
    if (!v.emailVerified) throw bad("Confirm your email address first.");
    const r = await sys`update creators set status = 'pending' where id = ${id} and status in ('draft','rejected')`;
    if (!r.count) throw bad("Your profile is already with us.");
    await notifyAdmin({ category: "profile_review", title: `Creator profile to review: ${v.org.name}`, link: "/admin/creators" });
    return syncSheet("Creator registrations", v.org.id);
  }
  if (b.action === "verify") { await sys`update creators set verification = 'pending' where id = ${id} and verification in ('unverified','rejected')`; return notifyAdmin({ category: "verification_requested", priority: "high", title: `Verify creator: ${v.org.name}`, link: "/admin/verification", dedupe: `verify:${id}` }); }
  if (b.action === "privacy") {
    if (RESERVED_SLUGS.has(b.slug)) throw bad("That address is not available. Try another.");
    const [t] = await sys`select 1 from creators where slug = ${b.slug} and id <> ${id}`;
    if (t) throw bad("That address is taken. Try another.");
    await sys`update creators set slug = ${b.slug}, name_public = ${b.namePublic}, links_public = ${b.linksPublic}, updated_at = now() where id = ${id} and org_id = ${v.org.id}`;
    return;
  }
  await asUser(who, async (sql) => {
    switch (b.action) {
      case "profile": {
        const all = await nicheMap();
        await sql`update creators set display_name = ${b.displayName}, headline = ${b.headline}, bio = ${b.bio}, creator_type = ${b.creatorType}, place_id = ${b.placeId}, country_code = coalesce((select country_code from places where id = ${b.placeId}), country_code), geog = (select geog from places where id = ${b.placeId}), travel_radius_km = ${Math.round(b.travelMiles * 1.609344)}, onsite_ok = ${b.onsiteOk}, remote_ok = ${b.remoteOk}, languages = ${b.languages}, avatar_upload_id = coalesce(${b.avatarId ?? null}, avatar_upload_id), updated_at = now() where id = ${id}`;
        if (b.niches.length) { await sql`delete from creator_niches where creator_id = ${id}`; for (const [i, s] of b.niches.filter((x) => all.has(x)).entries()) await sql`insert into creator_niches (creator_id, niche, is_primary, confidence, source) values (${id}, ${s}, ${i === 0}, 1, 'creator')`; }
        break;
      }
      case "rates": await sql`update creators set currency = ${b.currency}, starting_minor = ${b.startingMinor}, instant_book = ${b.instantBook}, availability = ${b.availability}, updated_at = now() where id = ${id}`; await sql`insert into creator_private (creator_id, min_acceptable_minor) values (${id}, ${b.minAcceptableMinor}) on conflict (creator_id) do update set min_acceptable_minor = excluded.min_acceptable_minor`; break;
      case "audience": { if (Object.values(b.countries).reduce((a, x) => a + x, 0) > 1.001) throw bad("Audience shares cannot add up to more than 100%."); await sql`update creators set audience = ${sql.json({ countries: b.countries, ages: b.ages, source: "self_reported", as_of: new Date().toISOString().slice(0, 10) })}, updated_at = now() where id = ${id}`; break; }
      case "channel": {
        const c = parseChannelUrl(b.url, b.platform);
        if (!c) throw bad("That link does not look like a channel page. Copy the link from your profile.");
        const src = b.followers == null ? "missing" : "self_reported", eng = b.engagementPct == null ? null : b.engagementPct / 100;
        try {
          if (b.id) { const r = await sql`update channels set handle = ${c.handle}, url = ${c.url}, followers = ${b.followers ?? null}, avg_views = ${b.avgViews ?? null}, engagement_rate = ${eng}, metric_source = ${src}, metrics_at = now() where id = ${b.id}`; if (!r.count) throw notFound("That channel"); }
          else await sql`insert into channels (creator_id, platform, handle, url, followers, avg_views, engagement_rate, metric_source) values (${id}, ${c.platform}, ${c.handle}, ${c.url}, ${b.followers ?? null}, ${b.avgViews ?? null}, ${eng}, ${src})`;
        } catch (e) { if ((e as { code?: string }).code === "23505") throw bad("That channel is already on ContentFellow. If it is yours, contact support to claim it.", "duplicate"); throw e; }
        break;
      }
      case "remove-channel": await sql`delete from channels where id = ${b.id} and creator_id = ${id}`; break;
      case "content": await sql`insert into content_items (channel_id, title, url, views, published_at) select id, ${b.title}, ${b.url ?? null}, ${b.views ?? null}, now() from channels where id = ${b.channelId} and creator_id = ${id}`; break;
      case "package": {
        if (b.priceType !== "quote" && !b.priceMinor) throw bad("Enter a price, or choose “price on request”.");
        if (b.priceType === "range" && (b.priceMaxMinor ?? 0) < (b.priceMinor ?? 0)) throw bad("The highest price must be above the lowest.");
        const r = { kind: b.kind, platform: FORMATS[b.kind].platform ?? null, title: b.title, description: b.description, price_type: b.priceType, price_minor: b.priceType === "quote" ? null : b.priceMinor, price_max_minor: b.priceType === "range" ? b.priceMaxMinor ?? null : null, currency: b.currency, delivery_days: b.deliveryDays, revisions: b.revisions, usage_rights: b.usageRights, extras: sql.json(b.extras) };
        if (b.id) await sql`update packages set ${sql(r as never)} where id = ${b.id} and creator_id = ${id}`; else await sql`insert into packages ${sql({ ...r, creator_id: id } as never)}`;
        break;
      }
      case "remove-package": await sql`delete from packages where id = ${b.id} and creator_id = ${id}`; break;
      case "away": if (b.ends < b.starts) throw bad("The end date must be after the start."); await sql`insert into unavailable_dates (creator_id, starts, ends) values (${id}, ${b.starts}, ${b.ends}) on conflict (creator_id, starts) do update set ends = excluded.ends`; break;
      case "remove-away": await sql`delete from unavailable_dates where creator_id = ${id} and starts = ${b.starts}`; break;
    }
  });
  if (["profile", "channel", "content"].includes(b.action)) await enqueue("classify_creator", { creatorId: id }, { dedupe: `classify:${id}:${Math.floor(Date.now() / 60_000)}` });
});
