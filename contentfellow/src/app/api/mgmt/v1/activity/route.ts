import { mgmt } from "@/lib/mgmt";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
/** Recent records by public ID. Names, addresses and message text are left out on purpose: a person opens Admin for those. */
export const GET = mgmt("activity:read", async () => ({
  demo: isDemo,
  registrations: await sys`select public_id, kind, country_code, plan_id, verification, status, created_at from orgs where is_demo = ${isDemo} order by created_at desc limit 50`,
  campaigns: await sys`select public_id, status, mode, niches, country_code, deadline, created_at from campaigns where is_demo = ${isDemo} order by created_at desc limit 50`,
  enquiries: await sys`select public_id, kind, status, created_at from enquiries order by created_at desc limit 50`,
  alerts: await sys`select category, priority, created_at, count(*) over (partition by category)::int as in_category from notifications where audience = 'admin' and priority in ('high', 'critical') order by created_at desc limit 50`,
}));
