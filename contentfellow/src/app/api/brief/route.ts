import { z } from "zod";
import { api } from "@/lib/http";
import { understandBrief } from "@/lib/understand";
import { searchPlaces } from "@/lib/places";
export const POST = api({ auth: "guest", limit: [20, 60], body: z.object({ text: z.string().trim().min(3).max(600) }) }, async ({ body, v, ip }) => {
  const b = await understandBrief(body.text, v?.userId ?? ip);
  return { brief: b, place: b.placeText ? (await searchPlaces(b.placeText, null, 1))[0] ?? null : null };
});
