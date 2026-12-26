import Link from "next/link";
import type { ReactNode } from "react";
import { getViewer } from "@/lib/session";
import { isCreator } from "@/lib/auth";
import { isDemo } from "@/lib/env";
import { AccountMenu, Bell, MobileMenu } from "./nav";
export const Logo = () => <Link href="/" className="flex min-w-0 items-center gap-1.5 text-base font-extrabold tracking-[-0.02em] min-[360px]:gap-2 min-[360px]:text-lg"><img src="/icon.svg" alt="" width={28} height={28} />ContentFellow</Link>;
export const DemoBar = () => isDemo ? <p className="bg-ink px-4 py-1.5 text-center text-sm text-white">Demo: everything here is fictional.</p> : null;
const LINKS = [["/marketplace", "Find creators"], ["/sponsorships", "Find sponsorships"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]];
export async function Header() {
  const v = await getViewer();
  const acc = v ? { name: v.name, org: v.org?.name ?? null, orgId: v.org?.id ?? null, orgs: v.orgs.map((o) => ({ id: o.id, name: o.name, kind: o.kind })), home: isCreator(v.org) ? "/creator" : "/brand", staff: !!v.staffRole } : null;
  return <><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a><DemoBar /><header className="sticky top-0 z-30 border-b border-line bg-white"><div className="mx-auto flex h-16 max-w-[100rem] items-center gap-2 px-3 sm:gap-6 sm:px-4 lg:px-6"><Logo />
    <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">{LINKS.map(([h, l]) => <Link key={h} href={h} className="rounded-lg px-3 py-2 text-[0.95rem] font-medium hover:bg-soft">{l}</Link>)}</nav>
    <div className="ml-auto flex items-center gap-1 sm:gap-2">{acc ? <><Bell /><AccountMenu a={acc} /></> : <><Link href="/login" className="btn-quiet hidden sm:inline-flex">Log in</Link><Link href="/register" className="btn-primary px-3! sm:px-4!">Join free</Link></>}<MobileMenu links={acc ? LINKS : [...LINKS, ["/login", "Log in"]]} /></div></div></header></>;
}
export function Footer() {
  const col = (t: string, ls: [string, string][]) => <div><h2 className="mb-2 text-base!">{t}</h2><ul className="space-y-1.5 text-[0.95rem]">{ls.map(([h, l]) => <li key={h}><Link href={h} className="hover:underline">{l}</Link></li>)}</ul></div>;
  return <footer className="mt-20 border-t border-line bg-soft"><div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
    {col("For businesses", [["/marketplace", "Find creators"], ["/creators/food-influencers", "Food creators"], ["/industries/restaurants", "Creators for restaurants"], ["/brand/planner", "Campaign planner"]])}
    {col("For creators", [["/sponsorships", "Find paid sponsorships"], ["/register?as=creator", "Create a creator profile"], ["/guides/how-much-to-charge-for-a-sponsorship", "What to charge"]])}
    {col("Learn", [["/guides", "Guides"], ["/help", "Help centre"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]])}
    {col("Company", [["/contact", "Contact us"], ["/legal/privacy", "Privacy"], ["/legal/terms", "Terms"], ["/legal/cookies", "Cookies"], ["/contact?topic=ip", "Report copyright or trade marks"]])}
  </div><p className="mx-auto max-w-6xl px-4 pb-8 text-sm text-muted">ContentFellow connects brands with creators, wherever they are.</p></footer>;
}
export const Shell = ({ children, wide }: { children: ReactNode; wide?: boolean }) => <><Header /><main id="main" className={wide ? "" : "mx-auto max-w-6xl px-4 py-8 lg:py-12"}>{children}</main>{!wide && <Footer />}</>;
