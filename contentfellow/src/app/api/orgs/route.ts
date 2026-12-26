import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { isCreator, registerOrg, type Viewer } from "@/lib/auth";
import { notFound, bad } from "@/lib/errors";
/** One login can hold brand, creator and agency accounts. Adding or switching never creates a second user. */
export const POST = api({ auth: "user", limit: [30, 3600], body: z.discriminatedUnion("action", [
  z.object({ action: z.literal("switch"), orgId: z.uuid() }),
  z.object({ action: z.literal("add"), kind: z.enum(["brand", "agency", "creator", "network"]), orgName: z.string().trim().min(2).max(80), countryCode: z.string().length(2), placeId: z.number().int().nullish(), creatorType: z.string().max(30).optional() }),
]) }, async ({ body: b, v }) => {
  let id: string;
  if (b.action === "switch") { if (!v.orgs.some((o) => o.id === b.orgId)) throw notFound("That account"); id = b.orgId; }
  else { if (v.orgs.length >= 25) throw bad("You have reached the limit of 25 accounts."); id = await sys.begin((sql) => registerOrg(sql, v.userId, { name: v.name, kind: b.kind, orgName: b.orgName, countryCode: b.countryCode, placeId: b.placeId, creatorType: b.creatorType })); }
  await sys`update sessions set active_org_id = ${id} where id = ${v.sessionId}`;
  const kind = b.action === "add" ? b.kind : v.orgs.find((o) => o.id === id)!.kind;
  return { next: isCreator({ kind } as Viewer["org"]) ? "/creator" : "/brand" };
});
