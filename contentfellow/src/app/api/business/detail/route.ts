import { z } from "zod";
import { api } from "@/lib/http";
import { businessDetail } from "@/lib/business";
import { understandBusiness } from "@/lib/understand";
/** Choosing a business only centres the search. It never proves or claims ownership. */
export const GET = api({ auth: "guest", limit: [20, 60], query: z.object({ ref: z.string().max(300), session: z.uuid() }) }, async ({ q, v, ip }) => {
  const b = await businessDetail(q.ref, q.session);
  return { business: b, profile: await understandBusiness(b, v?.userId ?? ip) };
});
