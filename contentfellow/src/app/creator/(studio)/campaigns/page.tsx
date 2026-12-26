import Link from "next/link";
import { needCreator } from "@/lib/session";
import { sys, asUser } from "@/lib/db";
import { dealRows } from "@/lib/studio";
import { DealList } from "@/components/deal-list";
import { Badge, dateText, Empty, PageHead, Section } from "@/components/ui";
export const metadata = { title: "My campaigns" };
export default async function Page() {
  const v = await needCreator("/creator/campaigns"), [rows, apps, saved] = await Promise.all([dealRows(v), sys`select c.id, c.title, a.status, a.origin, a.created_at from campaign_creators a join campaigns c on c.id = a.campaign_id where a.creator_id = ${v.org.creatorId} order by a.created_at desc limit 100`, asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select l.id, l.title from saved_campaigns s join campaign_listings l on l.id = s.campaign_id where s.creator_id = ${v.org.creatorId}`)]);
  return <><PageHead title="My campaigns" /><Section title="Offers and bookings">{rows.length ? <DealList rows={rows} side="creator" /> : <Empty title="No offers yet" action={<Link className="btn-primary" href="/creator/sponsorships">Find sponsorships</Link>}>Apply for a sponsorship to get your first one.</Empty>}</Section>
    {!!apps.length && <Section title="Applications"><ul className="divide-y divide-line rounded-2xl border border-line">{apps.map((a) => <li key={a.id}><Link className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-soft" href={`/sponsorships/${a.id}`}><span><span className="font-semibold">{a.title}</span><span className="block text-sm text-muted">{a.origin === "invite" ? "Invited" : "Applied"} {dateText(a.created_at)}</span></span><Badge tone={a.status === "accepted" ? "ok" : "plain"}>{{ pending: "Waiting", shortlisted: "Shortlisted", accepted: "Booked", declined: "Not this time", withdrawn: "Withdrawn" }[a.status as string]}</Badge></Link></li>)}</ul></Section>}
    {!!saved.length && <Section title="Saved"><ul className="space-y-1.5">{saved.map((s) => <li key={s.id}><Link className="link" href={`/sponsorships/${s.id}`}>{s.title}</Link></li>)}</ul></Section>}</>;
}
