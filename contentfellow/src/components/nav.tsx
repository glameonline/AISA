"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Bell as BellIcon, ChevronDown, CircleUserRound, Menu } from "lucide-react";
import { call } from "./client";
function Pop({ button, label, children, className = "" }: { button: ReactNode; label: string; children: (close: () => void) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null), path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("mousedown", f); addEventListener("keydown", f); return () => { removeEventListener("mousedown", f); removeEventListener("keydown", f); }; }, [open]);
  return <div ref={ref} className={`relative ${className}`}><button type="button" className="btn-quiet relative" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>{button}</button>{open && <div className="card absolute right-0 z-40 mt-1 max-h-[75dvh] w-72 max-w-[calc(100vw-7rem)] overflow-y-auto p-2 shadow-lg">{children(() => setOpen(false))}</div>}</div>;
}
const item = "block w-full rounded-lg px-3 py-2.5 text-left hover:bg-soft";
export function MobileMenu({ links }: { links: string[][] }) { return <Pop className="lg:hidden" label="Menu" button={<Menu size={22} />}>{() => links.map(([h, l]) => <Link key={h} href={h} className={item}>{l}</Link>)}</Pop>; }
export function AccountMenu({ a }: { a: { name: string; org: string | null; orgId: string | null; orgs: { id: string; name: string; kind: string }[]; home: string; staff: boolean } }) {
  const router = useRouter(), go = async (path: string, body: object) => { const r = await call(path, body); router.push(r.next); router.refresh(); };
  const KIND: Record<string, string> = { brand: "Brand", agency: "Agency", creator: "Creator", network: "Creator team" };
  return <Pop label={`${a.org ?? a.name}: account menu`} button={<><CircleUserRound size={22} aria-hidden className="sm:hidden" /><span className="hidden max-w-32 truncate sm:inline">{a.org ?? a.name}</span><ChevronDown size={16} aria-hidden className="hidden sm:block" /></>}>{() => <>
    <Link href={a.home} className={item}>My dashboard</Link><Link href="/messages" className={item}>Messages</Link><Link href="/account" className={item}>Account and security</Link>{a.staff && <Link href="/admin" className={item}>Admin Studio</Link>}
    <div className="my-1 border-t border-line pt-1">{a.orgs.length > 1 && <p className="px-3 pt-1 text-sm text-muted">Switch to</p>}{a.orgs.filter((o) => o.id !== a.orgId).map((o) => <button key={o.id} className={item} onClick={() => go("/api/orgs", { action: "switch", orgId: o.id })}>{o.name} <span className="text-sm text-muted">{KIND[o.kind]}</span></button>)}<Link href="/switch?add=1" className={item}>Add another account</Link></div>
    <button className={`${item} border-t border-line`} onClick={() => go("/api/auth/logout", {})}>Log out</button></>}</Pop>;
}
interface Note { id: string; title: string; body: string; link: string | null; read_at: string | null; priority: string; created_at: string }
export function Bell() {
  const [d, setD] = useState<{ items: Note[]; unread: number }>({ items: [], unread: 0 });
  const load = useCallback(() => { if (document.visibilityState === "visible") call("/api/notifications").then(setD).catch(() => {}); }, []);
  useEffect(() => { load(); const t = setInterval(load, 45_000); return () => clearInterval(t); }, [load]);
  const read = async (id?: string) => { await call("/api/notifications", { action: "read", id }).catch(() => {}); load(); };
  return <Pop label={d.unread ? `Notifications, ${d.unread} unread` : "Notifications"} button={<><BellIcon size={20} />{d.unread > 0 && <span className="absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1 text-xs font-bold">{d.unread}</span>}</>}>{(close) => d.items.length ? <><button className="link px-3 py-1 text-sm" onClick={() => read()}>Mark all as read</button>{d.items.map((n) => <Link key={n.id} href={n.link ?? "/account"} className={`${item} ${n.read_at ? "" : "bg-orange-soft"}`} onClick={() => { void read(n.id); close(); }}><span className="block text-[0.95rem] font-medium">{n.title}</span>{n.body && <span className="line-clamp-2 block text-sm text-muted">{n.body}</span>}</Link>)}</> : <p className="px-3 py-4 text-muted">No notifications yet.</p>}</Pop>;
}
export function SideNav({ items, label }: { items: [string, string, number?][]; label: string }) {
  const path = usePathname(), on = (h: string) => (h === items[0][0] ? path === h : path === h || path.startsWith(h + "/"));
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const a = ref.current?.querySelector<HTMLElement>("[aria-current]"); if (a && ref.current) ref.current.scrollLeft = a.offsetLeft - 40; }, [path]);
  return <nav ref={ref} aria-label={label} className="no-print sticky top-16 z-20 flex gap-1 overflow-x-auto border-b border-line bg-white px-3 py-2 lg:top-20 lg:block lg:w-56 lg:shrink-0 lg:space-y-0.5 lg:self-start lg:border-0 lg:p-0">{items.map(([h, l, n]) => <Link key={h} href={h} aria-current={on(h) ? "page" : undefined} className="flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 font-medium whitespace-nowrap hover:bg-soft aria-[current]:bg-orange-soft aria-[current]:text-orange-ink">{l}{!!n && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1.5 text-xs font-bold text-ink">{n}</span>}</Link>)}</nav>;
}
