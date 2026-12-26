import Link from "next/link";
import { needStaff } from "@/lib/session";
import { can } from "@/lib/auth";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { compact } from "@/lib/units";
import { ActionButton } from "@/components/client";
import { Decide } from "@/components/admin-bits";
import { Filter } from "@/components/admin-filter";
import { Badge, Empty, PageHead, dateText } from "@/components/ui";
export const metadata = { title: "Creators" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const v = await needStaff("users.read"), s = await searchParams, page = Math.max(1, Number(s.page) || 1), q = (s.q ?? "").slice(0, 60), st = ["draft", "pending", "approved", "rejected", "suspended"].includes(s.status ?? "") ? s.status! : null;
  const rows = await sys`select c.id, c.slug, c.display_name, c.status, c.claim, c.verification, c.created_at, c.country_code, p.name as city, (select max(followers) from channels where creator_id = c.id) as f, (select string_agg(url, ' ') from channels where creator_id = c.id) as links, count(*) over()::int as total from creators c left join places p on p.id = c.place_id where c.is_demo = ${isDemo} ${st ? sys`and c.status = ${st}` : sys``} ${q ? sys`and (c.display_name ilike ${"%" + q + "%"} or c.slug ilike ${"%" + q + "%"})` : sys``} order by (c.status = 'pending') desc, c.created_at desc limit 50 offset ${(page - 1) * 50}`;
  return <><PageHead title="Creators">{rows[0]?.total ?? 0} found</PageHead><Filter base="/admin/creators" q={q} status={st} options={[["pending", "Waiting"], ["approved", "Live"], ["draft", "Unfinished"], ["rejected", "Needs changes"], ["suspended", "Paused"]]} />
    {rows.length ? <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Creator</th><th>Place</th><th>Followers</th><th>Joined</th><th>Status</th><th /></tr></thead><tbody>{rows.map((c) => <tr key={c.id}><td><Link className="link" href={`/creator/${c.slug}`}>{c.display_name}</Link>{c.claim === "unclaimed" && <span className="ml-2 text-sm text-muted">unclaimed</span>}</td><td>{[c.city, c.country_code].filter(Boolean).join(", ")}</td><td className="tabular-nums">{c.f == null ? "–" : compact(Number(c.f))}</td><td>{dateText(c.created_at)}</td><td><Badge tone={c.status === "approved" ? "ok" : c.status === "pending" ? "warn" : "plain"}>{{ draft: "Unfinished", pending: "Waiting", approved: "Live", rejected: "Needs changes", suspended: "Paused" }[c.status as string]}</Badge></td><td className="whitespace-nowrap">{can(v, "moderate") && <span className="flex gap-1">{["pending", "suspended", "rejected"].includes(c.status) && <ActionButton to="/api/admin/creator" body={{ id: c.id, status: "approved" }} className="btn-primary btn-sm">Approve</ActionButton>}{c.status === "pending" && <Decide to="/api/admin/creator" body={{ id: c.id, status: "rejected" }} title={`Send back ${c.display_name}`} need>Ask for changes</Decide>}{c.status === "approved" && <Decide to="/api/admin/creator" body={{ id: c.id, status: "suspended" }} title={`Pause ${c.display_name}`} need danger className="btn-quiet btn-sm">Pause</Decide>}</span>}</td></tr>)}</tbody></table></div> : <Empty title="No creators match" />}
    <Pages page={page} total={rows[0]?.total ?? 0} base="/admin/creators" q={{ status: st ?? "", q }} /></>;
}
import { Pages } from "@/components/admin-filter";
