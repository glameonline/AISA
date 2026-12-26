import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { needPayments, paymentProvider } from "@/lib/payments";
import { audit } from "@/lib/audit";
import { forbidden } from "@/lib/errors";
import { notifyOrg } from "@/lib/notify";
export const POST = api({ auth: "creator", stepup: true, verified: true, limit: [10, 3600] }, async ({ v }) => {
  needPayments();
  if (v.org.role !== "owner") throw forbidden("Only the account owner can set up payouts.");
  const [o] = await sys`select payout_ref, country_code from orgs where id = ${v.org.id}`;
  const r = await paymentProvider().onboard({ orgId: v.org.id, country: o.country_code, email: v.email, existing: o.payout_ref });
  if (r.ref !== o.payout_ref) await sys`update orgs set payout_ref = ${r.ref}, payout_changed_at = now(), payout_ready = false where id = ${v.org.id}`;
  await audit("user", v.userId, "payout.setup", v.org.id);
  await notifyOrg(v.org.id, { category: "security", priority: "high", title: "Payout settings were opened or changed", body: "If this was not you, reset your password now.", link: "/account" });
  return { url: r.url };
});
