// Explicit state machines for offers and bookings. Pure, so they can be tested exhaustively.
export type Side = "brand" | "creator";
export type OfferAction = "accept" | "decline" | "counter" | "withdraw";
export interface OfferView { status: string; madeBy: Side; expiresAt: Date; termsHash: string }

export function offerAction(o: OfferView, by: Side, action: OfferAction, seenHash: string, now = new Date()): { ok: true } | { ok: false; code: string; message: string } {
  const no = (code: string, message: string) => ({ ok: false as const, code, message });
  if (o.status !== "open") return no("offer_closed", "This offer is no longer open. Refresh to see the latest version.");
  if (o.expiresAt <= now) return no("offer_expired", "This offer has expired. Send a new one to continue.");
  if (o.termsHash !== seenHash) return no("offer_changed", "The terms changed since you opened this page. Please review them again.");
  if (action === "withdraw") return o.madeBy === by ? { ok: true } : no("not_yours", "Only the side that sent an offer can withdraw it.");
  if (o.madeBy === by) return no("own_offer", "Waiting for the other side to respond to your offer.");
  return { ok: true };
}

export type BookingState = "awaiting_contract" | "awaiting_payment" | "in_production" | "submitted" | "revision_requested" | "approved" | "published" | "completed" | "cancelled" | "disputed" | "refunded";
export type BookingAction = "contract_signed" | "payment_received" | "submit" | "request_revision" | "approve" | "publish" | "complete" | "cancel" | "dispute" | "resume" | "refund";
type Actor = Side | "system" | "staff";

const T: Record<BookingAction, { from: BookingState[]; to: BookingState; by: Actor[] }> = {
  contract_signed: { from: ["awaiting_contract"], to: "awaiting_payment", by: ["system"] },
  payment_received: { from: ["awaiting_payment"], to: "in_production", by: ["system"] },
  submit: { from: ["in_production", "revision_requested"], to: "submitted", by: ["creator"] },
  request_revision: { from: ["submitted"], to: "revision_requested", by: ["brand"] },
  approve: { from: ["submitted"], to: "approved", by: ["brand"] },
  publish: { from: ["approved"], to: "published", by: ["creator"] },
  complete: { from: ["published"], to: "completed", by: ["brand", "system"] },
  cancel: { from: ["awaiting_contract", "awaiting_payment"], to: "cancelled", by: ["brand", "creator"] },
  dispute: { from: ["in_production", "submitted", "revision_requested", "approved", "published"], to: "disputed", by: ["brand", "creator"] },
  resume: { from: ["disputed"], to: "in_production", by: ["staff"] }, // real target = state before the dispute
  refund: { from: ["disputed"], to: "refunded", by: ["staff"] },
};
export function nextBookingState(state: BookingState, action: BookingAction, by: Actor): BookingState {
  const t = T[action];
  if (!t.by.includes(by)) throw new Error(`${by} cannot ${action.replace("_", " ")}`);
  if (!t.from.includes(state)) throw new Error(`Cannot ${action.replace("_", " ")} while a booking is ${state.replace("_", " ")}`);
  return t.to;
}
export const bookingActions = (state: BookingState, by: Side) =>
  (Object.keys(T) as BookingAction[]).filter((a) => T[a].by.includes(by) && T[a].from.includes(state));

export const STATE_LABEL: Record<BookingState, string> = {
  awaiting_contract: "Agreement to sign", awaiting_payment: "Payment due", in_production: "In production", submitted: "Ready for review",
  revision_requested: "Changes requested", approved: "Approved, ready to publish", published: "Published", completed: "Completed",
  cancelled: "Cancelled", disputed: "In dispute", refunded: "Refunded",
};
