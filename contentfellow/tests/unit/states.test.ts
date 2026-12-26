import { expect, test } from "vitest";
import { bookingActions, nextBookingState, offerAction, STATE_LABEL, type BookingAction, type BookingState } from "@/lib/machines";
const now = new Date("2026-12-01T12:00:00Z"), o = { status: "open", madeBy: "brand" as const, expiresAt: new Date("2026-12-05"), termsHash: "h1" }, code = (r: ReturnType<typeof offerAction>) => (r.ok ? "ok" : r.code);
test("[AT-27] only the other side can accept, and only the terms they saw", () => {
  expect(code(offerAction(o, "creator", "accept", "h1", now))).toBe("ok"); expect(code(offerAction(o, "brand", "accept", "h1", now))).toBe("own_offer");
  expect(code(offerAction(o, "creator", "accept", "old", now))).toBe("offer_changed"); expect(code(offerAction({ ...o, expiresAt: now }, "creator", "accept", "h1", now))).toBe("offer_expired");
  expect(code(offerAction({ ...o, status: "superseded" }, "creator", "accept", "h1", now))).toBe("offer_closed"); expect(code(offerAction(o, "brand", "withdraw", "h1", now))).toBe("ok"); expect(code(offerAction(o, "creator", "withdraw", "h1", now))).toBe("not_yours");
});
test("[AT-28] the normal path through a booking", () => {
  let s: BookingState = "awaiting_contract";
  for (const [a, by, to] of [["contract_signed", "system", "awaiting_payment"], ["payment_received", "system", "in_production"], ["submit", "creator", "submitted"], ["request_revision", "brand", "revision_requested"], ["submit", "creator", "submitted"], ["approve", "brand", "approved"], ["publish", "creator", "published"], ["complete", "brand", "completed"]] as const) { s = nextBookingState(s, a, by); expect(s).toBe(to); }
});
test("finished bookings cannot be changed, and nobody can mark a payment as received by hand", () => {
  for (const s of ["completed", "cancelled", "refunded"] as BookingState[]) for (const by of ["brand", "creator"] as const) expect(bookingActions(s, by)).toEqual([]);
  for (const s of Object.keys(STATE_LABEL) as BookingState[]) for (const by of ["brand", "creator"] as const) for (const a of ["payment_received", "refund", "resume", "contract_signed"] as BookingAction[]) expect(() => nextBookingState(s, a, by)).toThrow();
});
