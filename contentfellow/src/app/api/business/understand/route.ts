import { z } from "zod";
import { api } from "@/lib/http";
import { understandBusiness } from "@/lib/understand";
export const POST = api({ auth: "guest", limit: [10, 60], body: z.object({ name: z.string().trim().min(2).max(120), description: z.string().max(2000).nullish(), website: z.string().max(300).nullish(), category: z.string().max(80).nullish() }) }, async ({ body, v, ip }) =>
  ({ profile: await understandBusiness({ ...body, website: v ? body.website : null }, v?.userId ?? ip) })); // only signed-in people can make us fetch a site
