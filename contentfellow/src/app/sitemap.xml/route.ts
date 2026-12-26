export const dynamic = "force-dynamic";
import { env, isDemo } from "@/lib/env";
import { SITEMAPS } from "@/lib/seo";
export function GET() { return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${isDemo ? "" : SITEMAPS.map((s) => `<sitemap><loc>${env.APP_URL}/sitemaps/${s}.xml</loc></sitemap>`).join("")}</sitemapindex>`, { headers: { "content-type": "application/xml", "cache-control": "public, max-age=3600" } }); }
