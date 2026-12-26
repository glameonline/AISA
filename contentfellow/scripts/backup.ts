// npm run backup                 encrypted copy of the database and uploaded files in BACKUP_DIR (default .backups)
// npm run backup -- --keep 30    also deletes this script's own files older than 30 days
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import postgres from "postgres";
import { OWNER_URL } from "./migrate";
import { backupKey, encryptStream } from "./backup-format";
/** The password goes through the environment, never the command line, where other users could read it. */
export const pgEnv = (url: string) => { const u = new URL(url); return { env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password), PGSSLMODE: u.searchParams.get("sslmode") ?? (["localhost", "127.0.0.1"].includes(u.hostname) ? "prefer" : "require") }, args: ["-h", u.hostname, "-p", u.port || "5432", "-U", decodeURIComponent(u.username)], db: decodeURIComponent(u.pathname.slice(1)) }; };
export const COUNTED = ["users", "orgs", "creators", "campaigns", "bookings", "payments", "messages", "audit_log", "places", "schema_migrations"];
export async function counts(url: string) { const sql = postgres(url, { max: 1 }); try { const o: Record<string, number> = {}; for (const t of COUNTED) o[t] = (await sql`select count(*)::int as n from ${sql(t)}`)[0].n; return o; } finally { await sql.end(); } }
const hash = async (f: string) => { const h = createHash("sha256"); for await (const c of createReadStream(f)) h.update(c); return h.digest("hex"); };
async function save(cmd: string, args: string[], env: NodeJS.ProcessEnv, out: string) {
  const p = spawn(cmd, args, { env, stdio: ["ignore", "pipe", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += d; });
  const code = new Promise<number>((ok, no) => { p.on("close", (c) => ok(c ?? 1)); p.on("error", no); });
  await pipeline(p.stdout, encryptStream(backupKey()), createWriteStream(out + ".part", { mode: 0o600 }));
  if (await code) { await rm(out + ".part", { force: true }); throw new Error(`${cmd} failed: ${err.trim()}`); }
  await rename(out + ".part", out);
}
export async function backup(url = OWNER_URL, dir = process.env.BACKUP_DIR ?? ".backups", uploads = process.env.UPLOAD_DIR ?? ".uploads") {
  backupKey(); await mkdir(dir, { recursive: true, mode: 0o700 });
  const name = `contentfellow-${new Date().toISOString().replace(/[:.]/g, "-")}`, base = join(dir, name), pg = pgEnv(url), before = await counts(url);
  await save("pg_dump", [...pg.args, "-Fc", "-Z", "6", "-d", pg.db], pg.env, `${base}.db.enc`);
  await mkdir(uploads, { recursive: true }); await save("tar", ["-C", resolve(uploads), "-cf", "-", "."], process.env, `${base}.files.enc`);
  await writeFile(`${base}.json`, JSON.stringify({ at: new Date().toISOString(), rows: before, sha256: { db: await hash(`${base}.db.enc`), files: await hash(`${base}.files.enc`) } }, null, 2), { mode: 0o600 });
  return base;
}
export async function prune(dir: string, days: number) { let n = 0; for (const f of await readdir(dir)) if (/^contentfellow-\d{4}-.*\.(db\.enc|files\.enc|json)$/.test(f) && Date.now() - (await stat(join(dir, f))).mtimeMs > days * 86_400_000) { await rm(join(dir, f)); n++; } return n; }
if (process.argv[1]?.endsWith("backup.ts")) {
  const k = process.argv.indexOf("--keep"), t = Date.now(), base = await backup(); console.log(`Backup written: ${base}.* in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  if (k > 0 && Number(process.argv[k + 1]) >= 1) console.log(`Old files removed: ${await prune(process.env.BACKUP_DIR ?? ".backups", Number(process.argv[k + 1]))}`);
}
