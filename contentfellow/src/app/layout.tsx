import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { env, isDemo } from "@/lib/env";
import localFont from "next/font/local";
import "./globals.css";
/** optional: a visitor on a slow connection keeps the system font for that page, so text never moves while they read. */
const archivo = localFont({ src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2", weight: "100 900", display: "optional", variable: "--font-archivo", adjustFontFallback: "Arial" });
export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL), title: { default: "ContentFellow: Influencer Marketing Marketplace", template: "%s | ContentFellow" },
  description: "An AI-powered global creator advertising marketplace connecting brands with the right creators, at the right location, within the right budget.",
  robots: isDemo ? { index: false, follow: false } : undefined, openGraph: { siteName: "ContentFellow", type: "website", locale: "en_GB" }, verification: env.GOOGLE_SITE_VERIFICATION ? { google: env.GOOGLE_SITE_VERIFICATION } : undefined,
};
export const viewport: Viewport = { themeColor: "#ffffff" };
export const dynamic = "force-dynamic"; // every page carries a per-request CSP nonce
export default function Root({ children }: { children: ReactNode }) { return <html lang="en-GB" className={archivo.variable}><body>{children}</body></html>; }
