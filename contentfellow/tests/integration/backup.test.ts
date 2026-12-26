import { afterAll, expect, test } from "vitest";
import postgres from "postgres";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os"; import { join } from "node:path";
import { backup } from "../../scripts/backup"; import { restore } from "../../scripts/restore";
import { urls } from "../support/db"; import { liveCreator, signUp } from "../support/client";
const NAME = "cf_test_restored", drop = async () => { const s = postgres(urls("postgres").OWNER_DATABASE_URL, { max: 1, onnotice: () => {} }); await s.unsafe(`drop database if exists "${NAME}" with (force)`); await s.end(); }; let dir = "";
afterAll(async () => { await drop(); if (dir) await rm(dir, { recursive: true }); });
test("[AT-52] an encrypted backup restores completely, with its security rules, and refuses a wrong key or damage", async () => {
  process.env.BACKUP_KEY = Buffer.alloc(32, 7).toString("base64"); dir = await mkdtemp(join(tmpdir(), "cf-backup-")); const up = join(dir, "up"), c = await liveCreator("Backup Person"), b = await signUp("brand", "Backup Brand"); await drop();
  const { mkdir } = await import("node:fs/promises"); await mkdir(up); await writeFile(join(up, "photo"), "file body"); const base = await backup(urls("cf_test_integration").OWNER_DATABASE_URL, dir, up);
  const raw = await readFile(`${base}.db.enc`); expect(raw.includes("Backup Person") || raw.includes("PGDMP")).toBe(false);
  await restore(base, NAME, join(dir, "back")); expect(await readFile(join(dir, "back", "photo"), "utf8")).toBe("file body"); await expect(restore(base, NAME)).rejects.toThrow("already exists");
  const app = postgres(urls(NAME).APP_DATABASE_URL, { max: 1 }), see = (u: string, o: string) => app.begin(async (s) => { await s`select set_config('app.user_id', ${u}, true), set_config('app.org_id', ${o}, true)`; return (await s`select 1 from creator_private where creator_id = ${c.creatorId}`).length; });
  try { expect(await see(c.userId, c.orgId)).toBe(1); expect(await see(b.userId, b.orgId)).toBe(0); } finally { await app.end(); } await drop();
  process.env.BACKUP_KEY = Buffer.alloc(32, 8).toString("base64"); await expect(restore(base, NAME)).rejects.toThrow("cannot be opened"); await drop(); raw[raw.length >> 1] ^= 1; await writeFile(`${base}.db.enc`, raw); await expect(restore(base, NAME)).rejects.toThrow("has changed");
}, 60_000);
