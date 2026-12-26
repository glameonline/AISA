import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Narrow } from "@/components/narrow";
import { RegisterForm } from "@/components/auth-forms";
import { countryList } from "@/lib/ui-data";
import { getViewer } from "@/lib/session";
import { homeFor } from "@/lib/auth";
export const metadata: Metadata = { title: "Create a free account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  const s = await searchParams, v = await getViewer(); if (v) redirect(homeFor(v));
  const start = s.as === "brand" || s.as === "creator" ? s.as : s.next?.startsWith("/creator/") || s.next?.startsWith("/marketplace") ? "brand" : null;
  return <Narrow title="Join ContentFellow free" note={s.next ? "Your search is saved. You will go straight back to it." : undefined}><RegisterForm countries={await countryList()} start={start} next={s.next ?? null} /></Narrow>;
}
