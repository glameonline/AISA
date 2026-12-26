import { mgmt } from "@/lib/mgmt";
import { sys } from "@/lib/db";
import { env } from "@/lib/env";
export const GET = mgmt("health:read", async () => ({
  jobs: await sys`select kind, status, count(*)::int as n from jobs group by 1, 2 order by 1, 2`, worker: (await sys`select value from settings where key = 'worker_heartbeat'`)[0]?.value ?? null,
  release: env.RELEASE, mode: env.APP_MODE,
  integrations: { businessSearch: env.BUSINESS_PROVIDER, map: env.MAP_RENDERER, ai: env.AI_PROVIDER, payments: env.PAYMENT_PROVIDER, livePayments: env.PAYMENTS_LIVE, sheets: env.SHEETS_PROVIDER, email: env.EMAIL_PROVIDER },
  usageThisMonth: await sys`select provider, sku, sum(calls)::int as calls, sum(errors)::int as errors, round(sum(cost_micros_usd) / 1e6, 4) as usd from api_usage where day >= date_trunc('month', now()) group by 1, 2 order by 1, 2`,
}));
