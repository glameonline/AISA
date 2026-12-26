import { z } from "zod";
import { api } from "@/lib/http";
import { asUser, sys } from "@/lib/db";
import { bad, forbidden, notFound } from "@/lib/errors";
import { isBrand } from "@/lib/auth";
import { applyToCampaign, campaignSchema, inviteToCampaign, saveCampaign } from "@/lib/campaigns";
import { notifyOrg, syncSheet } from "@/lib/notify";
export const PUT = api({ auth: "brand", body: campaignSchema }, ({ body, v, params }) => saveCampaign({ userId: v.userId, orgId: v.org.id }, body, params.id));
const text = z.string().trim().max(1500).default("");
export const POST = api({ auth: "user", body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("apply"), message: text, proposedMinor: z.number().int().positive().max(1e9).nullish() }), z.object({ action: z.literal("invite"), creatorId: z.uuid(), message: text }),
  z.object({ action: z.literal("save"), on: z.boolean() }), z.object({ action: z.literal("status"), status: z.enum(["paused", "closed", "pending"]) }), z.object({ action: z.literal("applicant"), id: z.uuid(), status: z.enum(["shortlisted", "declined"]) }), z.object({ action: z.literal("answer"), accept: z.boolean() }),
]) }, async ({ body: b, v, params: { id } }) => {
  const who = { userId: v.userId, orgId: v.org?.id ?? "" }, creator = !isBrand(v.org) ? v.org?.creatorId : null;
  if (b.action === "apply" || b.action === "save" || b.action === "answer") {
    if (!creator) throw forbidden("Switch to a creator account to do this.");
    if (b.action === "apply") { if (!v.emailVerified) throw forbidden("Confirm your email address first."); return applyToCampaign(who, creator, id, b.message, b.proposedMinor ?? null); }
    if (b.action === "save") return asUser(who, async (sql) => { if (b.on) await sql`insert into saved_campaigns (creator_id, campaign_id) values (${creator}, ${id}) on conflict do nothing`; else await sql`delete from saved_campaigns where creator_id = ${creator} and campaign_id = ${id}`; });
    const [r] = await sys`update campaign_creators a set status = ${b.accept ? "shortlisted" : "declined"} from campaigns c where c.id = a.campaign_id and a.campaign_id = ${id} and a.creator_id = ${creator} and a.origin = 'invite' and a.status = 'pending' returning c.org_id, c.title`;
    if (!r) throw notFound("That invitation");
    return notifyOrg(r.org_id, { category: "application", title: `${v.org!.name} ${b.accept ? "is interested in" : "declined"} ${r.title}`, link: `/brand/campaigns/${id}` });
  }
  if (!isBrand(v.org)) throw forbidden("Switch to a brand account to do this.");
  if (b.action === "invite") return inviteToCampaign(who, id, b.creatorId, b.message);
  await asUser(who, async (sql) => { if (!(await sql`select 1 from campaigns where id = ${id}`).length) throw notFound("That campaign"); });
  if (b.action === "status") {
    // Resuming or submitting always goes back through review.
    const from = { paused: ["live"], closed: ["live", "paused", "pending", "draft"], pending: ["draft", "paused", "rejected"] }[b.status];
    const r = await sys`update campaigns set status = ${b.status} where id = ${id} and org_id = ${v.org!.id} and status in ${sys(from)}`;
    if (!r.count) throw bad("That change is not possible right now.");
    return syncSheet("Campaign status", id);
  }
  const [a] = await sys`update campaign_creators set status = ${b.status} where id = ${b.id} and campaign_id = ${id} and status in ('pending','shortlisted') returning creator_id`;
  if (!a) throw notFound("That application");
  const [c] = await sys`select cr.org_id, c.title from creators cr, campaigns c where cr.id = ${a.creator_id} and c.id = ${id}`;
  await notifyOrg(c.org_id, { category: "application", title: b.status === "shortlisted" ? `You are on the shortlist for ${c.title}` : `Not selected this time: ${c.title}`, link: "/creator/campaigns" });
});
