// npm run restore -- <backup without its ending> --check                 restores into a throwaway database, compares it, deletes it
// npm run restore -- <backup without its ending> --into new_db [--files dir]  restores into a NEW database. It never overwrites one.
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import postgres from "postgres";
import { OWNER_URL } from "./migrate";
import { counts, pgEnv } from "./backup";
import { backupKey, decryptStream } from "./backup-format";
async function feed(file: string, cmd: string, args: string[], env: NodeJS.ProcessEnv) {
  const p = spawn(cmd, args, { env, stdio: ["pipe", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += d; });
  const code = new Promise<number>((ok, no) => { p.on("close", (c) => ok(c ?? 1)); p.on("error", no); });
  try { await pipeline(createReadStream(file), decryptStream(backupKey()), p.stdin); } catch (e) { p.kill(); throw e; }
  if (await code) throw new Error(`${cmd} failed: ${err.trim().slice(0, 1000)}`);
}
export async function restore(base: string, into: string, files?: string) {
  if (!/^[a-z0-9_]{1,60}$/.test(into)) throw new Error("Use a simple database name: small letters, numbers and _.");
  const info = JSON.parse(await readFile(`${base}.json`, "utf8")) as { rows: Record<string, number>; sha256: { db: string } }, h = createHash("sha256"); for await (const c of createReadStream(`${base}.db.enc`)) h.update(c);
  if (h.digest("hex") !== info.sha256.db) throw new Error("The backup file has changed since it was made.");
  const u = new URL(OWNER_URL); u.pathname = "/postgres"; const admin = postgres(u.href, { max: 1, onnotice: () => {} });
  try { if ((await admin`select 1 from pg_database where datname = ${into}`).length) throw new Error(`Database ${into} already exists. Choose a new name.`); await admin.unsafe(`create database "${into}"`); } finally { await admin.end(); }
  u.pathname = "/" + into; const pg = pgEnv(u.href);
  await feed(`${base}.db.enc`, "pg_restore", [...pg.args, "-d", into, "--exit-on-error", "--no-owner"], pg.env);
  if (files) { await mkdir(files, { recursive: true }); if ((await readdir(files)).length) throw new Error("The files folder must be empty."); await feed(`${base}.files.enc`, "tar", ["-C", resolve(files), "-xf", "-"], process.env); }
  const now = await counts(u.href), diff = Object.keys(info.rows).filter((t) => now[t] < info.rows[t]); // rows may be added while the backup runs, never lost
  if (diff.length) throw new Error(`Rows are missing after the restore: ${diff.join(", ")}`);
  return now;
}
if (process.argv[1]?.endsWith("restore.ts")) {
  const a = process.argv.slice(2), base = a[0]?.replace(/\.(db\.enc|files\.enc|json)$/, ""), at = (k: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined), check = a.includes("--check"), into = check ? `cf_restore_check_${Date.now()}` : at("--into");
  if (!base || !into) { console.error("Usage: npm run restore -- .backups/contentfellow-… --check   or   --into new_database [--files folder]"); process.exit(1); }
  const t = Date.now();
  try { console.log("Restored and counted:", await restore(base, into, at("--files")), `${((Date.now() - t) / 1000).toFixed(1)} s`); }
  catch (e) { console.error((e as Error).message); process.exitCode = 1; }
  finally { if (check) { const u = new URL(OWNER_URL); u.pathname = "/postgres"; const s = postgres(u.href, { max: 1, onnotice: () => {} }); await s.unsafe(`drop database if exists "${into}" with (force)`); await s.end(); } }
}
