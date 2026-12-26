import { freshDb, testEnv } from "./db";
import { startApp } from "./server";
export default async function setup() { await freshDb("cf_test_integration"); const p = await startApp(testEnv("cf_test_integration", 3101)); return () => { p.kill(); }; }
