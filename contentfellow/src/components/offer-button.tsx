"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call, Dialog } from "./client";
import { OfferForm, type OfferDefaults } from "./booking-dialogs";
export function OfferButton({ creatorId, name, campaignId, feeBps, d }: { creatorId: string; name: string; campaignId?: string; feeBps: number; d: OfferDefaults }) {
  const [open, setOpen] = useState(false), router = useRouter();
  return <><button className="btn-primary btn-sm" onClick={() => setOpen(true)}>Make an offer</button>{open && <Dialog wide title={`Offer to ${name}`} onClose={() => setOpen(false)}><OfferForm side="brand" feeBps={feeBps} d={d} submit="Send offer" onSend={async (terms) => { const r = await call("/api/deals", { action: "offer", creatorId, campaignId, terms }); router.push(`/deals/${r.dealId}`); }} /></Dialog>}</>;
}
