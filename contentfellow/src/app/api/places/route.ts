import { z } from "zod";
import { api } from "@/lib/http";
import { nearestPlace, searchPlaces } from "@/lib/places";
const n = z.coerce.number();
export const GET = api({ auth: "guest", limit: [180, 60], query: z.object({ q: z.string().max(80).optional(), country: z.string().length(2).optional(), lat: n.min(-90).max(90).optional(), lon: n.min(-180).max(180).optional() }) }, async ({ q }) =>
  q.lat != null && q.lon != null ? { places: [await nearestPlace(q.lat, q.lon)].filter(Boolean) } : { places: await searchPlaces(q.q ?? "", q.country) });
