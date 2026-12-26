import { siApplepodcasts, siFacebook, siInstagram, siPinterest, siSnapchat, siSpotify, siTiktok, siTwitch, siX, siYoutube } from "simple-icons";
import { Globe, Mail } from "lucide-react";
import { PLATFORM_LABEL, type Platform } from "@/lib/units";
const I: Partial<Record<Platform, { path: string; hex: string }>> = { youtube: siYoutube, instagram: { path: siInstagram.path, hex: "D62976" }, tiktok: siTiktok, facebook: siFacebook, twitch: siTwitch, x: siX, snapchat: { path: siSnapchat.path, hex: "1C1917" }, pinterest: siPinterest, spotify: { path: siSpotify.path, hex: "15803D" }, podcast: siApplepodcasts };
export function PlatformIcon({ p, size = 18, label = true }: { p: string; size?: number; label?: boolean }) {
  const name = PLATFORM_LABEL[p as Platform] ?? p, i = I[p as Platform], a = label ? { role: "img", "aria-label": name } : { "aria-hidden": true as const };
  if (i) return <svg width={size} height={size} viewBox="0 0 24 24" fill={`#${i.hex}`} className="shrink-0" {...a}>{label && <title>{name}</title>}<path d={i.path} /></svg>;
  if (p === "linkedin") return <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" {...a}>{label && <title>{name}</title>}<rect width="24" height="24" rx="4" fill="#0A66C2" /><text x="12" y="17.500" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="Arial" fill="#fff">in</text></svg>;
  const L = p === "newsletter" ? Mail : Globe;
  return <L width={size} height={size} className="shrink-0" {...a} />;
}
