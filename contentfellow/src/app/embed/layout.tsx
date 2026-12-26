import type { ReactNode } from "react";
import { EmbedSize } from "@/components/embed";
export const metadata = { robots: { index: false } };
export default function L({ children }: { children: ReactNode }) { return <main id="main" className="p-2"><EmbedSize />{children}</main>; }
