import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { ActionButton } from "@/components/client";
import { Badge, Empty, PageHead, timeText } from "@/components/ui";
export const metadata = { title: "Notifications" };
export default async function Page() { await needStaff("users.read"); const r = await sys`select * from notifications where audience = 'admin' order by read_at is null desc, created_at desc limit 200`; return <><PageHead title="Notifications" action={<ActionButton to="/api/admin/notify-read" body={{}} className="btn-plain">Mark all as read</ActionButton>} />{r.length ? <ul className="divide-y divide-line rounded-2xl border border-line">{r.map((n) => <li key={n.id} className={`flex items-start gap-3 px-4 py-3 ${n.read_at ? "" : "bg-orange-soft/50"}`}><div className="min-w-0 flex-1"><Link className="font-semibold hover:underline" href={n.link ?? "#"}>{n.title}</Link>{n.body && <p className="text-[0.95rem] text-muted">{n.body}</p>}</div>{["high", "critical"].includes(n.priority) && <Badge tone="bad">{n.priority === "critical" ? "Urgent" : "Important"}</Badge>}<span className="text-sm whitespace-nowrap text-muted">{timeText(n.created_at)}</span></li>)}</ul> : <Empty title="All quiet" />}</>; }
