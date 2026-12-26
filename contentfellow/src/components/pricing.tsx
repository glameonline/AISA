"use client";
import { useState } from "react";
import { calculateFees, money } from "@/lib/money";
import { Field, toMinor } from "./client";
export function FeeCalculator({ brandBps, creatorBps, ownBps }: { brandBps: number; creatorBps: number; ownBps: number }) {
  const [v, setV] = useState("1000"), [own, setOwn] = useState(false), f = calculateFees(toMinor(v), { brandFeeBps: brandBps, creatorFeeBps: own ? ownBps : creatorBps });
  return <div className="card p-6"><h2 className="text-xl!">See the exact cost</h2><div className="mt-4 grid items-start gap-6 md:grid-cols-2"><div className="space-y-3"><Field label="Agreed price (£)"><input className="field" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></Field><label className="flex items-center gap-3"><input type="checkbox" className="size-5" checked={own} onChange={(e) => setOwn(e.target.checked)} />The creator brought this brand</label></div><dl className="space-y-1.5" aria-live="polite">{([["Brand pays", f.brandTotal, `includes a ${money(f.brandFee)} booking fee`], ["Creator receives", f.creatorNet, `after ${money(f.creatorFee)} commission`]] as const).map(([l, x, n]) => <div key={l} className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5"><dt>{l}<span className="block text-sm text-muted">{n}</span></dt><dd className="text-xl font-bold tabular-nums">{money(x)}</dd></div>)}</dl></div></div>;
}
