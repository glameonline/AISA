import { env } from "./env";
const url = (p: string) => new URL(p, env.APP_URL).href;
export const orgLd = () => ({ "@type": "Organization", "@id": url("/#org"), name: "ContentFellow", url: env.MARKETING_URL, logo: url("/icon.svg"), sameAs: ["https://www.instagram.com/content__fellow/"] });
export const siteLd = () => ({ "@context": "https://schema.org", "@graph": [orgLd(), { "@type": "WebSite", "@id": url("/#site"), url: url("/"), name: "ContentFellow", publisher: { "@id": url("/#org") }, inLanguage: "en-GB" }, { "@type": "Service", name: "Creator advertising marketplace", serviceType: "Influencer marketing marketplace", provider: { "@id": url("/#org") }, areaServed: "Worldwide" }] });
export const crumbsLd = (items: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(p) })) });
export const listLd = (name: string, items: { name: string; path: string }[]) => ({ "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: items.length, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, url: url(x.path) })) });
export const absolute = url;
