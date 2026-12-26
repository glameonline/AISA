import Link from "next/link";
import type { ReactNode } from "react";
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="rounded-2xl bg-soft px-6 py-10 text-center"><p className="font-semibold">{title}</p>{children && <div className="mx-auto mt-1 max-w-md text-muted">{children}</div>}{action && <div className="mt-4 flex justify-center gap-2">{action}</div>}</div>;
}
export function Stat({ label, value, note, href }: { label: string; value: ReactNode; note?: ReactNode; href?: string }) {
  const c = <><p className="text-sm text-muted">{label}</p><p className="mt-0.5 text-2xl font-bold tabular-nums">{value}</p>{note && <p className="mt-0.5 text-sm text-muted">{note}</p>}</>;
  return href ? <Link href={href} className="card block p-4 hover:border-ink/40">{c}</Link> : <div className="card p-4">{c}</div>;
}
export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1>{title}</h1>{children && <p className="mt-1 max-w-[65ch] text-muted">{children}</p>}</div>{action}</div>;
}
export function Section({ title, children, action, id }: { title: string; children: ReactNode; action?: ReactNode; id?: string }) {
  return <section className="mt-8 first:mt-0" id={id}><div className="mb-3 flex items-center justify-between gap-3"><h2>{title}</h2>{action}</div>{children}</section>;
}
const TONE: Record<string, string> = { ok: "bg-green-50 text-ok", warn: "bg-orange-soft text-orange-ink", bad: "bg-red-50 text-bad", info: "bg-blue-50 text-biz", plain: "bg-soft text-ink" };
export function Badge({ tone = "plain", children }: { tone?: keyof typeof TONE | string; children: ReactNode }) { return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap ${TONE[tone] ?? TONE.plain}`}>{children}</span>; }
export function Notice({ tone = "info", children }: { tone?: string; children: ReactNode }) { return <div role="status" className={`rounded-xl px-4 py-3 text-[0.95rem] ${TONE[tone]}`}>{children}</div>; }
export const SOURCE_LABEL: Record<string, string> = { verified_api: "Verified by platform", public: "Public figure", self_reported: "Reported by creator", estimated: "Estimate", missing: "Not provided" };
export const dateText = (d: string | Date | null | undefined) => (d ? new Date(typeof d === "string" && d.length === 10 ? d + "T12:00:00Z" : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
export const timeText = (d: string | Date) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
/** Safe subset of Markdown: headings, lists, links, bold. Everything else is shown as text, never as HTML. */
export function Markdown({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] => s.split(/(\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\)|\*\*[^*]+\*\*)/g).map((p, i) => { const l = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/); return l ? <a key={i} href={l[2]}>{l[1]}</a> : p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : p; });
  return <div className="prose-cf">{text.trim().replace(/^(#{2,3} .+)\n(?!\n)/gm, "$1\n\n").replace(/^(?!- |\d+\. |#)(.+)\n(?=(- |1\. ))/gm, "$1\n\n").split(/\n{2,}/).map((b, i) => {
    if (b.startsWith("### ")) return <h3 key={i}>{b.slice(4)}</h3>;
    if (b.startsWith("## ")) return <h2 key={i}>{b.slice(3)}</h2>;
    const ls = b.split("\n");
    if (ls.every((l) => l.startsWith("- "))) return <ul key={i}>{ls.map((l, k) => <li key={k}>{inline(l.slice(2))}</li>)}</ul>;
    if (ls.every((l) => /^\d+\. /.test(l))) return <ol key={i}>{ls.map((l, k) => <li key={k}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
    return <p key={i}>{inline(b.replace(/\n/g, " "))}</p>;
  })}</div>;
}
export function JsonLd({ data, nonce }: { data: object; nonce?: string }) { return <script type="application/ld+json" nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />; }
