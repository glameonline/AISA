import { z } from "zod";
import { api } from "@/lib/http";
import { listConversations, startConversation } from "@/lib/chat";
export const GET = api({ auth: "user" }, async ({ v }) => ({ conversations: v.org ? await listConversations(v) : [] }));
export const POST = api({ auth: "user", verified: true, limit: [30, 3600], body: z.object({ creatorId: z.uuid(), campaignId: z.uuid().nullish() }) }, async ({ v, body }) => ({ id: (await startConversation(v, body.creatorId, body.campaignId ?? null)).id }));
