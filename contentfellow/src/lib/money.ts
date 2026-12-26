export type Currency = "GBP" | "USD" | "EUR";
export const CURRENCIES: Currency[] = ["GBP", "USD", "EUR"];
export const symbol: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };

/** £150, £1,200, £99.50. All amounts are integer minor units. */
export function money(minor: number, currency = "GBP") {
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(minor / 100);
}
export const bps = (amount: number, rate: number) => Math.round((amount * rate) / 10_000);

export interface FeeRates { brandFeeBps: number; creatorFeeBps: number }
export interface Fees extends FeeRates { subtotal: number; brandFee: number; creatorFee: number; brandTotal: number; creatorNet: number; platformFee: number }

/** The only place commission is calculated. */
export function calculateFees(subtotal: number, r: FeeRates): Fees {
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0) throw new Error("subtotal must be a positive whole number of minor units");
  for (const x of [r.brandFeeBps, r.creatorFeeBps]) if (!Number.isInteger(x) || x < 0 || x > 5000) throw new Error("fee rate out of range");
  const brandFee = bps(subtotal, r.brandFeeBps), creatorFee = bps(subtotal, r.creatorFeeBps);
  return { ...r, subtotal, brandFee, creatorFee, brandTotal: subtotal + brandFee, creatorNet: subtotal - creatorFee, platformFee: brandFee + creatorFee };
}
/** Largest creator spend whose total, fee included, still fits the budget. */
export function spendableWithin(budget: number, brandFeeBps: number) {
  let s = Math.floor((budget * 10_000) / (10_000 + brandFeeBps));
  while (s > 0 && s + bps(s, brandFeeBps) > budget) s--;
  return s;
}
