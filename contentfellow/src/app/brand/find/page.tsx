import Link from "next/link";
import { needBrand } from "@/lib/session";
import { asUser } from "@/lib/db";
import { mapConfig, topicList } from "@/lib/ui-data";
import { Finder } from "@/components/finder";
import { PageHead, Section } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { isDemo } from "@/lib/env";
export const metadata = { title: "Find creators" };
export default async function Page() {
  const v = await needBrand("/brand/find"), who = { userId: v.userId, orgId: v.org.id };
  const [biz, saved] = await Promise.all([asUser(who, (sql) => sql`select id, name, city, country_code, st_y(geog::geometry) as lat, st_x(geog::geometry) as lon, profile from businesses where org_id = ${v.org.id} order by created_at limit 12`), asUser(who, (sql) => sql`select id, name, query from saved_searches order by created_at desc limit 20`)]);
  return <><PageHead title="Find creators" action={<Link className="btn-plain" href="/marketplace">Open the full map</Link>} />
    {!!biz.length && <Section title="Near your businesses"><ul className="flex flex-wrap gap-2">{biz.filter((b) => b.lat != null).map((b) => <li key={b.id}><Link className="chip" href={`/marketplace?${new URLSearchParams({ lat: b.lat, lon: b.lon, label: b.name, miles: "25", biz: "1", ...(b.country_code ? { country: b.country_code } : {}), ...(b.profile?.niches?.[0] ? { niches: b.profile.niches[0] } : {}) })}`}>{b.name}{b.city && `, ${b.city}`}</Link></li>)}</ul></Section>}
    <Section title="New search"><Finder config={mapConfig()} topics={await topicList()} demo={isDemo} /></Section>
    {!!saved.length && <Section title="Saved searches"><ul className="divide-y divide-line rounded-2xl border border-line">{saved.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5"><Link className="link" href={`/marketplace?${new URLSearchParams(s.query)}`}>{s.name}</Link><ActionButton to="/api/saved" body={{ action: "delete-search", id: s.id }} className="btn-quiet btn-sm">Remove</ActionButton></li>)}</ul></Section>}</>;
}
