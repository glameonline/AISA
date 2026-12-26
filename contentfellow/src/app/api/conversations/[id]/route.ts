import { z } from "zod";
import { api } from "@/lib/http";
import { blockConversation, readConversation, sendMessage } from "@/lib/chat";
import { sys } from "@/lib/db";
import { notifyAdmin } from "@/lib/notify";
export const GET = api({ auth: "user" }, ({ v, params }) => readConversation(v, params.id));
export const POST = api({ auth: "user", verified: true, limit: [30, 60], body: z.discriminatedUnion("action", [z.object({ action: z.literal("send"), body: z.string().trim().min(1, "Write a message first.").max(4000), uploadId: z.uuid().nullish() }), z.object({ action: z.enum(["block", "unblock"]) }), z.object({ action: z.literal("report"), reason: z.string().trim().min(5, "Tell us what is wrong.").max(1000) })]) }, async ({ v, body: b, params: { id } }) => {
  if (b.action === "send") return sendMessage(v, id, b.body, b.uploadId ?? null);
  await readConversation(v, id); // proves access
  if (b.action !== "report") return blockConversation(v, id, b.action === "block");
  await sys`insert into reports (reporter_org_id, subject_kind, subject_id, reason) values (${v.org!.id}, 'conversation', ${id}, ${b.reason})`;
  await notifyAdmin({ category: "suspicious_activity", priority: "high", title: "A conversation was reported", body: b.reason.slice(0, 200), link: "/admin/moderation" });
});
