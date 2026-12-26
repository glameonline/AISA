import Link from "next/link";
import { needCreator } from "@/lib/session";
import { myCreator } from "@/lib/creator-data";
import { getCreator } from "@/lib/search";
import { ratesFor } from "@/lib/fees";
import { env } from "@/lib/env";
import { DirectDeal } from "@/components/creator-forms";
import { ProfileBody } from "@/components/profile";
import { CopyBox } from "@/components/copy";
import { PageHead, Section } from "@/components/ui";
export const metadata = { title: "Media kit" };
export default async function Page() {
  const v = await needCreator("/creator/media-kit"), [me, p, r] = await Promise.all([myCreator(v), getCreator(v.org.creatorId, { userId: v.userId, orgId: v.org.id }), ratesFor(null, "creator")]);
  return <><PageHead title="Media kit" action={<Link className="btn-plain" href={`/creator/${me.slug}`}>Open my page</Link>}>One link with your channels, prices and reviews. Put it in your bio.</PageHead>
    <div className="max-w-xl"><CopyBox text={`${env.APP_URL}/creator/${me.slug}`} label="Your link" /></div>{me.status !== "approved" && <p className="hint">The link works for others once your profile is approved.</p>}
    <Section title="Bring your own brand"><p className="mb-3 max-w-[60ch] text-muted">Already agreed something with a brand? Send the deal here for a contract and protected payment. Commission is {r.creatorFeeBps / 100}% if you two have not already met on ContentFellow.</p><DirectDeal feeBps={r.creatorFeeBps} currency={me.currency} /></Section>
    <Section title="Preview"><div className="card p-5">{p && <ProfileBody p={p} titleAs="h2" />}</div></Section></>;
}
