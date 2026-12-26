import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { settings } from "@/lib/config";
import { countKeyword, normalise } from "@/lib/classify";
import { isDemo } from "@/lib/env";
import { money } from "@/lib/money";
import { CSTATE } from "@/lib/campaign-state";
import { ActionButton } from "@/components/client";
import { Decide } from "@/components/admin-bits";
import { Filter } from "@/components/admin-filter";
import { Badge, dateText, Empty, PageHead } from "@/components/ui";
export const metadata = { title: "Campaigns" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await needStaff("moderate"); const s = await searchParams, st = CSTATE[s.status ?? ""] ? s.status! : null, cfg = await settings(), rows = await sys`select c.*, o.name as brand from campaigns c join orgs o on o.id = c.org_id where c.is_demo = ${isDemo} ${st ? sys`and c.status = ${st}` : sys`and c.status <> 'draft'`} order by (c.status = 'pending') desc, c.created_at desc limit 100`;
  return <><PageHead title="Campaigns">Creators only see campaigns you approve.</PageHead><Filter base="/admin/campaigns" status={st} options={Object.entries(CSTATE).map(([k, x]) => [k, x[0]])} />{rows.length ? <ul className="space-y-3">{rows.map((c) => { const risk = cfg.restricted.filter((w) => countKeyword(normalise(`${c.title} ${c.summary} ${c.product} ${c.deliverables}`), w) > 0); return <li key={c.id} className="card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3>{c.title}</h3><p className="text-sm text-muted">{c.brand} · {money(c.pay_min_minor, c.currency)} to {money(c.pay_max_minor, c.currency)} · {dateText(c.created_at)}</p></div><Badge tone={CSTATE[c.status][1]}>{CSTATE[c.status][0]}</Badge></div><p className="mt-2 text-[0.95rem] whitespace-pre-line">{c.deliverables}</p>{c.summary && <p className="mt-1 text-[0.95rem] text-muted">{c.summary}</p>}{!!risk.length && <p className="mt-2 font-semibold text-bad">Mentions restricted topics: {risk.join(", ")}</p>}{c.status === "pending" && <div className="mt-3 flex gap-2"><ActionButton to="/api/admin/campaign" body={{ id: c.id, approve: true }} className="btn-primary btn-sm">Approve</ActionButton><Decide to="/api/admin/campaign" body={{ id: c.id, approve: false }} title="Ask for changes" need>Ask for changes</Decide></div>}</li>; })}</ul> : <Empty title="Nothing here" />}</>;
}
