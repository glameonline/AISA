import { z } from "zod";
import { mgmt } from "@/lib/mgmt";
import { sys } from "@/lib/db";
import { categories, clearConfigCache } from "@/lib/config";
import { notFound } from "@/lib/errors";
export const GET = mgmt("categories:write", async () => ({ categories: await categories() }));
export const PATCH = mgmt("categories:write", async ({ req }) => {
  const b = z.object({ kind: z.enum(["niche", "industry", "creator_type"]), slug: z.string().max(40), label: z.string().trim().min(2).max(60), keywords: z.array(z.string().trim().min(1).max(40)).max(60) }).parse(await req.json());
  const r = await sys`update categories set label = ${b.label}, keywords = ${b.keywords} where kind = ${b.kind} and slug = ${b.slug}`;
  if (!r.count) throw notFound("That category");
  clearConfigCache();
});
