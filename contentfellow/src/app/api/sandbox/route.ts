import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { env } from "@/lib/env";
import { notFound } from "@/lib/errors";
import { applyProviderEvent } from "@/lib/bookings";
import { paymentsOpen } from "@/lib/payments";
import { sandboxEvent } from "@/lib/sandbox";
/** Stands in for the payment provider's own pages. Only exists while PAYMENT_PROVIDER=sandbox. */
export const POST = api({ auth: "user", body: z.discriminatedUnion("action", [z.object({ action: z.enum(["pay", "fail"]), paymentId: z.uuid() }), z.object({ action: z.literal("payouts") })]) }, async ({ body: b, v }) => {
  if (env.PAYMENT_PROVIDER !== "sandbox" || !paymentsOpen) throw notFound();
  if (b.action === "payouts") {
    const [o] = await sys`select payout_ref from orgs where id = ${v.org!.id}`;
    if (!o?.payout_ref) throw notFound();
    await applyProviderEvent("sandbox", sandboxEvent({ type: "account.updated", ref: o.payout_ref, ready: true }));
    return { next: "/creator/earnings" };
  }
  const [p] = await sys`select * from payments where id = ${b.paymentId} and org_id = ${v.org!.id} and provider = 'sandbox' and kind = 'charge'`;
  if (!p) throw notFound("That payment");
  await applyProviderEvent("sandbox", sandboxEvent({ type: b.action === "pay" ? "charge.succeeded" : "charge.failed", ref: p.provider_ref, amount: p.amount_minor, currency: p.currency }));
  return { next: `/bookings/${p.booking_id}` };
});
