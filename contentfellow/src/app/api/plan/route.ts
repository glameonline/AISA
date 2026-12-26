import { z } from "zod";
import { api } from "@/lib/http";
import { searchCreators, searchSchema } from "@/lib/search";
import { planStrategies } from "@/lib/planner";
import { ratesFor } from "@/lib/fees";
import { fx, toGbp, fromGbp } from "@/lib/config";
import { isBrand } from "@/lib/auth";
import { bad } from "@/lib/errors";
export const POST = api({ auth: "guest", limit: [20, 60], body: z.object({ filters: z.record(z.string(), z.string()), exclude: z.array(z.string()).max(50).default([]) }) }, async ({ body, v }) => {
  const q = searchSchema.parse({ ...body.filters, limit: "48", offset: "0", sort: "match" });
  if (!q.budget) throw bad("Enter a budget to plan a campaign.");
  const [found, rates, fees] = await Promise.all([searchCreators(q, v ? { userId: v.userId, orgId: v.org?.id } : null), fx(), ratesFor(v && isBrand(v.org) ? v.org!.id : null, "marketplace")]);
  const pool = found.creators.filter((c) => c.priceMinor != null && !body.exclude.includes(c.id)).map((c) => ({ ...c, priceGbp: toGbp(c.priceMinor!, c.currency, rates) }));
  const conv = (n: number) => fromGbp(n, q.currency, rates);
  const plans = planStrategies(pool, toGbp(q.budget, q.currency, rates), fees.brandFeeBps).map((p) => ({ ...p, creatorSpend: conv(p.creatorSpend), bookingFee: conv(p.bookingFee), total: conv(p.total), left: conv(p.left), cpm: p.cpm == null ? null : conv(p.cpm), picks: p.picks.map((x) => ({ ...x, price: conv(x.priceGbp) })) }));
  return { plans, currency: q.currency, feeBps: fees.brandFeeBps, considered: pool.length };
});
