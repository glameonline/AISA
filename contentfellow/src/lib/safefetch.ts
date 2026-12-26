// Fetches a customer's website without letting them reach our own network (SSRF).
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { bad } from "./errors";

const blocked = new BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked.addSubnet(a, p, "ipv4");
for (const [a, p] of [["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) blocked.addSubnet(a, p, "ipv6");
export function isPublicIp(ip: string): boolean {
  const v = isIP(ip);
  if (!v) return false;
  const mapped = ip.toLowerCase().match(/^::ffff:(.+)$/);
  if (mapped) return isIP(mapped[1]) === 4 ? isPublicIp(mapped[1]) : false;
  return !blocked.check(ip, v === 4 ? "ipv4" : "ipv6");
}
type Resolver = (host: string) => Promise<string[]>;
const dns: Resolver = async (h) => (await lookup(h, { all: true })).map((a) => a.address);

export async function assertPublicUrl(raw: string, resolve: Resolver = dns) {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { throw bad("That website address does not look right."); }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || (u.port && !["80", "443"].includes(u.port))) throw bad("That website address cannot be used.", "blocked_url");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : await resolve(host).catch(() => { throw bad("We could not find that website."); });
  if (!ips.length || !ips.every(isPublicIp)) throw bad("That website address cannot be used.", "blocked_url");
  return { url: u, ip: ips[0] };
}
const MAX = 400_000;
export async function fetchPublicPage(raw: string, resolve: Resolver = dns, hops = 0): Promise<string> {
  if (hops > 3) throw bad("That website redirects too many times.");
  const { url, ip } = await assertPublicUrl(raw, resolve);
  const res = await new Promise<{ status: number; location?: string; type: string; body: string }>((ok, no) => {
    // Connect to the address we checked, not to whatever a second lookup might return (DNS rebinding).
    const req = (url.protocol === "https:" ? https : http).get(url, { timeout: 6000, headers: { "user-agent": "marketplace-app/1.0", accept: "text/html" }, lookup: (_h, o, cb) => { const f = isIP(ip) as 4 | 6; if ((o as { all?: boolean }).all) (cb as any)(null, [{ address: ip, family: f }]); else (cb as any)(null, ip, f); } }, (r) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      let body = "";
      r.setEncoding("utf8");
      r.on("data", (d) => { body += d; if (body.length > MAX) { r.destroy(); ok({ status: r.statusCode!, type: r.headers["content-type"] ?? "", body: body.slice(0, MAX) }); } });
      r.on("end", () => ok({ status: r.statusCode!, location: r.headers.location, type: r.headers["content-type"] ?? "", body }));
      r.on("error", no);
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", no);
  }).catch(() => { throw bad("We could not open that website. You can describe your business instead."); });
  if (res.status >= 300 && res.status < 400 && res.location) return fetchPublicPage(new URL(res.location, url).href, resolve, hops + 1);
  if (res.status !== 200 || !res.type.includes("html")) throw bad("We could not read that website. You can describe your business instead.");
  return htmlToText(res.body);
}
export function htmlToText(html: string) {
  const desc = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)/i)?.[1] ?? "";
  const title = html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "";
  const body = html.replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ");
  return `${title}. ${desc}. ${body}`.replace(/\s+/g, " ").trim().slice(0, 8000);
}
