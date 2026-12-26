import { z } from "zod";
import { api } from "@/lib/http";
import { asUser, sys } from "@/lib/db";
import { businessDetail } from "@/lib/business";
import { understandBusiness } from "@/lib/understand";
import { nicheMap } from "@/lib/config";
import { fetchPublicPage } from "@/lib/safefetch";
import { bad, notFound } from "@/lib/errors";
import { notifyAdmin } from "@/lib/notify";
import { nearestPlace } from "@/lib/places";
const prof = z.object({ industry: z.string().max(40).nullable(), niches: z.array(z.string().max(40)).max(6), themes: z.array(z.string().max(60)).max(8).default([]), audience: z.string().max(200).default(""), objectives: z.array(z.string().max(30)).max(5).default([]) });
export const POST = api({ auth: "brand", limit: [30, 3600], body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), ref: z.string().max(300), session: z.uuid() }),
  z.object({ action: z.literal("manual"), name: z.string().trim().min(2).max(120), address: z.string().max(200).nullish(), website: z.string().max(300).nullish(), description: z.string().max(2000).nullish(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }),
  z.object({ action: z.literal("profile"), id: z.uuid(), profile: prof }), z.object({ action: z.literal("verify"), id: z.uuid() }), z.object({ action: z.literal("remove"), id: z.uuid() }),
]) }, async ({ v, body: b }) => {
  const who = { userId: v.userId, orgId: v.org.id };
  if (b.action === "add" || b.action === "manual") {
    const near = b.action === "manual" ? await nearestPlace(b.lat, b.lon) : null;
    const d = b.action === "add" ? await businessDetail(b.ref, b.session) : { provider: "manual", ref: null, name: b.name, category: null, address: b.address ?? null, city: near?.name ?? null, countryCode: near?.countryCode ?? null, lat: b.lat, lon: b.lon, website: b.website ?? null, description: b.description ?? null, cacheUntil: null };
    const p = await understandBusiness(d, v.userId);
    return asUser(who, async (sql) => {
      const [same] = d.ref ? await sql`select id from businesses where provider = ${d.provider} and provider_ref = ${d.ref}` : [];
      if (same) return { id: same.id, profile: p };
      const [r] = await sql`insert into businesses (org_id, provider, provider_ref, name, category, address, website, description, country_code, city, geog, geog_expires_at, profile, profile_source, profile_confidence, profile_updated_at) values (${v.org.id}, ${d.provider}, ${d.ref}, ${d.name}, ${d.category}, ${d.address}, ${d.website}, ${d.description}, ${d.countryCode}, ${d.city}, st_setsrid(st_makepoint(${d.lon}, ${d.lat}), 4326)::geography, ${d.cacheUntil}, ${sql.json(p as never)}, ${p.source}, ${p.confidence}, now()) returning id`;
      return { id: r.id, profile: p };
    });
  }
  const [biz] = await asUser(who, (sql) => sql`select * from businesses where id = ${b.id}`);
  if (!biz) throw notFound("That business");
  if (b.action === "remove") return asUser(who, async (sql) => { await sql`delete from businesses where id = ${b.id}`; });
  if (b.action === "profile") { const all = await nicheMap(); const p = { ...b.profile, niches: b.profile.niches.filter((n) => all.has(n)), confidence: 1, source: "brand", needsReview: false }; return asUser(who, async (sql) => { await sql`update businesses set profile = ${sql.json(p)}, profile_source = 'brand', profile_confidence = 1, profile_updated_at = now() where id = ${b.id}`; }); }
  // Ownership: a code on the business website, checked by us, then confirmed by staff.
  if (!biz.website) throw bad("Add your website first. If you do not have one, contact us and we will verify you another way.");
  const text = await fetchPublicPage(biz.website);
  if (!text.includes(`contentfellow-${biz.ownership_token}`)) throw bad(`We could not find the code contentfellow-${biz.ownership_token} on your home page.`, "code_missing");
  await sys`update businesses set ownership = 'pending' where id = ${b.id} and org_id = ${v.org.id}`;
  await sys`update orgs set verification = 'pending' where id = ${v.org.id} and verification <> 'verified'`;
  await notifyAdmin({ category: "verification_requested", priority: "high", title: `Verify business: ${biz.name}`, body: "The website code was found.", link: "/admin/verification", dedupe: `verify:${b.id}` });
});
