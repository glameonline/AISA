// Drops and rebuilds the local database. Refuses anything that is not a local development database.
import postgres from "postgres";
import { migrate, OWNER_URL } from "./migrate";
const u = new URL(OWNER_URL);
if (!["localhost", "127.0.0.1"].includes(u.hostname) || process.env.APP_MODE === "live") { console.error("Refusing: db:reset only works on a local demo database."); process.exit(1); }
const name = u.pathname.slice(1);
const admin = new URL(OWNER_URL); admin.pathname = "/postgres";
const a = postgres(admin.href, { max: 1, onnotice: () => {} });
await a.unsafe(`drop database if exists "${name}" with (force)`); await a.end();
await migrate();
const { importGeo } = await import("./import-geonames"); await importGeo();
const { seedBase, seedDemo } = await import("./seed"); await seedBase(); await seedDemo();
const { closeDb } = await import("../src/lib/db"); await closeDb();
