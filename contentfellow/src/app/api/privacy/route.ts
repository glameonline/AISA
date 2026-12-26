import { z } from "zod";
import { api } from "@/lib/http";
import { sys } from "@/lib/db";
import { exportUser } from "@/lib/privacy";
import { notifyAdmin } from "@/lib/notify";
import { audit } from "@/lib/audit";
export const GET = api({ auth: "user", stepup: true, limit: [5, 3600] }, async ({ v }) => {
  const data = await exportUser(v.userId);
  await sys`insert into privacy_requests (user_id, kind, status, done_at) values (${v.userId}, 'export', 'done', now())`;
  await audit("user", v.userId, "privacy.export", v.userId);
  return new Response(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-contentfellow-data.json"' } });
});
export const POST = api({ auth: "user", stepup: true, limit: [5, 3600], body: z.object({ kind: z.enum(["delete", "correct"]), note: z.string().trim().max(1000).default("") }) }, async ({ v, body }) => {
  await sys`insert into privacy_requests (user_id, kind, note) values (${v.userId}, ${body.kind}, ${body.note})`;
  await audit("user", v.userId, `privacy.${body.kind}_requested`, v.userId);
  await notifyAdmin({ category: "privacy_request", priority: "high", title: `Privacy request: ${body.kind}`, body: v.publicId, link: "/admin/privacy" });
});
