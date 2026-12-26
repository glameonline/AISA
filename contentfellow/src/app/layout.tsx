import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { env, isDemo } from "@/lib/env";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL), title: { default: "ContentFellow: Influencer Marketing Marketplace", template: "%s | ContentFellow" },
  description: "An AI-powered global creator advertising marketplace connecting brands with the right creators, at the right location, within the right budget.",
  robots: isDemo ? { index: false, follow: false } : undefined, openGraph: { siteName: "ContentFellow", type: "website", locale: "en_GB" }, verification: env.GOOGLE_SITE_VERIFICATION ? { google: env.GOOGLE_SITE_VERIFICATION } : undefined,
};
export const viewport: Viewport = { themeColor: "#ffffff" };
export const dynamic = "force-dynamic"; // every page carries a per-request CSP nonce
export default function Root({ children }: { children: ReactNode }) { return <html lang="en-GB"><body>{children}</body></html>; }
