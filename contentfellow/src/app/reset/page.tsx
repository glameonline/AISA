import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { ResetForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <Narrow title="Choose a new password"><ResetForm token={(await searchParams).token ?? ""} /></Narrow>; }
