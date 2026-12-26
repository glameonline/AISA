// Payment providers. Sandbox is the default; Stripe needs keys, and live keys also need PAYMENTS_LIVE=true.
import { randomToken, hmac, safeEqual } from "./crypto";
import { env } from "./env";
import { AppError, bad } from "./errors";
import { recordUsage } from "./usage";

export interface ProviderEvent { id: string; type: "charge.succeeded" | "charge.failed" | "account.updated" | "refund.updated" | "dispute.opened" | "ignored"; ref: string; amount?: number; currency?: string; ready?: boolean; status?: "succeeded" | "failed" | "pending"; paymentIntent?: string }
export interface PaymentProvider {
  id: string;
  checkout(i: { paymentId: string; bookingPublicId: string; amount: number; currency: string; title: string; back: string }): Promise<{ ref: string; url: string }>;
  refund(i: { chargeRef: string; amount: number; currency: string; key: string }): Promise<{ ref: string; status: "succeeded" | "pending" }>;
  payout(i: { account: string; amount: number; currency: string; key: string; booking: string }): Promise<{ ref: string; status: "succeeded" | "pending" }>;
  onboard(i: { orgId: string; country: string; email: string; existing: string | null }): Promise<{ ref: string; url: string }>;
  secret(): string;
  parse(body: string): ProviderEvent;
}

/** `t=...,v1=...` HMAC-SHA256 signature with a five-minute window, the scheme Stripe uses. */
export const sign = (body: string, secret: string, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${hmac(secret, `${t}.${body}`)}`;
export function verifySignature(body: string, header: string | null, secret: string, now = Math.floor(Date.now() / 1000)) {
  const parts = (header ?? "").split(",").map((p) => p.split("=", 2) as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!t || Math.abs(now - t) > 300) return false;
  const want = hmac(secret, `${t}.${body}`);
  return parts.some(([k, v]) => k === "v1" && safeEqual(v, want));
}

const sandbox: PaymentProvider = {
  id: "sandbox",
  async checkout(i) { const ref = `sbx_pay_${i.paymentId}`; return { ref, url: `/sandbox/pay/${i.paymentId}` }; },
  async refund(i) { return { ref: `sbx_re_${i.key}`, status: "succeeded" }; },
  async payout(i) { return { ref: `sbx_po_${i.key}`, status: "succeeded" }; },
  async onboard(i) { return { ref: i.existing ?? `sbx_acct_${randomToken(8)}`, url: `/sandbox/payouts` }; },
  secret: () => env.SANDBOX_WEBHOOK_SECRET,
  parse: (b) => JSON.parse(b) as ProviderEvent,
};

type Form = Record<string, string | number | boolean | undefined>;
async function stripeCall(path: string, form: Form, key?: string) {
  const body = new URLSearchParams(Object.entries(form).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: "POST", signal: AbortSignal.timeout(15_000), headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded", ...(key ? { "idempotency-key": key } : {}) }, body });
  const j = await r.json().catch(() => ({}));
  await recordUsage("stripe", path.split("/")[0], { error: !r.ok });
  if (!r.ok) { console.error("[stripe]", path, r.status, j?.error?.code ?? j?.error?.type); throw new AppError(502, "payment_provider", "The payment service could not complete that. No money has moved. Please try again."); }
  return j;
}
/** Stripe Connect with separate charges and transfers. Written to the public API; not exercised here because no key was available. */
const stripe: PaymentProvider = {
  id: "stripe",
  async checkout(i) {
    const s = await stripeCall("checkout/sessions", { mode: "payment", "line_items[0][quantity]": 1, "line_items[0][price_data][currency]": i.currency.toLowerCase(), "line_items[0][price_data][unit_amount]": i.amount, "line_items[0][price_data][product_data][name]": i.title,
      client_reference_id: i.paymentId, "payment_intent_data[transfer_group]": i.bookingPublicId, "payment_intent_data[metadata][booking]": i.bookingPublicId, success_url: env.APP_URL + i.back + "?paid=1", cancel_url: env.APP_URL + i.back }, `checkout-${i.paymentId}`);
    return { ref: s.id, url: s.url };
  },
  async refund(i) { const r = await stripeCall("refunds", { payment_intent: i.chargeRef, amount: i.amount }, i.key); return { ref: r.id, status: r.status === "succeeded" ? "succeeded" : "pending" }; },
  async payout(i) { const t = await stripeCall("transfers", { amount: i.amount, currency: i.currency.toLowerCase(), destination: i.account, transfer_group: i.booking }, i.key); return { ref: t.id, status: "succeeded" }; },
  async onboard(i) {
    const ref = i.existing ?? (await stripeCall("accounts", { country: i.country, email: i.email, "controller[fees][payer]": "application", "controller[losses][payments]": "application", "controller[stripe_dashboard][type]": "express", "capabilities[transfers][requested]": true, "metadata[org]": i.orgId }, `acct-${i.orgId}`)).id;
    const l = await stripeCall("account_links", { account: ref, type: "account_onboarding", refresh_url: `${env.APP_URL}/creator/earnings`, return_url: `${env.APP_URL}/creator/earnings` });
    return { ref, url: l.url };
  },
  secret: () => env.STRIPE_WEBHOOK_SECRET!,
  parse(b) {
    const e = JSON.parse(b), o = e.data?.object ?? {};
    const base = { id: e.id as string, ref: o.id as string };
    switch (e.type) {
      case "checkout.session.completed": case "checkout.session.async_payment_succeeded":
        return o.payment_status === "paid" ? { ...base, type: "charge.succeeded", amount: o.amount_total, currency: o.currency?.toUpperCase(), paymentIntent: o.payment_intent } : { ...base, type: "ignored" };
      case "checkout.session.async_payment_failed": case "checkout.session.expired": return { ...base, type: "charge.failed" };
      case "account.updated": return { ...base, type: "account.updated", ready: o.capabilities?.transfers === "active" && o.payouts_enabled === true };
      case "refund.updated": return { ...base, type: "refund.updated", status: o.status === "succeeded" ? "succeeded" : o.status === "failed" ? "failed" : "pending" };
      case "charge.dispute.created": return { ...base, type: "dispute.opened", ref: o.payment_intent };
      default: return { ...base, type: "ignored" };
    }
  },
};
export const paymentProvider = () => ({ sandbox, stripe })[env.PAYMENT_PROVIDER];
export const providerById = (id: string) => { if (id === "sandbox") needPayments(); const p = ({ sandbox, stripe } as Record<string, PaymentProvider>)[id]; if (!p || id !== env.PAYMENT_PROVIDER) throw bad("Unknown payment provider."); return p; };
/** Supported payout and charge currencies are a payment matter, separate from which countries can be searched. */
/** On a live site only real payments count. A test payment there would let a brand mark a booking as paid for free. */
export const paymentsOpenFor = (e: Pick<typeof env, "APP_MODE" | "PAYMENT_PROVIDER" | "PAYMENTS_LIVE">) => e.APP_MODE === "demo" || (e.PAYMENT_PROVIDER === "stripe" && e.PAYMENTS_LIVE);
export const paymentsOpen = paymentsOpenFor(env);
export const needPayments = () => { if (!paymentsOpen) throw new AppError(503, "payments_closed", "Payments are not open yet. Nothing has been charged, and work should not start until payment is made."); };
export const paymentsNote = () => !paymentsOpen ? "Payments are not open yet. You can agree a booking now and pay once they open. Work should not start before then." : env.PAYMENT_PROVIDER === "sandbox" ? "Test mode: no real money moves." : env.PAYMENTS_LIVE ? null : "Stripe test mode: no real money moves.";
