import { z } from "zod";
import { api } from "@/lib/http";
import { act, leaveReview, signContract, startCheckout } from "@/lib/bookings";
const note = z.string().trim().max(2000).optional(), link = z.url("Enter a full link, starting with https://").refine((u) => /^https?:/.test(u), "Enter a web link.").max(500).optional();
const count = z.number().int().nonnegative().max(1e11).optional();
export const POST = api({ auth: "user", verified: true, body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("sign"), contractHash: z.string().length(64) }), z.object({ action: z.literal("pay") }), z.object({ action: z.literal("review"), rating: z.number().int().min(1).max(5), body: z.string().trim().max(1000).default("") }),
  z.object({ action: z.enum(["submit", "request_revision", "approve", "publish", "complete", "cancel", "dispute"]), note, url: link, uploadId: z.uuid().nullish(), report: z.object({ views: count, clicks: count, reach: count, sales: count }).optional() }),
]) }, async ({ body: b, v, params: { id } }) => {
  if (b.action === "sign") return signContract(v, id, b.contractHash);
  if (b.action === "pay") return { url: await startCheckout(v, id) };
  if (b.action === "review") return leaveReview(v, id, b.rating, b.body);
  return act(v, id, b.action, { url: b.url, note: b.note, uploadId: b.uploadId, report: b.report ? (Object.fromEntries(Object.entries(b.report).filter(([, x]) => x != null)) as Record<string, number>) : null });
});
