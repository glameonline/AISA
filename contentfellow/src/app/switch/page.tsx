import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { SwitchForm } from "@/components/auth-forms";
import { needUser } from "@/lib/session";
import { isBrand, isCreator } from "@/lib/auth";
import { countryList } from "@/lib/ui-data";
export const metadata: Metadata = { title: "Switch account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ to?: string; add?: string }> }) {
  const s = await searchParams, v = await needUser("/switch"), want = s.to ?? s.add ?? null;
  const orgs = v.orgs.filter((o) => (want === "creator" ? isCreator(o) : want === "brand" ? isBrand(o) : true));
  return <Narrow title={s.add ? (want === "creator" ? "Add a creator account" : want === "brand" ? "Add a business account" : "Add another account") : "Choose an account"} note={s.add ? "It uses the same login. You can switch at any time." : undefined}><SwitchForm orgs={orgs.map((o) => ({ id: o.id, name: o.name, kind: o.kind }))} add={!!s.add || !orgs.length} to={want} countries={await countryList()} /></Narrow>;
}
