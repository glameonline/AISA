import { freshDb, testEnv } from "./db";
import { startApp } from "./server";
export default async function setup() { await freshDb("cf_test_e2e"); const p = await startApp(testEnv("cf_test_e2e", 3102)); return () => { p.kill("SIGKILL"); }; }
