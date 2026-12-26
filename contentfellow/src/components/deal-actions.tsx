"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call, Dialog, useAction } from "./client";
import { OfferForm, type OfferDefaults } from "./booking-dialogs";
export function DealActions({ id, hash, side, mine, feeBps, d, minimum }: { id: string; hash: string; side: "brand" | "creator"; mine: boolean; feeBps: number; d: OfferDefaults; minimum?: number }) {
  const a = useAction(), router = useRouter(), [counter, setCounter] = useState(false), [sure, setSure] = useState<null | "accept" | "decline" | "withdraw">(null);
  const send = (action: string) => { setSure(null); void a.run(() => call(`/api/deals/${id}`, { action, termsHash: hash }), (r) => { if (r.bookingId) router.push(`/bookings/${r.bookingId}`); router.refresh(); }); };
  return <div><div className="flex flex-wrap gap-2">{mine ? <button className="btn-plain" disabled={a.pending} onClick={() => setSure("withdraw")}>Withdraw offer</button> : <><button className="btn-primary" disabled={a.pending} onClick={() => setSure("accept")}>Accept</button><button className="btn-plain" onClick={() => setCounter(true)}>Suggest changes</button><button className="btn-quiet" disabled={a.pending} onClick={() => setSure("decline")}>Decline</button></>}</div>{a.ui}
    {sure && <Dialog title={{ accept: "Accept these terms?", decline: "Decline this offer?", withdraw: "Withdraw your offer?" }[sure]} onClose={() => setSure(null)}><p className="text-muted">{{ accept: "Next, both sides sign a short agreement. Nothing is charged yet.", decline: "The other side will be told. You can still message each other.", withdraw: "The other side will no longer be able to accept it." }[sure]}</p><div className="mt-5 flex gap-2"><button className="btn-primary" onClick={() => send(sure)}>Yes, {sure}</button><button className="btn-plain" onClick={() => setSure(null)}>Go back</button></div></Dialog>}
    {counter && <Dialog wide title="Suggest changes" onClose={() => setCounter(false)}><OfferForm side={side} feeBps={feeBps} d={d} minimum={minimum} submit="Send counter-offer" onSend={async (terms) => { const r = await call(`/api/deals/${id}`, { action: "counter", termsHash: hash, terms }); setCounter(false); return r; }} /></Dialog>}</div>;
}
