import { api } from "@/lib/http";
import { loadUpload } from "@/lib/uploads";
export const GET = api({ auth: "guest" }, async ({ params, v }) => {
  const u = await loadUpload(v, params.id), inline = u.mime.startsWith("image/");
  return new Response(new Uint8Array(u.body), { headers: { "content-type": u.mime, "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(u.filename)}`, "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'", "cache-control": u.is_public ? "public, max-age=86400" : "private, no-store" } });
});
