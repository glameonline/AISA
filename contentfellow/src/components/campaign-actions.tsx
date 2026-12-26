"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call, Dialog, Field, toMinor, useAction } from "./client";
import type { CampaignCard } from "@/lib/campaigns";
import { OfferForm } from "./booking-dialogs";
import { money } from "@/lib/money";
export function ApplyPanel({ c, actor, feeBps }: { c: CampaignCard; actor: "guest" | "brand" | "creator"; feeBps: number }) {
  const a = useAction(), router = useRouter(), [open, setOpen] = useState<null | "apply" | "offer">(null), [saved, setSaved] = useState(c.saved);
  const need = (fn: () => void) => () => { if (actor === "guest") router.push(`/register?as=creator&next=${encodeURIComponent(`/sponsorships/${c.id}`)}`); else if (actor === "brand") a.setError("You are using a brand account. Switch to a creator account to apply."); else fn(); };
  const net = (n: number) => money(n - Math.round((n * feeBps) / 10_000), c.currency);
  return <div><div className="flex flex-wrap gap-2">
    {!c.applied ? <button className="btn-primary" onClick={need(() => setOpen("apply"))}>Apply</button> : <><span className="tag px-3">Status: {c.applied}</span>{c.applied !== "declined" && <button className="btn-primary" onClick={need(() => setOpen("offer"))}>Send a proposal</button>}</>}
    <button className="btn-plain" aria-pressed={saved} onClick={need(() => void a.run(() => call(`/api/campaigns/${c.id}`, { action: "save", on: !saved }), () => setSaved(!saved)))}>{saved ? "Saved" : "Save"}</button></div>
    <p className="hint">After our {feeBps / 100}% commission you would receive {c.payMinMinor && c.payMinMinor !== c.payMaxMinor ? `${net(c.payMinMinor)} to ${net(c.payMaxMinor)}` : net(c.payMaxMinor)}.</p>
    {!open && a.ui}
    {open === "apply" && <Dialog title="Apply for this sponsorship" onClose={() => setOpen(null)}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void a.run(() => call(`/api/campaigns/${c.id}`, { action: "apply", message: String(f.get("m") ?? ""), proposedMinor: toMinor(f.get("p")) || null }), () => { setOpen(null); router.refresh(); }); }}><Field label="Why are you a good fit?" hint="Two or three sentences are plenty. Please keep contact details out."><textarea className="field" name="m" rows={4} maxLength={1500} required /></Field><Field label={`Your price in ${c.currency} (optional)`}><input className="field" name="p" inputMode="decimal" /></Field>{a.ui}<button className="btn-primary w-full" disabled={a.pending}>Send application</button></form></Dialog>}
    {open === "offer" && <Dialog wide title="Send a proposal" onClose={() => setOpen(null)}><OfferForm side="creator" feeBps={feeBps} submit="Send proposal" d={{ currency: c.currency, priceMinor: c.payMaxMinor, deliverables: c.deliverables, usageRights: c.usageRights, exclusivity: c.exclusivity }} onSend={(terms) => call("/api/deals", { action: "offer", campaignId: c.id, terms })} /></Dialog>}</div>;
}
