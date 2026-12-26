export const dynamic = "force-dynamic";
import { env, isDemo } from "@/lib/env";
const PRIVATE = ["/brand", "/admin", "/creator/sponsorships", "/creator/deals", "/creator/channels", "/creator/packages", "/creator/media-kit", "/creator/campaigns", "/creator/analytics", "/creator/earnings", "/creator/settings", "/deals/", "/bookings/", "/messages", "/account", "/sandbox/", "/switch", "/verify", "/reset", "/list/", "/api/"];
export function GET() {
  const body = isDemo ? "# Demo: every page also carries a noindex header.\nUser-agent: *\nDisallow: /api/\n" : `User-agent: *\n${PRIVATE.map((p) => `Disallow: ${p}`).join("\n")}\nDisallow: /marketplace?\nAllow: /\n\nSitemap: ${env.APP_URL}/sitemap.xml\n`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
