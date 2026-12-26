import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { LoginForm } from "@/components/auth-forms";
import { Notice } from "@/components/ui";
import { isDemo } from "@/lib/env";
export const metadata: Metadata = { title: "Log in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; check?: string; reset?: string }> }) { const s = await searchParams; return <Narrow title="Log in">{s.check && <div className="mb-4"><Notice>If this is a new account, it is ready. If you already had one, we emailed you. Please log in.</Notice></div>}{s.reset && <div className="mb-4"><Notice tone="ok">Your password has changed. Please log in.</Notice></div>}<LoginForm next={s.next ?? null} demo={isDemo} /></Narrow>; }
