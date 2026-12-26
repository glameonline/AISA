import { sys } from "./db";
import { AppError } from "./errors";
/** Every paid or metered call is recorded here, so cost is visible in Admin > Integrations. */
export async function recordUsage(provider: string, sku: string, u: { units?: number; costMicros?: number; error?: boolean } = {}) {
  await sys`insert into api_usage (provider, sku, calls, units, cost_micros_usd, errors) values (${provider}, ${sku}, 1, ${u.units ?? 0}, ${u.costMicros ?? 0}, ${u.error ? 1 : 0})
    on conflict (day, provider, sku) do update set calls = api_usage.calls + 1, units = api_usage.units + excluded.units, cost_micros_usd = api_usage.cost_micros_usd + excluded.cost_micros_usd, errors = api_usage.errors + excluded.errors`;
}
export async function monthSpendUsd(providers: string[]) {
  const [r] = await sys`select coalesce(sum(cost_micros_usd), 0)::bigint as m from api_usage where provider in ${sys(providers)} and day >= date_trunc('month', now())`;
  return r.m / 1e6;
}
export async function assertBudget(providers: string[], limitUsd: number) {
  const spent = await monthSpendUsd(providers);
  if (spent >= limitUsd * 0.8) {
    const { notifyAdmin } = await import("./notify");
    const level = spent >= limitUsd ? "used up" : "80% used";
    await notifyAdmin({ category: "budget_alert", priority: "high", title: `Monthly ${providers.join("/")} budget ${level}`, body: `$${spent.toFixed(2)} of $${limitUsd}`, link: "/admin/integrations", dedupe: `budget:${providers[0]}:${level}:${new Date().toISOString().slice(0, 7)}` });
  }
  if (spent >= limitUsd) throw new AppError(503, "budget_reached", "This service has reached its monthly limit.");
}
