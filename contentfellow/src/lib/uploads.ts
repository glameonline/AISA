import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomToken, sha256 } from "./crypto";
import { asUser } from "./db";
import { env } from "./env";
import { bad, notFound } from "./errors";
import type { Viewer } from "./auth";

/** Type is decided from the bytes, never from the name or the browser. SVG and HTML are refused because they can run scripts. */
export function sniff(b: Uint8Array): string | null {
  const s = (o: number, ...x: number[]) => x.every((v, i) => b[o + i] === v);
  if (s(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (s(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (s(0, 0x52, 0x49, 0x46, 0x46) && s(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  if (s(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (s(4, 0x66, 0x74, 0x79, 0x70)) return "video/mp4";
  return null;
}
export const MAX_UPLOAD = 25_000_000;
export async function saveUpload(v: Viewer, file: File, isPublic: boolean) {
  if (file.size > MAX_UPLOAD) throw bad("Files can be up to 25 MB. Share a link for larger ones.");
  const b = new Uint8Array(await file.arrayBuffer()), mime = sniff(b);
  if (!mime) throw bad("Upload a JPG, PNG, WebP, PDF or MP4 file.");
  if (isPublic && !mime.startsWith("image/")) throw bad("Choose a JPG, PNG or WebP image.");
  const key = randomToken(24);
  await mkdir(env.UPLOAD_DIR, { recursive: true });
  await writeFile(join(env.UPLOAD_DIR, key), b, { mode: 0o600 });
  const name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 120) || "file";
  const [u] = await asUser({ userId: v.userId, orgId: v.org!.id }, (sql) => sql`insert into uploads (org_id, user_id, mime, bytes, sha256, storage_key, filename, is_public) values (${v.org!.id}, ${v.userId}, ${mime}, ${b.length}, ${sha256(Buffer.from(b))}, ${key}, ${name}, ${isPublic}) returning id, filename, mime`);
  return u;
}
export async function loadUpload(v: Viewer | null, id: string) {
  const [u] = await asUser(v ? { userId: v.userId, orgId: v.org?.id } : null, (sql) => sql`select * from uploads where id = ${id}`);
  if (!u) throw notFound("That file");
  return { ...u, body: await readFile(join(env.UPLOAD_DIR, u.storage_key)).catch(() => { throw notFound("That file"); }) } as { mime: string; filename: string; is_public: boolean; body: Buffer };
}
