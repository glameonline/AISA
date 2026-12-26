import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site";
import { sys } from "@/lib/db";
export const metadata: Metadata = { title: "Help Centre", description: "Help with accounts, offers, payments, payouts and staying safe on ContentFellow.", alternates: { canonical: "/help" } };
export default async function Page() { const r = await sys`select slug, title, description from content_pages where section = 'help' and published order by title`; return <Shell><div className="mx-auto max-w-4xl"><h1>Help centre</h1><ul className="mt-6 grid gap-3 sm:grid-cols-2">{r.map((p) => <li key={p.slug}><Link className="card block h-full p-5 hover:border-ink" href={`/help/${p.slug}`}><h2 className="text-lg!">{p.title}</h2><p className="mt-1 text-muted">{p.description}</p></Link></li>)}</ul><p className="mt-8">Still stuck? <Link className="link" href="/contact">Contact us</Link></p></div></Shell>; }
