// Runs after `npm run build`: the standalone server needs the static files beside it.
import { cpSync, rmSync } from "node:fs";
for (const [from, to] of [["public", ".next/standalone/public"], [".next/static", ".next/standalone/.next/static"]]) { rmSync(to, { recursive: true, force: true }); cpSync(from, to, { recursive: true }); }
