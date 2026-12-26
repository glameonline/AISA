import { notFound } from "next/navigation";
import { needStaff } from "@/lib/session";
import { sys } from "@/lib/db";
import { PageForm, type PageData } from "@/components/admin-forms";
import { PageHead } from "@/components/ui";
export const metadata = { title: "Edit page" };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) { await needStaff("content"); const { slug } = await params, [p] = slug === "new" ? [undefined] : await sys`select slug, section, title, description, answer, body_md, published from content_pages where slug = ${slug}`; if (!p && slug !== "new") notFound(); return <><PageHead title={p ? p.title : "New page"} /><PageForm p={p ? ({ ...p } as PageData) : undefined} /></>; }
