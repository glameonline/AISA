import { z } from "zod";
import { NextResponse } from "next/server";
import { api } from "@/lib/http";
import { mapLabels } from "@/lib/places";
const n = z.coerce.number();
export const GET = api({ auth: "guest", limit: [240, 60], query: z.object({ w: n.min(-180).max(180), s: n.min(-90).max(90), e: n.min(-180).max(180), n: n.min(-90).max(90), z: n.min(0).max(22) }) }, async ({ q }) =>
  NextResponse.json({ labels: await mapLabels(q.w, q.s, q.e, q.n, q.z) }, { headers: { "cache-control": "public, max-age=86400" } }));
