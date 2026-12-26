// Test databases are clones of a cached template, so a clean one takes seconds and suites can run side by side.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import postgres from "postgres";
const HOST = process.env.TEST_PG ?? "localhost:5432", OWNER = process.env.TEST_PG_OWNER ?? "cf_owner:cf_owner_dev";
export const urls = (db: string) => ({ OWNER_DATABASE_URL: `postgres://${OWNER}@${HOST}/${db}`, APP_DATABASE_URL: `postgres://cf_app:cf_app_dev@${HOST}/${db}`, SYSTEM_DATABASE_URL: `postgres://cf_system:cf_system_dev@${HOST}/${db}` });
export const testEnv = (db: string, port: number) => ({ ...urls(db), PORT: String(port), HOSTNAME: "127.0.0.1", APP_URL: `http://localhost:${port}`, APP_MODE: "demo", RATE_LIMIT_FACTOR: "1000", UPLOAD_DIR: `/tmp/cf-uploads-${db}`, EMBED_ORIGINS: "'self' http://localhost:*" });
export async function freshDb(name: string) {
  if (!name.startsWith("cf_test_")) throw new Error("Test databases must start with cf_test_");
  const hash = createHash("sha256"); for (const f of [...globSync("db/migrations/*.sql"), ...globSync("data/*.ts"), "scripts/seed.ts", "scripts/import-geonames.ts", "src/lib/deals.ts", "src/lib/bookings.ts"].sort()) hash.update(readFileSync(f));
  const tpl = `cf_test_tpl_${hash.digest("hex").slice(0, 12)}`, a = postgres(urls("postgres").OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await a`select pg_advisory_lock(hashtext('cf_test_template'))`;
    if (!(await a`select 1 from pg_database where datname = ${tpl}`).length) {
      for (const o of await a`select datname from pg_database where datname like 'cf\\_test\\_tpl\\_%'`) await a.unsafe(`drop database if exists "${o.datname}" with (force)`);
      const r = spawnSync("npx", ["tsx", "scripts/reset.ts"], { env: { ...process.env, ...urls(tpl + "_b") }, encoding: "utf8" });
      if (r.status) throw new Error("Could not build the test database:\n" + r.stdout + r.stderr);
      await a.unsafe(`alter database "${tpl}_b" rename to "${tpl}"`);
    }
    await a.unsafe(`drop database if exists "${name}" with (force)`); await a.unsafe(`create database "${name}" template "${tpl}"`);
  } finally { await a.end(); }
}
