import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Studio } from "@/components/studio";
import { Shell } from "@/components/site";
import { getViewer } from "@/lib/session";
import { can } from "@/lib/auth";
import { sys } from "@/lib/db";
import { isDemo } from "@/lib/env";
export const metadata: Metadata = { title: { default: "Admin Studio", template: "%s, Admin" }, robots: { index: false, follow: false } };
export default async function L({ children }: { children: ReactNode }) {
  const v = await getViewer(); if (!can(v, "users.read")) return <Shell>{children}</Shell>;
  const [n] = await sys`select (select count(*)::int from creators where status = 'pending' and is_demo = ${isDemo}) as creators, (select count(*)::int from campaigns where status = 'pending' and is_demo = ${isDemo}) as campaigns, (select count(*)::int from orgs where verification = 'pending' and is_demo = ${isDemo}) + (select count(*)::int from creators where verification = 'pending' and is_demo = ${isDemo}) as ver, (select count(*)::int from disputes where status in ('open','proposed')) as disputes, (select count(*)::int from enquiries where status = 'open') as enq, (select count(*)::int from reports where status = 'open') as rep, (select count(*)::int from mgmt_changes where status = 'awaiting_approval') as chg, (select count(*)::int from notifications where audience = 'admin' and read_at is null) as notes`;
  const all: [string, string, string, number?][] = [["users.read", "/admin", "Overview"], ["users.read", "/admin/notifications", "Notifications", n.notes], ["users.read", "/admin/creators", "Creators", n.creators], ["users.read", "/admin/brands", "Brands"], ["moderate", "/admin/campaigns", "Campaigns", n.campaigns], ["moderate", "/admin/verification", "Verification", n.ver], ["moderate", "/admin/moderation", "Reports", n.rep], ["finance.read", "/admin/bookings", "Bookings"], ["finance.read", "/admin/finance", "Money"], ["finance.propose", "/admin/disputes", "Disputes and refunds", n.disputes], ["support", "/admin/enquiries", "Enquiries", n.enq], ["content", "/admin/pages", "Pages"], ["*", "/admin/settings", "Prices and features"], ["*", "/admin/categories", "Categories"], ["*", "/admin/imports", "Import creators"], ["users.read", "/admin/integrations", "Integrations and jobs"], ["*", "/admin/changes", "Muse requests", n.chg], ["*", "/admin/privacy", "Privacy requests"], ["*", "/admin/security", "Security and staff"]];
  return <Studio label="Admin Studio" items={all.filter(([p]) => can(v, p)).map(([, h, l, c]) => [h, l, c])}>{children}</Studio>;
}
