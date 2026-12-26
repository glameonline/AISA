import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { VerifyNow } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Confirm your email", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <Narrow title="Confirm your email"><VerifyNow token={(await searchParams).token ?? ""} /></Narrow>; }
