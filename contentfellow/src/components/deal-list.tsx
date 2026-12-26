import Link from "next/link";
import { STATE_LABEL, type BookingState } from "@/lib/machines";
import { money } from "@/lib/money";
import { Badge, dateText } from "./ui";
const DEAL: Record<string, string> = { negotiating: "Negotiating", agreed: "Agreed", declined: "Declined", expired: "Expired", withdrawn: "Withdrawn" };
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
/** What this side has to do next, in plain words. Null means they are waiting. */
export function nextStep(r: Row, side: "brand" | "creator"): string | null {
  if (!r.booking_id) return r.status === "negotiating" && r.offer_status === "open" ? (r.made_by === side ? null : "Reply to this offer") : null;
  const s = r.state as BookingState;
  if (s === "awaiting_contract") return (side === "brand" ? r.brand_signed : r.creator_signed) ? null : "Sign the agreement";
  if (side === "brand") return s === "awaiting_payment" ? "Pay to start work" : s === "submitted" ? "Review the content" : s === "published" ? "Confirm it is live" : null;
  return s === "in_production" ? "Send your content" : s === "revision_requested" ? "Send the changes" : s === "approved" ? "Publish and add the link" : null;
}
export function DealList({ rows, side }: { rows: readonly Row[]; side: "brand" | "creator" }) {
  return <ul className="divide-y divide-line rounded-2xl border border-line">{rows.map((r) => { const n = nextStep(r, side), done = ["completed", "cancelled", "refunded"].includes(r.state) || ["declined", "expired", "withdrawn"].includes(r.status);
    return <li key={r.id}><Link href={r.booking_id ? `/bookings/${r.booking_id}` : `/deals/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-soft"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{side === "brand" ? r.creator : r.brand ?? "Private brand"}</span><span className="text-sm text-muted">{r.booking_public ?? r.public_id}{r.due_date ? ` · due ${dateText(r.due_date)}` : !r.booking_id && r.status === "negotiating" ? ` · expires ${dateText(r.expires_at)}` : ""}</span></span><span className="font-semibold tabular-nums">{money(r.total, r.currency)}</span>{n ? <Badge tone="warn">{n}</Badge> : <Badge tone={r.state === "completed" ? "ok" : r.state === "disputed" ? "bad" : "plain"}>{r.state ? STATE_LABEL[r.state as BookingState] : done ? DEAL[r.status] : r.made_by === side ? "Waiting for a reply" : DEAL[r.status]}</Badge>}</Link></li>; })}</ul>;
}
