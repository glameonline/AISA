"use client";
import { useState } from "react";
import { ActionForm, Dialog, Field, toMinor } from "./client";
/** Any admin decision that needs a note. */
export function Decide({ to, body, children, title, need, className = "btn-plain btn-sm", danger }: { to: string; body: object; children: string; title: string; need?: boolean; className?: string; danger?: boolean }) {
  const [o, setO] = useState(false);
  return <><button className={className} onClick={() => setO(true)}>{children}</button>{o && <Dialog title={title} onClose={() => setO(false)}><ActionForm to={to} submit={children} danger={danger} onOk={() => location.reload()} make={(f) => ({ ...body, note: String(f.get("note") ?? "") })}><Field label={need ? "Reason" : "Note (optional)"} hint="The person will see this."><textarea className="field" name="note" rows={3} required={need} minLength={need ? 3 : 0} /></Field></ActionForm></Dialog>}</>;
}
export function RefundForm({ id, max, label, preset }: { id: string; max: number; label: string; preset?: number }) {
  return <ActionForm to="/api/admin/refund-propose" submit="Propose decision" ok="Proposed. Another person must approve it." make={(f) => ({ id, amountMinor: toMinor(f.get("a")), note: f.get("n") })}><Field label={`Refund to the brand (${label})`} hint={`Up to ${(max / 100).toFixed(2)}. Enter 0 to pay the creator in full.`}><input className="field" name="a" inputMode="decimal" required defaultValue={preset != null ? preset / 100 : ""} /></Field><Field label="Reason"><textarea className="field" name="n" rows={3} required minLength={5} /></Field></ActionForm>;
}
