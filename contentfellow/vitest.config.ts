import { defineConfig } from "vitest/config";
import { testEnv } from "./tests/support/db.ts";
const alias = { "@data": new URL("./data", import.meta.url).pathname, "@": new URL("./src", import.meta.url).pathname };
export default defineConfig({ test: { projects: [
  { resolve: { alias }, test: { name: "unit", include: ["tests/unit/*.test.ts"] } },
  { resolve: { alias }, test: { name: "integration", fileParallelism: false, include: ["tests/integration/*.test.ts"], globalSetup: "./tests/support/global.ts", env: testEnv("cf_test_integration", 3101), testTimeout: 20_000, hookTimeout: 30_000 } },
] } });
