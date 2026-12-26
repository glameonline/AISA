import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { sys } from "@/lib/db";
import { absolute, orgLd } from "@/lib/jsonld";
import { Crumbs } from "./crumbs";
import { Shell } from "./site";
import { dateText, JsonLd, Markdown } from "./ui";
type S = "guide" | "help" | "legal";
const BASE: Record<S, [string, string]> = { guide: ["Guides", "/guides"], help: ["Help", "/help"], legal: ["Legal", "/legal"] };
const load = cache(async (section: S, slug: string) => (await sys`select * from content_pages where section = ${section} and slug = ${slug} and published`)[0]);
export async function contentMeta(s: S, slug: string): Promise<Metadata> { const p = await load(s, slug); return p ? { title: p.title, description: p.description, alternates: { canonical: `${BASE[s][1]}/${slug}` }, robots: s === "legal" ? { index: false, follow: true } : undefined, openGraph: { type: "article", title: p.title, description: p.description } } : { title: "Page not found", robots: { index: false } }; }
export async function ContentPage({ section: s, slug }: { section: S; slug: string }) {
  const p = await load(s, slug); if (!p) notFound(); const [name, base] = BASE[s], path = `${base}/${slug}`;
  const more = s === "guide" ? await sys`select slug, title from content_pages where section = 'guide' and published and slug <> ${slug} order by md5(slug || ${slug}) limit 4` : [];
  return <Shell>{s !== "legal" && <Crumbs items={[[name, base], [p.title, path]]} />}{s === "guide" && <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.description, dateModified: new Date(p.updated_at).toISOString(), mainEntityOfPage: absolute(path), author: orgLd(), publisher: orgLd() }} />}
    <article className="mx-auto max-w-2xl"><h1>{p.title}</h1>{p.answer && <p className="mt-4 text-lg leading-relaxed font-medium">{p.answer}</p>}<div className="mt-6"><Markdown text={p.body_md} /></div><p className="mt-8 text-sm text-muted">Updated {dateText(p.updated_at)}</p>
    {!!more.length && <nav className="mt-10 border-t border-line pt-6" aria-label="More guides"><h2 className="text-lg!">Read next</h2><ul className="mt-2 space-y-1.5">{more.map((m) => <li key={m.slug}><Link className="link" href={`/guides/${m.slug}`}>{m.title}</Link></li>)}</ul></nav>}</article></Shell>;
}
