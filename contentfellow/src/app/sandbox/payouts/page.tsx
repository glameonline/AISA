import { notFound } from "next/navigation";
import { needCreator } from "@/lib/session";
import { env } from "@/lib/env";
import { paymentsOpen } from "@/lib/payments";
import { Narrow } from "@/components/narrow";
import { ActionButton } from "@/components/client";
import { Notice } from "@/components/ui";
export const metadata = { title: "Test payout setup", robots: { index: false } };
export default async function Page() { if (env.PAYMENT_PROVIDER !== "sandbox" || !paymentsOpen) notFound(); await needCreator("/sandbox/payouts"); return <Narrow title="Set up payouts (test)"><Notice tone="warn">In the live service, the payment provider collects your bank and identity details on its own secure page. ContentFellow never sees them.</Notice><div className="mt-6"><ActionButton to="/api/sandbox" body={{ action: "payouts" }} go className="btn-primary">Finish test setup</ActionButton></div></Narrow>; }
