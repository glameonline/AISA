import { z } from "zod";
import { api } from "@/lib/http";
import { instantBook, openDeal, termsSchema } from "@/lib/deals";
export const POST = api({ auth: "user", verified: true, limit: [30, 3600], body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("offer"), creatorId: z.uuid().optional(), campaignId: z.uuid().nullish(), brandPublicId: z.string().max(20).optional(), terms: termsSchema }), z.object({ action: z.literal("instant"), packageId: z.uuid(), dueDate: z.iso.date().nullish() }),
]) }, async ({ body: b, v }) => b.action === "instant" ? { bookingId: await instantBook(v, b.packageId, b.dueDate ?? null) } : { dealId: await openDeal(v, b) });
