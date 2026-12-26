import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, openSync } from "node:fs";
/** Starts the production build. Build first with `npm run build`. */
export async function startApp(env: Record<string, string>): Promise<ChildProcess> {
  if (!existsSync(".next/standalone/server.js")) throw new Error("Run `npm run build` first.");
  const log = openSync(`/tmp/cf-test-${env.PORT}.log`, "w"), p = spawn("node", [".next/standalone/server.js"], { env: { ...process.env, ...env, NODE_ENV: "production" }, stdio: ["ignore", log, log] });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${env.PORT}/api/health`)).ok) return p; } catch { /* starting */ } await new Promise((ok) => setTimeout(ok, 200)); }
  p.kill(); throw new Error(`The app did not start. See /tmp/cf-test-${env.PORT}.log`);
}
