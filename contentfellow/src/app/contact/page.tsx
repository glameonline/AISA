import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { ContactForm } from "@/components/contact-form";
import { getViewer } from "@/lib/session";
export const metadata: Metadata = { title: "Contact ContentFellow", description: "Contact ContentFellow about creator campaigns, your account, claiming a profile or a copyright problem.", alternates: { canonical: "/contact" } };
const N: Record<string, [string, string]> = { claim: ["support", "To claim a profile, tell us its address and which channel is yours. We will send a code to that channel."], ip: ["ip_complaint", "Tell us what was copied, where it appears, and that you own it or act for the owner."] };
export default async function Page({ searchParams }: { searchParams: Promise<{ topic?: string }> }) { const { topic } = await searchParams, t = N[topic ?? ""], v = await getViewer(); return <Narrow title={topic === "claim" ? "Claim your profile" : topic === "ip" ? "Report copyright or trade marks" : "Contact us"} note={t?.[1] ?? "We read every message."}><ContactForm kind={t?.[0] ?? "business"} name={v?.name} email={v?.email} /></Narrow>; }
