"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export class ApiError extends Error { constructor(public code: string, message: string, public data: any) { super(message); } } // eslint-disable-line @typescript-eslint/no-explicit-any
export async function call<T = any>(path: string, body?: unknown, method?: string): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  let r: Response;
  const form = body instanceof FormData;
  try { r = await fetch(path, { method: method ?? (body === undefined ? "GET" : "POST"), headers: body && !form ? { "content-type": "application/json" } : undefined, body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body) }); }
  catch { throw new ApiError("offline", "We could not reach the server. Check your connection and try again.", null); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error?.code ?? "error", j.error?.message ?? "Something went wrong. Please try again.", j.error);
  return j as T;
}

/** Runs a request with pending and error state. Asks for a code or password when the server wants re-authentication. */
export function useAction() {
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null);
  const [step, setStep] = useState<{ method: string; retry: () => void } | null>(null);
  const router = useRouter();
  const run = useCallback(async (fn: () => Promise<unknown>, ok?: string | ((r: any) => void)) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    setPending(true); setError(null); setDone(null);
    try { const r = await fn(); if (typeof ok === "function") ok(r); else { if (ok) setDone(ok); router.refresh(); } return true; }
    catch (e) {
      const x = e as ApiError;
      if (x.code === "stepup_required") setStep({ method: x.data?.method ?? "password", retry: () => { setStep(null); void run(fn, ok); } });
      else if (x.code === "login_required") router.push(`/register?next=${encodeURIComponent(location.pathname + location.search)}`);
      else setError(x.message ?? "Something went wrong. Please try again.");
      return false;
    } finally { setPending(false); }
  }, [router]);
  const ui = <>{step && <StepUp method={step.method} onDone={step.retry} onClose={() => setStep(null)} />}<Status error={error} done={done} /></>;
  return { pending, error, done, run, ui, setError };
}
export function Status({ error, done }: { error?: string | null; done?: string | null }) {
  return <div aria-live="polite">{error ? <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-bad" role="alert">{error}</p> : done ? <p className="mt-3 rounded-xl bg-green-50 px-4 py-3 text-ok">{done}</p> : null}</div>;
}
function StepUp({ method, onDone, onClose }: { method: string; onDone: () => void; onClose: () => void }) {
  const [v, setV] = useState(""), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const code = method === "code";
  return <Dialog title="Confirm it is you" onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await call("/api/auth/stepup", { code: v }); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } }}>
    <Field label={code ? "Code from your authenticator app" : "Your password"}><input className="field" autoFocus value={v} onChange={(e) => setV(e.target.value)} type={code ? "text" : "password"} inputMode={code ? "numeric" : undefined} autoComplete={code ? "one-time-code" : "current-password"} required /></Field>
    <Status error={err} /><button className="btn-primary mt-4 w-full" disabled={busy}>Confirm</button></form></Dialog>;
}
const never = () => () => {};
/** Drawn at the end of the page, so a dialog's form is never inside the form that opened it. */
export function Dialog(p: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? createPortal(<Sheet {...p} />, document.body) : null;
}
function Sheet({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-labelledby={id} onSubmit={(e) => e.stopPropagation()} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
    className={`sheet mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl p-0 backdrop:bg-ink/45 sm:m-auto sm:rounded-2xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
    <div className="p-5"><div className="mb-4 flex items-start justify-between gap-4"><h2 id={id}>{title}</h2><button type="button" className="btn-quiet btn-sm -mt-1 -mr-2" onClick={onClose} aria-label="Close">✕</button></div>{children}</div></dialog>;
}
export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="label">{label}</span>{children}{hint && <span className="hint block">{hint}</span>}</label>;
}
/** Pounds and pence in, integer minor units out. */
export const toMinor = (s: FormDataEntryValue | string | null) => { const n = Number(String(s ?? "").replace(/[£$€,\s]/g, "")); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0; };
/** Declarative form: field values are gathered, shaped by `make`, and posted. */
export function ActionForm({ to, make, ok, submit, children, method, className = "space-y-4", danger, onOk }: { to: string; make: (f: FormData) => unknown; ok?: string; submit: string; children?: ReactNode; method?: string; className?: string; danger?: boolean; onOk?: (r: any) => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const a = useAction();
  return <form className={className} onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); void a.run(() => call(to, make(f), method), onOk ?? ok ?? "Saved."); }}>{children}{a.ui}<button className={danger ? "btn-danger" : "btn-primary"} disabled={a.pending}>{a.pending ? "Please wait…" : submit}</button></form>;
}
export function ActionButton({ to, body, children, className = "btn-plain btn-sm", confirm, ok = "Done.", go, method, download }: { to: string; body?: unknown; children: ReactNode; className?: string; confirm?: string; ok?: string; go?: boolean; method?: string; download?: string }) {
  const a = useAction(), router = useRouter(), [ask, setAsk] = useState(false);
  const fire = () => { setAsk(false); void a.run(() => call(to, body, method), download ? (r) => { const u = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: "application/json" })); const l = document.createElement("a"); l.href = u; l.download = download; l.click(); URL.revokeObjectURL(u); }
    : go ? (r) => { const u = r.url ?? r.next ?? (r.bookingId ? `/bookings/${r.bookingId}` : r.dealId ? `/deals/${r.dealId}` : r.id ? `/messages?c=${r.id}` : null); if (u?.startsWith("http")) location.assign(u); else if (u) { router.push(u); router.refresh(); } } : ok); };
  return <span className="inline-block"><button type="button" className={className} disabled={a.pending} onClick={() => (confirm ? setAsk(true) : fire())}>{a.pending ? "Please wait…" : children}</button>
    {ask && <Dialog title="Are you sure?" onClose={() => setAsk(false)}><p className="text-muted">{confirm}</p><div className="mt-5 flex gap-2"><button className="btn-primary" onClick={fire}>Yes, continue</button><button className="btn-plain" onClick={() => setAsk(false)}>Cancel</button></div></Dialog>}{a.ui}</span>;
}
export interface PlaceHit { id: number | null; name: string; label: string; country: string; countryCode: string; lat: number; lon: number }
/** Accessible autocomplete used for towns and businesses. */
export function Combo<T>({ label, hint, placeholder, load, text, detail, onPick, initial = "", name, footer, hideLabel, min = 2, required }: { label: string; hint?: string; placeholder?: string; load: (q: string) => Promise<T[]>; text: (t: T) => string; detail?: (t: T) => string; onPick: (t: T | null) => void; initial?: string; name?: string; footer?: ReactNode; hideLabel?: boolean; min?: number; required?: boolean }) {
  const [q, setQ] = useState(initial), [hits, setHits] = useState<T[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(0), [state, setState] = useState<"idle" | "busy" | "none" | "error">("idle"), [msg, setMsg] = useState("");
  const id = useId(), seq = useRef(0), picked = useRef(initial);
  useEffect(() => {
    if (q === picked.current || q.trim().length < min) { setHits([]); setOpen(false); setState("idle"); return; }
    const n = ++seq.current, t = setTimeout(async () => {
      setState("busy");
      try { const h = await load(q.trim()); if (n !== seq.current) return; setHits(h); setAt(0); setOpen(true); setState(h.length ? "idle" : "none"); }
      catch (e) { if (n === seq.current) { setHits([]); setOpen(true); setState("error"); setMsg((e as Error).message); } }
    }, 220);
    return () => clearTimeout(t);
  }, [q, min]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (t: T) => { picked.current = text(t); setQ(text(t)); setOpen(false); onPick(t); };
  return <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <label htmlFor={id} className={hideLabel ? "sr-only" : "label"}>{label}</label>
    <input id={id} name={name} className="field" role="combobox" aria-expanded={open} aria-controls={id + "l"} aria-autocomplete="list" aria-activedescendant={open && hits.length ? `${id}-${at}` : undefined} autoComplete="off" placeholder={placeholder} value={q} required={required}
      onChange={(e) => { setQ(e.target.value); if (picked.current) { picked.current = ""; onPick(null); } }} onFocus={() => hits.length && setOpen(true)}
      onKeyDown={(e) => { if (!open || !hits.length) return; if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % hits.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((at - 1 + hits.length) % hits.length); } else if (e.key === "Enter") { e.preventDefault(); pick(hits[at]); } else if (e.key === "Escape") setOpen(false); }} />
    {hint && <p className="hint">{hint}</p>}
    {open && <div className="card absolute inset-x-0 z-30 mt-1 overflow-hidden shadow-lg"><ul id={id + "l"} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto">
      {hits.map((h, i) => <li key={i} id={`${id}-${i}`} role="option" aria-selected={i === at} className={`cursor-pointer px-3 py-2.5 ${i === at ? "bg-soft" : ""}`} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(h); }}><span className="block font-medium">{text(h)}</span>{detail && <span className="block text-sm text-muted">{detail(h)}</span>}</li>)}
      </ul>{state === "none" && <p className="px-3 py-3 text-muted">Nothing found for “{q}”. Check the spelling or try a nearby town.</p>}{state === "error" && <p className="px-3 py-3 text-bad">{msg}</p>}{footer}</div>}
    <span className="sr-only" aria-live="polite">{open && hits.length ? `${hits.length} results` : ""}</span>
  </div>;
}
export function PlaceInput({ label = "Town, city or postcode", onPick, initial, hint, country, name, placeholder = "Start typing, e.g. Burnley", required, hideLabel }: { label?: string; onPick: (p: PlaceHit | null) => void; initial?: string; hint?: string; country?: string; name?: string; placeholder?: string; required?: boolean; hideLabel?: boolean }) {
  return <Combo<PlaceHit> label={label} hideLabel={hideLabel} hint={hint} name={name} placeholder={placeholder} required={required} initial={initial} onPick={onPick} text={(p) => p.label} load={async (q) => (await call<{ places: PlaceHit[] }>(`/api/places?q=${encodeURIComponent(q)}${country ? `&country=${country}` : ""}`)).places} />;
}
export function Upload({ onDone, isPublic, label, accept }: { onDone: (u: { id: string; filename: string } | null) => void; isPublic?: boolean; label: string; accept?: string }) {
  const [s, setS] = useState<{ busy?: boolean; name?: string; error?: string }>({});
  return <div><Field label={label}><input type="file" accept={accept ?? (isPublic ? "image/jpeg,image/png,image/webp" : "image/*,video/mp4,application/pdf")} className="field py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-soft file:px-3 file:py-1 file:font-medium" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return onDone(null); setS({ busy: true }); const d = new FormData(); d.set("file", f); if (isPublic) d.set("public", "1"); try { const r = await call<{ upload: { id: string; filename: string } }>("/api/uploads", d); setS({ name: r.upload.filename }); onDone(r.upload); } catch (x) { setS({ error: (x as Error).message }); onDone(null); } }} /></Field>
    <p className="hint" aria-live="polite">{s.busy ? "Uploading…" : s.name ? `Uploaded ${s.name}` : ""}</p><Status error={s.error} /></div>;
}
