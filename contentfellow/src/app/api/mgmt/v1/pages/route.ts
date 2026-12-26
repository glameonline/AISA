import { z } from "zod";
import { mgmt } from "@/lib/mgmt";
import { sys } from "@/lib/db";
import { forbidden } from "@/lib/errors";
const page = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,80}$/), section: z.enum(["guide", "help"]), title: z.string().min(5).max(120), description: z.string().min(20).max(300), answer: z.string().max(600).default(""), body: z.string().max(40_000) });
export const GET = mgmt("content:write", async () => ({ pages: await sys`select slug, section, title, description, published, updated_at from content_pages where section <> 'legal' order by section, slug` }));
/** Saves a draft. Publishing is a separate request that a person approves, and published pages cannot be edited in place. */
export const POST = mgmt("content:write", async ({ req }) => {
  const b = page.parse(await req.json());
  const r = await sys`insert into content_pages (slug, section, title, description, answer, body_md, published) values (${b.slug}, ${b.section}, ${b.title}, ${b.description}, ${b.answer}, ${b.body}, false)
    on conflict (slug) do update set title = excluded.title, description = excluded.description, answer = excluded.answer, body_md = excluded.body_md, updated_at = now() where not content_pages.published and content_pages.section <> 'legal'`;
  if (!r.count) throw forbidden("Published and legal pages can only be changed by a person in Admin.");
  return { slug: b.slug, published: false };
});
