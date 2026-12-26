"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
/** Keeps dashboard totals current while the tab is visible. */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) { const r = useRouter(); useEffect(() => { const t = setInterval(() => document.visibilityState === "visible" && r.refresh(), seconds * 1000); return () => clearInterval(t); }, [r, seconds]); return null; }
