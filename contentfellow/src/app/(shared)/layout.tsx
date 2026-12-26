import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Studio } from "@/components/studio";
import { Shell } from "@/components/site";
import { getViewer } from "@/lib/session";
import { isBrand, isCreator } from "@/lib/auth";
import { brandNav, creatorNav } from "@/lib/studio";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function L({ children }: { children: ReactNode }) { const v = await getViewer(); return isBrand(v?.org ?? null) ? <Studio label="Brand Studio" items={await brandNav(v!)}>{children}</Studio> : isCreator(v?.org ?? null) ? <Studio label="Creator Studio" items={await creatorNav(v!)}>{children}</Studio> : <Shell>{children}</Shell>; }
