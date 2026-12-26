import { z } from "zod";
import { api } from "@/lib/http";
import { businessProvider } from "@/lib/business";
const n = z.coerce.number().optional();
export const GET = api({ auth: "guest", limit: [60, 60], query: z.object({ q: z.string().trim().min(3).max(80), session: z.uuid(), lat: n, lon: n }) }, async ({ q }) => {
  const p = businessProvider();
  return { suggestions: await p.suggest(q.q, q.lat != null && q.lon != null ? { lat: q.lat, lon: q.lon } : null, q.session), attribution: p.attribution };
});
