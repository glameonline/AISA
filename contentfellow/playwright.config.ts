import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e", globalSetup: "./tests/support/e2e.ts", outputDir: "test-results", timeout: 45_000, expect: { timeout: 10_000 }, fullyParallel: true, workers: process.env.CI ? 2 : 4, forbidOnly: !!process.env.CI,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e.json" }]],
  use: { baseURL: "http://localhost:3102", actionTimeout: 10_000, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 860 } } }, { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: /flow/ }],
});
