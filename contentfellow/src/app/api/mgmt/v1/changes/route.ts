import { z } from "zod";
import { mgmt, requestChange } from "@/lib/mgmt";
import { sys } from "@/lib/db";
export const GET = mgmt("changes:request", async ({ tokenId }) => ({ changes: await sys`select id, action, payload, status, created_at, decided_at from mgmt_changes where token_id = ${tokenId} order by created_at desc limit 50` }));
export const POST = mgmt("changes:request", async ({ req, tokenId }) => { const b = z.object({ action: z.string().max(40), payload: z.unknown() }).parse(await req.json()); return requestChange(tokenId, b.action, b.payload); });
