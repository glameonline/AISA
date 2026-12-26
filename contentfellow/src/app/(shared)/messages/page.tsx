import { needUser } from "@/lib/session";
import { listConversations } from "@/lib/chat";
import { isBrand } from "@/lib/auth";
import { Messages } from "@/components/messages";
import { redirect } from "next/navigation";
export const metadata = { title: "Messages" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams, v = await needUser(`/messages${c ? `?c=${encodeURIComponent(c)}` : ""}`); if (!v.org) redirect("/switch?add=1");
  return <><h1 className="mb-4">Messages</h1><Messages initial={JSON.parse(JSON.stringify(await listConversations(v)))} brand={isBrand(v.org)} start={c && /^[0-9a-f-]{36}$/.test(c) ? c : null} /></>;
}
