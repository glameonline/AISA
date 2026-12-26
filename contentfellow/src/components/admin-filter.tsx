import Link from "next/link";
export function Filter({ base, q, status, options }: { base: string; q?: string; status: string | null; options: [string, string][] }) {
  return <form action={base} className="mb-4 flex flex-wrap items-end gap-2">{q !== undefined && <label className="min-w-52"><span className="label">Search</span><input className="field" name="q" defaultValue={q} /></label>}<label><span className="label">Status</span><select className="field" name="status" defaultValue={status ?? ""}><option value="">All</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><button className="btn-plain">Show</button></form>;
}
export function Pages({ page, total, base, q, size = 50 }: { page: number; total: number; base: string; q: Record<string, string>; size?: number }) {
  const last = Math.max(1, Math.ceil(total / size)), to = (p: number) => `${base}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(p) })}`; if (last === 1) return null;
  return <nav className="mt-4 flex items-center gap-3" aria-label="Pages">{page > 1 && <Link className="btn-plain btn-sm" href={to(page - 1)}>Previous</Link>}<span className="text-muted">Page {page} of {last}</span>{page < last && <Link className="btn-plain btn-sm" href={to(page + 1)}>Next</Link>}</nav>;
}
