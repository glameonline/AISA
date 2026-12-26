import { maintenance, tick } from "../src/lib/worker";
import { closeDb, sys } from "../src/lib/db";
const once = process.argv.includes("--once");
let stop = false;
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { stop = true; });
let last = 0;
console.log("worker started");
do {
  try {
    if (Date.now() - last > 60_000) { await maintenance(); last = Date.now(); await sys`insert into settings (key, value) values ('worker_heartbeat', ${sys.json({ at: new Date().toISOString() })}) on conflict (key) do update set value = excluded.value, updated_at = now()`; }
    const r = await tick();
    if (once && !r.ran) break;
    if (!r.ran) await new Promise((ok) => setTimeout(ok, 1500));
  } catch (e) { console.error("[worker]", (e as Error).message); if (once) { process.exitCode = 1; break; } await new Promise((ok) => setTimeout(ok, 5000)); }
} while (!stop);
await closeDb();
console.log("worker stopped");
