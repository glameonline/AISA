import Link from "next/link";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { categories } from "@/lib/config";
import { mapConfig, topicList } from "@/lib/ui-data";
import { AddBusiness, BusinessCard, type Biz } from "@/components/business-admin";
import { Badge, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Settings" };
export default async function Page() {
  const v = await needBrand("/brand/settings"), [rows, topics, cats, [o]] = await Promise.all([asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select id, name, city, address, website, ownership, ownership_token, profile from businesses where org_id = ${v.org.id} order by created_at`), topicList(), categories(), asUser({ userId: v.userId, orgId: v.org.id }, (sql) => sql`select public_id, verification from orgs where id = ${v.org.id}`)]);
  const biz = rows.map((b) => ({ id: b.id, name: b.name, city: b.city, address: b.address, website: b.website, ownership: b.ownership, token: b.ownership_token, profile: b.profile ?? {}, review: !!b.profile?.needsReview })) as Biz[];
  return <><PageHead title="Settings">{v.org.name} <Badge tone={o.verification === "verified" ? "ok" : "plain"}>{o.verification === "verified" ? "Verified" : "Not verified yet"}</Badge></PageHead>
    <Section title="Your businesses">{!!biz.length && <ul className="mb-5 grid gap-3 lg:grid-cols-2">{biz.map((b) => <BusinessCard key={b.id} b={b} topics={topics} industries={cats.filter((c) => c.kind === "industry").map((c) => ({ slug: c.slug, label: c.label }))} />)}</ul>}<AddBusiness config={mapConfig()} /></Section>
    <Section title="Your brand code"><p className="max-w-[60ch]"><b className="font-mono">{o.public_id}</b>. Give this to a creator you already work with, so they can send you a deal here at a lower commission.</p></Section>
    <Section title="Account"><Link className="btn-plain" href="/account">Login, team, notifications and your data</Link></Section></>;
}
