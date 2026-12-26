import Link from "next/link";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { savedCreators } from "@/lib/saved";
import { CreatorCardView } from "@/components/cards";
import { Empty, PageHead, Section } from "@/components/ui";
import { ActionButton, ActionForm, Field } from "@/components/client";
import { ShareList } from "@/components/share-list";
export const metadata = { title: "Saved creators" };
export default async function Page() {
  const v = await needBrand("/brand/saved"), who = { userId: v.userId, orgId: v.org.id }, lists = await asUser(who, (sql) => sql`select id, name, share_token from shortlists order by created_at`), full = await Promise.all(lists.map(async (l) => ({ l, cards: await savedCreators(l.id, who) })));
  return <><PageHead title="Saved creators" action={<details className="relative"><summary className="btn-plain list-none">New list</summary><div className="card absolute right-0 z-10 mt-1 w-72 p-4 shadow-lg"><ActionForm to="/api/saved" submit="Create" ok="Created." make={(f) => ({ action: "list", name: f.get("name") })}><Field label="List name"><input className="field" name="name" required maxLength={60} /></Field></ActionForm></div></details>} />
    {!lists.length && <Empty title="No saved creators" action={<Link className="btn-primary" href="/brand/find">Find creators</Link>}>Press Save on any creator to keep them here.</Empty>}
    {full.map(({ l, cards }) => <Section key={l.id} title={l.name} action={<div className="flex gap-2"><ShareList id={l.id} token={l.share_token} /><ActionButton to="/api/saved" body={{ action: "delete-list", listId: l.id }} className="btn-quiet btn-sm" confirm="This deletes the list, not the creators.">Delete</ActionButton></div>}>{cards.length ? <div className="grid gap-3 md:grid-cols-2">{cards.map((c) => <div key={c.id}><CreatorCardView c={c} compactView /><ActionButton to="/api/saved" body={{ action: "toggle", creatorId: c.id, on: false, listId: l.id }} className="btn-quiet btn-sm">Remove</ActionButton></div>)}</div> : <p className="text-muted">This list is empty.</p>}</Section>)}</>;
}
