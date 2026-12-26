import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { enqueue } from "@/lib/jobs";
import { audit } from "@/lib/audit";
import { bad, forbidden } from "@/lib/errors";
export const POST = api({ auth: "user", verified: true, limit: [20, 3600], body: z.discriminatedUnion("action", [z.object({ action: z.literal("invite"), email: z.email(), role: z.enum(["manager", "member"]) }), z.object({ action: z.literal("accept"), token: z.string().max(100) }), z.object({ action: z.literal("remove"), userId: z.uuid() })]) }, async ({ body: b, v }) => {
  if (b.action === "accept") {
    return sys.begin(async (sql) => {
      const [i] = await sql`update org_invites set accepted_at = now() where token_hash = ${sha256(b.token)} and accepted_at is null and expires_at > now() and email = ${v.email} returning org_id, role`;
      if (!i) throw bad("This invitation has expired, was used, or was sent to a different email address.");
      await sql`insert into org_members (org_id, user_id, role) values (${i.org_id}, ${v.userId}, ${i.role}) on conflict do nothing`;
      await sql`update sessions set active_org_id = ${i.org_id} where id = ${v.sessionId}`;
      return { next: "/account" };
    });
  }
  if (v.org?.role !== "owner") throw forbidden("Only the account owner can change the team.");
  if (b.action === "remove") { if (b.userId === v.userId) throw bad("You cannot remove yourself."); await sys`delete from org_members where org_id = ${v.org.id} and user_id = ${b.userId}`; return audit("user", v.userId, "team.removed", v.org.id, { user: b.userId }); }
  const t = randomToken();
  await sys`insert into org_invites (org_id, email, role, token_hash, expires_at) values (${v.org.id}, ${b.email}, ${b.role}, ${sha256(t)}, now() + interval '7 days')`;
  await enqueue("email", { to: b.email, template: "team_invite", subject: `Join ${v.org.name} on ContentFellow`, body: `${v.name} invited you to help manage ${v.org.name}. The link works for 7 days.`, link: `/account?invite=${t}` });
});
