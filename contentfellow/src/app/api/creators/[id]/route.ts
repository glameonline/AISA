import { api } from "@/lib/http";
import { notFound } from "@/lib/errors";
import { getCreator } from "@/lib/search";
export const GET = api({ auth: "guest", limit: [120, 60] }, async ({ params, v }) => ({ creator: (await getCreator(params.id, v ? { userId: v.userId, orgId: v.org?.id } : null)) ?? (() => { throw notFound("That creator"); })() }));
