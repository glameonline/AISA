"use client";
import { useState } from "react";
import { ActionButton, ActionForm, call, Dialog, Field, Upload, useAction } from "./client";
export function SignBox({ id, hash }: { id: string; hash: string }) {
  const [ok, setOk] = useState(false), a = useAction();
  return <div><label className="flex min-h-10 items-center gap-3"><input type="checkbox" className="size-5" checked={ok} onChange={(e) => setOk(e.target.checked)} />I have read these terms and agree to them</label><button className="btn-primary mt-3" disabled={!ok || a.pending} onClick={() => void a.run(() => call(`/api/bookings/${id}`, { action: "sign", contractHash: hash }))}>Sign agreement</button>{a.ui}</div>;
}
const url = "https://";
export function WorkForm({ id, kind }: { id: string; kind: "submit" | "publish" }) {
  const [up, setUp] = useState<string | null>(null), n = (f: FormData, k: string) => (f.get(k) ? Number(f.get(k)) : undefined);
  return <ActionForm to={`/api/bookings/${id}`} submit={kind === "submit" ? "Send for review" : "Mark as published"} ok="Sent." make={(f) => ({ action: kind, url: String(f.get("url") ?? "").trim() || undefined, note: String(f.get("note") ?? ""), uploadId: up, ...(kind === "publish" && n(f, "views") != null ? { report: { views: n(f, "views"), clicks: n(f, "clicks") } } : {}) })}>
    <Field label={kind === "submit" ? "Link to your draft" : "Link to the published post"} hint={kind === "submit" ? "A private or unlisted link is fine. Or upload a file below." : undefined}><input className="field" name="url" type="url" placeholder={url} required={kind === "publish"} /></Field>
    {kind === "submit" && <Upload label="Or upload a file (up to 25 MB)" onDone={(u) => setUp(u?.id ?? null)} />}
    {kind === "publish" && <div className="grid grid-cols-2 gap-3"><Field label="Views so far (optional)"><input className="field" name="views" type="number" min={0} /></Field><Field label="Clicks (optional)"><input className="field" name="clicks" type="number" min={0} /></Field></div>}
    <Field label="Note (optional)"><textarea className="field" name="note" rows={2} maxLength={2000} /></Field></ActionForm>;
}
export function ReviewButtons({ id, left }: { id: string; left: number }) {
  const [open, setOpen] = useState(false);
  return <div className="flex flex-wrap gap-2"><ActionButton to={`/api/bookings/${id}`} body={{ action: "approve" }} className="btn-primary" ok="Approved." confirm="The creator will publish this content next.">Approve content</ActionButton><button className="btn-plain" disabled={left <= 0} onClick={() => setOpen(true)}>Ask for changes ({left} left)</button>
    {open && <Dialog title="What should change?" onClose={() => setOpen(false)}><ActionForm to={`/api/bookings/${id}`} submit="Send feedback" ok="Sent." make={(f) => ({ action: "request_revision", note: f.get("note") })} ><Field label="Be specific, so one round is enough"><textarea className="field" name="note" rows={4} required maxLength={2000} /></Field></ActionForm></Dialog>}</div>;
}
export function DisputeButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn-danger btn-sm" onClick={() => setOpen(true)}>Report a problem</button>{open && <Dialog title="Report a problem" onClose={() => setOpen(false)}><p className="mb-4 text-muted">This pauses the booking and any payout. A person at ContentFellow will look at it. Try messaging the other side first.</p><ActionForm danger to={`/api/bookings/${id}`} submit="Pause and report" ok="Reported." make={(f) => ({ action: "dispute", note: f.get("note") })}><Field label="What happened?"><textarea className="field" name="note" rows={4} required minLength={10} maxLength={2000} /></Field></ActionForm></Dialog>}</>;
}
export function RateForm({ id, who }: { id: string; who: string }) {
  return <ActionForm to={`/api/bookings/${id}`} submit="Leave review" ok="Thank you." make={(f) => ({ action: "review", rating: Number(f.get("rating")), body: String(f.get("body") ?? "") })}><fieldset><legend className="label">How was working with {who}?</legend><div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="chip min-w-11 cursor-pointer justify-center has-checked:border-ink has-checked:bg-ink has-checked:text-white"><input type="radio" className="sr-only" name="rating" value={n} required aria-label={`${n} out of 5`} />{n}</label>)}</div></fieldset><Field label="Comment (optional)"><textarea className="field" name="body" rows={3} maxLength={1000} /></Field></ActionForm>;
}
