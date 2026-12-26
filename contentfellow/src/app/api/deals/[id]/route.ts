import { z } from "zod";
import { api } from "@/lib/http";
import { respond, termsSchema } from "@/lib/deals";
export const POST = api({ auth: "user", verified: true, body: z.object({ action: z.enum(["accept", "decline", "counter", "withdraw"]), termsHash: z.string().length(64), terms: termsSchema.optional() }) }, ({ body: b, v, params }) => respond(v, params.id, b.action, b.termsHash, b.terms));
