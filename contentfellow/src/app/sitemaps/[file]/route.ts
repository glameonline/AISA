import { env } from "@/lib/env";
import { SITEMAPS, sitemapPaths } from "@/lib/seo";
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const part = (await params).file.replace(/\.xml$/, ""); if (!SITEMAPS.includes(part)) return new Response("Not found", { status: 404 });
  const urls = (await sitemapPaths(part)).map((u) => `<url><loc>${env.APP_URL}${u.path}</loc>${u.at ? `<lastmod>${new Date(u.at).toISOString()}</lastmod>` : ""}</url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { "content-type": "application/xml", "cache-control": "public, max-age=3600" } });
}
