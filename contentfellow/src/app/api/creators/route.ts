import { api } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { searchCreators, searchSchema } from "@/lib/search";
import { rateLimit } from "@/lib/ratelimit";
export const GET = api({ auth: "guest", query: searchSchema, limit: [90, 60] }, async ({ q, v, ip }) => {
  if (!v) { // slows bulk copying of the directory without getting in the way of a real visitor
    if (q.offset + q.limit > 72) throw new AppError(401, "login_required", "Create a free account to see more results.");
    await rateLimit(`guest-search:${ip}`, 600, 86_400);
  }
  return searchCreators(q, v ? { userId: v.userId, orgId: v.org?.id } : null);
});
