"use client";
// Copy this file into the contentfellow.com project. It has no dependencies besides React.
// The widget runs inside a frame from the app, so it cannot read the page around it and needs no API key.
import { useEffect, useRef } from "react";
export interface ContentFellowWidgetProps {
  widget: "search" | "creators" | "creator" | "sponsorships" | "categories" | "pricing" | "buttons";
  /** Where the marketplace app runs, for example https://app.contentfellow.com */
  app: string;
  niches?: string; country?: string; platforms?: string; count?: number; slug?: string; lat?: number; lon?: number; miles?: number; scope?: "radius" | "country" | "world";
  className?: string;
}
const TITLES = { search: "Find creators", creators: "Featured creators", creator: "Creator", sponsorships: "Sponsorships", categories: "Creator topics", pricing: "Pricing", buttons: "Join ContentFellow" };
export function ContentFellowWidget({ widget, app, className, ...settings }: ContentFellowWidgetProps) {
  const ref = useRef<HTMLIFrameElement>(null), origin = new URL(app).origin, url = new URL(`/embed/${widget}`, origin);
  for (const [k, v] of Object.entries(settings)) if (v !== undefined) url.searchParams.set(k, String(v));
  useEffect(() => {
    const fit = (e: MessageEvent) => { if (e.origin === origin && e.source === ref.current?.contentWindow && e.data?.type === "contentfellow:height") ref.current!.style.height = `${Math.min(4000, Math.max(60, Number(e.data.height) || 0))}px`; };
    addEventListener("message", fit); return () => removeEventListener("message", fit);
  }, [origin]);
  return <iframe ref={ref} className={className} src={url.href} title={TITLES[widget]} loading="lazy" style={{ width: "100%", border: 0, display: "block", height: widget === "search" ? 620 : 240 }} />;
}
/** Plain links to the app, for the site menu. */
export const contentFellowLinks = (app: string) => ({ login: `${app}/login`, joinBrand: `${app}/register?as=brand`, joinCreator: `${app}/register?as=creator`, marketplace: `${app}/marketplace`, sponsorships: `${app}/sponsorships`, brandStudio: `${app}/brand`, creatorStudio: `${app}/creator` });
