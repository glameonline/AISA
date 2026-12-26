import Link from "next/link";
import { crumbsLd } from "@/lib/jsonld";
import { JsonLd } from "./ui";
export function Crumbs({ items }: { items: [string, string][] }) { return <><JsonLd data={crumbsLd(items)} /><nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted"><ol className="flex flex-wrap gap-1.5">{items.map(([n, h], i) => <li key={h}>{i > 0 && <span aria-hidden className="mr-1.5">/</span>}{i < items.length - 1 ? <Link className="hover:underline" href={h}>{n}</Link> : <span aria-current="page">{n}</span>}</li>)}</ol></nav></>; }
