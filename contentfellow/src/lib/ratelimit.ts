import { sys } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
/** Fixed-window counter in Postgres, shared by every app instance. */
export async function rateLimit(bucket: string, max: number, windowSec: number) {
  const [r] = await sys`insert into rate_limits (bucket, window_start, hits)
    values (${bucket}, to_timestamp(floor(extract(epoch from now()) / ${windowSec}) * ${windowSec}), 1)
    on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1 returning hits`;
  if (r.hits > max * env.RATE_LIMIT_FACTOR) throw new AppError(429, "rate_limited", "Too many requests. Please wait a moment and try again.");
}
