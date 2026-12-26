// Applies db/migrations/*.sql in order, once each, and sets the two runtime role passwords.
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import postgres from "postgres";

export const OWNER_URL = process.env.OWNER_DATABASE_URL ?? "postgres://cf_owner:cf_owner_dev@localhost:5432/contentfellow";
const APP_URL = process.env.APP_DATABASE_URL ?? "postgres://cf_app:cf_app_dev@localhost:5432/contentfellow";
const SYS_URL = process.env.SYSTEM_DATABASE_URL ?? "postgres://cf_system:cf_system_dev@localhost:5432/contentfellow";

export async function migrate() {
  const url = new URL(OWNER_URL);
  const db = decodeURIComponent(url.pathname.slice(1));
  if (["localhost", "127.0.0.1"].includes(url.hostname)) {
    const admin = new URL(OWNER_URL); admin.pathname = "/postgres";
    const a = postgres(admin.href, { max: 1, onnotice: () => {} });
    if (!(await a`select 1 from pg_database where datname = ${db}`).length) await a.unsafe(`create database "${db.replaceAll('"', "")}"`);
    await a.end();
  }
  const sql = postgres(OWNER_URL, { max: 1, onnotice: () => {} });
  await sql`create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())`;
  for (const f of readdirSync("db/migrations").filter((x) => x.endsWith(".sql")).sort()) {
    const body = readFileSync(`db/migrations/${f}`, "utf8");
    const checksum = createHash("sha256").update(body).digest("hex");
    const [done] = await sql`select checksum from schema_migrations where name = ${f}`;
    if (done) {
      if (done.checksum !== checksum) throw new Error(`${f} was edited after it was applied. Add a new migration instead.`);
      continue;
    }
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name, checksum) values (${f}, ${checksum})`;
    });
    console.log("applied", f);
  }
  for (const [role, u] of [["cf_app", APP_URL], ["cf_system", SYS_URL]] as const) {
    const pw = decodeURIComponent(new URL(u).password);
    if (pw) await sql.unsafe(`alter role ${role} password '${pw.replaceAll("'", "''")}'`);
  }
  await sql.end();
}
if (process.argv[1]?.endsWith("migrate.ts")) migrate().then(() => console.log("Database is up to date."), (e) => { console.error(e.message); process.exit(1); });
