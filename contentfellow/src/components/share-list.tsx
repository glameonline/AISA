"use client";
import { useState } from "react";
import { ActionForm, call, Dialog, Field, useAction } from "./client";
export const NewList = () => <ActionForm to="/api/saved" submit="Create" ok="Created." make={(f) => ({ action: "list", name: f.get("name") })}><Field label="List name"><input className="field" name="name" required maxLength={60} /></Field></ActionForm>;
export function ShareList({ id, token }: { id: string; token: string | null }) {
  const [t, setT] = useState(token), [open, setOpen] = useState(false), a = useAction(), url = t && typeof location !== "undefined" ? `${location.origin}/list/${t}` : "";
  const set = (on: boolean) => void a.run(() => call("/api/saved", { action: "share", listId: id, on }), (r) => setT(r.token));
  return <><button className="btn-plain btn-sm" onClick={() => setOpen(true)}>Share</button>{open && <Dialog title="Share this list" onClose={() => setOpen(false)}>{t ? <><p className="mb-2">Anyone with this link can see the list. They only see public information.</p><input className="field" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Link" /><div className="mt-3 flex gap-2"><button className="btn-primary" onClick={() => navigator.clipboard?.writeText(url)}>Copy link</button><button className="btn-plain" onClick={() => set(false)}>Stop sharing</button></div></> : <button className="btn-primary" onClick={() => set(true)}>Create a link</button>}{a.ui}</Dialog>}</>;
}
