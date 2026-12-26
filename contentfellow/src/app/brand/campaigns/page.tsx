import Link from "next/link";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { money } from "@/lib/money";
import { Badge, dateText, Empty, PageHead } from "@/components/ui";
import { CSTATE } from "@/lib/campaign-state";
export const metadata = { title: "Campaigns" };
export default async function Page() {
  const v = await needBrand("/brand/campaigns"), rows = await asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select c.*, (select count(*)::int from campaign_creators a where a.campaign_id = c.id and a.origin = 'application') as apps, (select count(*)::int from campaign_creators a where a.campaign_id = c.id and a.origin = 'application' and a.status = 'pending') as fresh from campaigns c where org_id = ${v.org.id} order by created_at desc limit 200`);
  return <><PageHead title="Campaigns" action={<Link className="btn-primary" href="/brand/campaigns/new">New campaign</Link>}>Post what you need and let creators come to you.</PageHead>
    {rows.length ? <ul className="divide-y divide-line rounded-2xl border border-line">{rows.map((c) => <li key={c.id}><Link href={`/brand/campaigns/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-soft"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{c.title}</span><span className="text-sm text-muted">{c.apps} application{c.apps === 1 ? "" : "s"}{c.deadline ? ` · ends ${dateText(c.deadline)}` : ""}</span></span><span className="tabular-nums">{money(c.total_budget_minor, c.currency)}</span>{c.fresh > 0 && <Badge tone="warn">{c.fresh} new</Badge>}<Badge tone={CSTATE[c.status][1]}>{CSTATE[c.status][0]}</Badge></Link></li>)}</ul> : <Empty title="No campaigns yet" action={<Link className="btn-primary" href="/brand/campaigns/new">Create your first campaign</Link>}>It takes about two minutes, and it is free.</Empty>}</>;
}
