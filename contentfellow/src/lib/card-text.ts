// Shared by server pages and client components, so it must not live in a "use client" file.
import { money } from "./money";
export const MODE: Record<string, string> = { onsite: "In person", remote: "From anywhere", hybrid: "In person or remote" };
export const payText = (c: { payMinMinor: number; payMaxMinor: number; currency: string }) => (c.payMinMinor === c.payMaxMinor || !c.payMinMinor ? money(c.payMaxMinor, c.currency) : `${money(c.payMinMinor, c.currency)}–${money(c.payMaxMinor, c.currency)}`);
