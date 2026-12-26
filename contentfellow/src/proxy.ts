import { NextResponse, type NextRequest } from "next/server";

const demo = (process.env.APP_MODE || "demo") === "demo";
const https = (process.env.APP_URL ?? "").startsWith("https://");
const google = process.env.MAP_RENDERER === "google";
const styleOrigin = (() => { try { return new URL(process.env.MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron").origin; } catch { return ""; } })();
const PRIVATE = /^\/(brand|admin|deals|bookings|messages|account|sandbox|switch|login|register|verify|forgot|reset|api|embed|list)(\/|$)|^\/creator($|\/(sponsorships|deals|channels|packages|media-kit|campaigns|analytics|earnings|settings)(\/|$))/;

export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64"), path = req.nextUrl.pathname, embed = path.startsWith("/embed/");
  const dev = process.env.NODE_ENV === "development";
  const g = google ? " https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com" : "";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}${g}`, `style-src 'self' 'unsafe-inline'${google ? " https://fonts.googleapis.com" : ""}`,
    `img-src 'self' data: blob: ${styleOrigin}${g}`, `font-src 'self' data:${google ? " https://fonts.gstatic.com" : ""}`, `connect-src 'self' ${styleOrigin}${g}${dev ? " ws:" : ""}`, "worker-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'self' https://checkout.stripe.com https://connect.stripe.com",
    embed ? `frame-ancestors ${process.env.EMBED_ORIGINS || "'self' https://contentfellow.com https://www.contentfellow.com"}` : "frame-ancestors 'none'", ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const h = new Headers(req.headers);
  h.set("x-nonce", nonce); h.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers: h } });
  res.headers.set("content-security-policy", csp);
  res.headers.set("x-content-type-options", "nosniff");
  res.headers.set("referrer-policy", "strict-origin-when-cross-origin");
  res.headers.set("permissions-policy", "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)");
  res.headers.set("cross-origin-opener-policy", "same-origin");
  if (!embed) res.headers.set("x-frame-options", "DENY");
  if (https) res.headers.set("strict-transport-security", "max-age=63072000; includeSubDomains");
  if (demo || PRIVATE.test(path)) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|maplibre-gl-worker.mjs|widget.js|geo/).*)"] };
