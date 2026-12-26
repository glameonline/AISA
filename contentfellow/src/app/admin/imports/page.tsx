import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { IMPORT_FIELDS } from "@/lib/imports";
import { topicList } from "@/lib/ui-data";
import { ImportWizard } from "@/components/admin-forms";
import { ActionButton } from "@/components/client";
import { Badge, dateText, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Import creators" };
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await needStaff("*"); const { id } = await searchParams;
  if (id && /^[0-9a-f-]{36}$/.test(id)) { const [i] = await sys`select * from imports where id = ${id}`, rows = await sys`select * from import_rows where import_id = ${id} order by line limit 500`; if (i) return <><PageHead title={i.filename} action={i.status === "preview" && i.totals.create > 0 ? <ActionButton to="/api/admin/import-commit" body={{ id }} className="btn-primary" ok="Imported. Approve them under Creators." confirm={`${i.totals.create} creators will be added as unclaimed and unverified. They stay hidden until you approve them.`}>Import {i.totals.create} creators</ActionButton> : <Badge>{i.status}</Badge>}>From: {i.source}. Reason: {i.lawful_basis}.</PageHead><div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Table. Scrolls sideways on small screens."><table className="table-cf"><thead><tr><th>Row</th><th>Name</th><th>Channel</th><th>Place</th><th>Topic</th><th>Result</th></tr></thead><tbody>{rows.map((r) => <tr key={r.line}><td>{r.line}</td><td>{r.data.name}</td><td className="break-all">{r.data.channel ? `${r.data.channel.platform}: ${r.data.channel.handle}` : ""}</td><td>{r.data.place}</td><td>{r.data.niche}</td><td><Badge tone={r.action === "create" ? "ok" : r.action === "invalid" ? "bad" : "plain"}>{{ create: "New", duplicate: "Duplicate", invalid: "Problem" }[r.action as string]}</Badge>{!!r.issues.length && <span className="block text-sm text-muted">{r.issues.join(". ")}</span>}</td></tr>)}</tbody></table></div></>; }
  const h = await sys`select i.*, u.name as by from imports i left join users u on u.id = i.created_by order by i.created_at desc limit 50`;
  return <><PageHead title="Import creators">Only public business information. Do not import phone numbers, home addresses or private emails.</PageHead><ImportWizard fields={Object.fromEntries(Object.entries(IMPORT_FIELDS).map(([k, f]) => [k, f.label]))} niches={(await topicList()).map((t) => ({ slug: t.slug, label: t.label }))} />{!!h.length && <Section title="Earlier imports"><ul className="divide-y divide-line">{h.map((i) => <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2"><Link className="link" href={`/admin/imports?id=${i.id}`}>{i.filename}</Link><span className="text-muted">{i.totals.create ?? 0} new, {i.totals.duplicate ?? 0} duplicates, {i.totals.invalid ?? 0} problems · {i.by}, {dateText(i.created_at)} · {i.status}</span></li>)}</ul></Section>}</>;
}
