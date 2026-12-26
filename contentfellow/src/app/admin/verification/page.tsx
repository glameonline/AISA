import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { ActionButton } from "@/components/client";
import { Decide } from "@/components/admin-bits";
import { Empty, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Verification" };
export default async function Page() {
  await needStaff("moderate"); const [cr, br] = await Promise.all([sys`select c.id, c.slug, c.display_name, (select array_agg(url) from channels where creator_id = c.id) as links from creators c where c.verification = 'pending' and c.is_demo = ${isDemo} order by c.updated_at`, sys`select o.id, o.name, (select array_agg(b.name || coalesce(', ' || b.website, '')) from businesses b where b.org_id = o.id and b.ownership = 'pending') as biz from orgs o where o.verification = 'pending' and o.kind in ('brand','agency') and o.is_demo = ${isDemo}`]);
  const B = ({ kind, id }: { kind: string; id: string }) => <div className="mt-3 flex gap-2"><ActionButton to="/api/admin/verification" body={{ kind, id, approve: true }} className="btn-primary btn-sm" confirm="Confirm that you have checked this yourself.">Verify</ActionButton><Decide to="/api/admin/verification" body={{ kind, id, approve: false }} title="Why not?" need>Decline</Decide></div>;
  return <><PageHead title="Verification">Check that people control the channels or business they list. A blue tick never comes from follower numbers.</PageHead><Section title="Creators">{cr.length ? <ul className="space-y-3">{cr.map((c) => <li key={c.id} className="card p-4"><Link className="font-semibold hover:underline" href={`/creator/${c.slug}`}>{c.display_name}</Link><p className="text-sm break-all">{(c.links ?? []).filter(Boolean).join(" · ")}</p><p className="mt-1 text-sm text-muted">Ask them to post or message a short code from each channel, then confirm.</p><B kind="creator" id={c.id} /></li>)}</ul> : <Empty title="No creators waiting" />}</Section><Section title="Businesses">{br.length ? <ul className="space-y-3">{br.map((o) => <li key={o.id} className="card p-4"><p className="font-semibold">{o.name}</p><p className="text-sm">{(o.biz ?? []).join(" · ")}</p><p className="mt-1 text-sm text-muted">The website code was found automatically.</p><B kind="brand" id={o.id} /></li>)}</ul> : <Empty title="No businesses waiting" />}</Section></>;
}
