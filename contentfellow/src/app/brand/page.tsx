import Link from "next/link";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { dealRows } from "@/lib/studio";
import { DealList, nextStep } from "@/components/deal-list";
import { Empty, Notice, PageHead, Section, Stat } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { Finder } from "@/components/finder";
import { mapConfig, topicList } from "@/lib/ui-data";
import { isDemo } from "@/lib/env";
import { money } from "@/lib/money";
export const metadata = { title: "Brand Studio" };
export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams, v = await needBrand("/brand"), who = { userId: v.userId, orgId: v.org.id };
  const [deals, [m], spend, biz] = await Promise.all([dealRows(v), asUser(who, (sql) => sql`select (select count(*)::int from campaigns where org_id = ${v.org.id} and status = 'live') as live, (select count(*)::int from campaign_creators a join campaigns c on c.id = a.campaign_id where c.org_id = ${v.org.id} and a.origin = 'application' and a.status = 'pending') as apps, (select count(distinct creator_id)::int from shortlist_items) as saved`),
    asUser(who, (sql) => sql`select f.currency, sum(f.brand_total_minor)::bigint as n from bookings b join fee_snapshots f on f.id = b.fee_id where b.brand_org_id = ${v.org.id} and b.state not in ('awaiting_contract','awaiting_payment','cancelled','refunded') group by 1 order by 2 desc`), asUser(who, (sql) => sql`select id, name, geog is not null as mapped from businesses where org_id = ${v.org.id} limit 5`)]);
  const todo = deals.filter((d) => nextStep(d, "brand")), active = deals.filter((d) => d.booking_id && !["completed", "cancelled", "refunded"].includes(d.state));
  return <><PageHead title={welcome ? `Welcome, ${v.name.split(" ")[0]}` : v.org.name} action={<Link className="btn-primary" href="/brand/campaigns/new">New campaign</Link>}>{welcome ? "Your free account is ready. Start by finding creators." : undefined}</PageHead>
    {!v.emailVerified && <div className="mb-5"><Notice tone="warn">Confirm your email before you send offers. We sent a link to {v.email}. <ActionButton to="/api/auth/resend" body={{}} ok="Sent.">Send it again</ActionButton></Notice></div>}
    {(welcome || (!deals.length && !biz.length)) && <div className="mb-8"><Finder config={mapConfig()} topics={await topicList()} demo={isDemo} /></div>}
    {!!todo.length && <Section title="Needs your attention"><DealList rows={todo} side="brand" /></Section>}
    <Section title="At a glance"><div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Active bookings" value={active.length} href="/brand/deals" /><Stat label="Live campaigns" value={m.live} href="/brand/campaigns" note={m.apps ? `${m.apps} new application${m.apps === 1 ? "" : "s"}` : undefined} /><Stat label="Spent so far" value={spend.length ? spend.map((s) => money(Number(s.n), s.currency)).join(" + ") : "£0"} href="/brand/payments" note="Booking fees included" /><Stat label="Saved creators" value={m.saved} href="/brand/saved" /></div></Section>
    <Section title="Recent offers and bookings" action={<Link className="link" href="/brand/deals">See all</Link>}>{deals.length ? <DealList rows={deals.slice(0, 5)} side="brand" /> : <Empty title="No bookings yet" action={<Link className="btn-primary" href="/brand/find">Find creators</Link>}>Find a creator you like, then make an offer. It is free until you both agree.</Empty>}</Section></>;
}
