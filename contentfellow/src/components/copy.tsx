"use client";
import { useState } from "react";
export function CopyBox({ text, label }: { text: string; label: string }) { const [ok, setOk] = useState(false); return <label className="block"><span className="label">{label}</span><span className="flex gap-2"><input className="field" readOnly value={text} onFocus={(e) => e.target.select()} /><button type="button" className="btn-plain" onClick={() => { void navigator.clipboard?.writeText(text); setOk(true); }}>{ok ? "Copied" : "Copy"}</button></span></label>; }
