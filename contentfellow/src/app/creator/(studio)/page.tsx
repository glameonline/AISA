import Link from "next/link";
import { Check, Circle } from "lucide-react";
import { needCreator } from "@/lib/session";
import { asUser, sys } from "@/lib/db";
import { completeness } from "@/lib/completeness";
import { listingSchema, searchCampaigns } from "@/lib/campaigns";
import { dealRows } from "@/lib/studio";
import { money } from "@/lib/money";
import { DealList, nextStep } from "@/components/deal-list";
import { CampaignCardView } from "@/components/cards";
import { ActionButton } from "@/components/client";
import { Empty, Notice, PageHead, Section, Stat } from "@/components/ui";
export const metadata = { title: "Creator Studio" };
export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams, v = await needCreator("/creator"), who = { userId: v.userId, orgId: v.org.id }, id = v.org.creatorId;
  const [c, [me], deals, earn, camps, inv] = await Promise.all([completeness(id), sys`select status, slug, completed_bookings, rating_avg, rating_count, (select coalesce(sum(hits),0)::int from page_events where name = 'profile_view' and path = '/creator/' || slug and day > current_date - 30) as views from creators where id = ${id}`, dealRows(v),
    asUser(who, (sql) => sql`select p.currency, sum(p.amount_minor)::bigint as n from payments p where p.org_id = ${v.org.id} and p.kind = 'payout' and p.status = 'succeeded' group by 1 order by 2 desc`), searchCampaigns(listingSchema.parse({ limit: 3 }), who, id), sys`select c.id, c.title, o.name as brand, a.message from campaign_creators a join campaigns c on c.id = a.campaign_id join orgs o on o.id = c.org_id where a.creator_id = ${id} and a.origin = 'invite' and a.status = 'pending' and c.status = 'live'`]);
  const todo = deals.filter((d) => nextStep(d, "creator")), active = deals.filter((d) => d.booking_id && !["completed", "cancelled", "refunded"].includes(d.state));
  return <><PageHead title={welcome ? `Welcome, ${v.name.split(" ")[0]}` : v.org.name} action={me.status === "approved" ? <Link className="btn-plain" href={`/creator/${me.slug}`}>View my page</Link> : undefined}>{welcome ? "Your free account is ready. Finish your profile so brands can find you." : undefined}</PageHead>
    {!v.emailVerified && <div className="mb-5"><Notice tone="warn">Confirm your email before you apply or send offers. We sent a link to {v.email}. <ActionButton to="/api/auth/resend" body={{}} ok="Sent.">Send it again</ActionButton></Notice></div>}
    {me.status !== "approved" && <section className="card mb-6 p-5"><h2>{me.status === "pending" ? "We are checking your profile" : me.status === "suspended" ? "Your profile is paused" : "Finish your profile"}</h2><p className="mt-1 text-muted">{me.status === "pending" ? "This normally takes one working day. You can keep editing." : me.status === "suspended" ? "Please contact support." : `${c.percent}% done. Brands see you once a person has checked your profile.`}</p>
      <ul className="mt-4 grid gap-1 sm:grid-cols-2">{c.steps.map((s) => <li key={s.label}><Link href={s.href} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-soft">{s.done ? <Check size={18} className="text-ok" aria-label="Done" /> : <Circle size={18} className="text-muted" aria-label="To do" />}<span className={s.done ? "text-muted" : "font-medium"}>{s.label}</span>{!s.need && !s.done && <span className="text-sm text-muted">optional</span>}</Link></li>)}</ul>
      {["draft", "rejected"].includes(me.status) && !c.missing.length && <div className="mt-4"><ActionButton to="/api/creator" body={{ action: "submit" }} className="btn-primary" ok="Sent. We will tell you when you are live.">Send for approval</ActionButton></div>}</section>}
    {!!inv.length && <Section title="Invitations"><ul className="space-y-3">{inv.map((i) => <li key={i.id} className="card p-4"><Link className="font-semibold hover:underline" href={`/sponsorships/${i.id}`}>{i.title}</Link><p className="text-sm text-muted">from {i.brand}</p>{i.message && <p className="mt-1">{i.message}</p>}<div className="mt-3 flex gap-2"><ActionButton to={`/api/campaigns/${i.id}`} body={{ action: "answer", accept: true }} className="btn-primary btn-sm" ok="They have been told.">I am interested</ActionButton><ActionButton to={`/api/campaigns/${i.id}`} body={{ action: "answer", accept: false }}>No thanks</ActionButton></div></li>)}</ul></Section>}
    {!!todo.length && <Section title="Needs your attention"><DealList rows={todo} side="creator" /></Section>}
    <Section title="At a glance"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Active bookings" value={active.length} href="/creator/campaigns" /><Stat label="Paid out" value={earn.length ? earn.map((e) => money(Number(e.n), e.currency)).join(" + ") : "£0"} href="/creator/earnings" /><Stat label="Profile views" value={me.views} note="Last 30 days" /><Stat label="Rating" value={me.rating_count ? `${Number(me.rating_avg).toFixed(1)} of 5` : "None yet"} note={me.rating_count ? `${me.rating_count} review${me.rating_count === 1 ? "" : "s"}` : undefined} /></div></Section>
    <Section title="Sponsorships for you" action={<Link className="link" href="/creator/sponsorships">See all</Link>}>{camps.campaigns.length ? <div className="grid gap-3 lg:grid-cols-3">{camps.campaigns.map((x) => <CampaignCardView key={x.id} c={x} />)}</div> : <Empty title="No open sponsorships right now">We will show them here as soon as brands post them.</Empty>}</Section></>;
}
