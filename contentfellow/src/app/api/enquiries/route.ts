import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { publicId } from "@/lib/crypto";
import { notifyAdmin, syncSheet } from "@/lib/notify";
export const POST = api({ auth: "guest", limit: [5, 3600], body: z.object({ kind: z.enum(["business", "support", "ip_complaint", "managed_campaign"]).default("business"), name: z.string().trim().min(2, "Enter your name.").max(100), email: z.email("Enter a valid email address."), company: z.string().trim().max(120).default(""), message: z.string().trim().min(10, "Tell us a little more.").max(4000), website2: z.string().max(200).default("") }) }, async ({ body: b, v }) => {
  if (b.website2) return; // hidden field that only bots fill in
  await sys.begin(async (sql) => {
    const [e] = await sql`insert into enquiries (public_id, kind, name, email, company, message, user_id) values (${publicId("EN")}, ${b.kind}, ${b.name}, ${b.email}, ${b.company}, ${b.message}, ${v?.userId ?? null}) returning id`;
    await notifyAdmin({ category: "enquiry", priority: b.kind === "ip_complaint" ? "high" : "normal", title: `New enquiry${b.company ? ` from ${b.company}` : ""}`, body: b.message.slice(0, 160), link: "/admin/enquiries", dedupe: `enq:${e.id}`, sql });
    await syncSheet("Enquiries", e.id, sql);
  });
});
