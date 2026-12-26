import Link from "next/link";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { Badge, PageHead, Section } from "@/components/ui";
export const metadata = { title: "Pages" };
export default async function Page() { await needStaff("content"); const r = await sys`select slug, section, title, published from content_pages order by section, title`; return <><PageHead title="Pages" action={<Link className="btn-primary" href="/admin/pages/new">New page</Link>} />{[["guide", "Guides"], ["help", "Help"], ["legal", "Legal"]].map(([k, l]) => <Section key={k} title={l}><ul className="divide-y divide-line">{r.filter((p) => p.section === k).map((p) => <li key={p.slug} className="flex justify-between gap-3 py-2"><Link className="link" href={`/admin/pages/${p.slug}`}>{p.title}</Link><Badge tone={p.published ? "ok" : "plain"}>{p.published ? "Published" : "Draft"}</Badge></li>)}</ul></Section>)}</>; }
