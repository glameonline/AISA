import { expect, test as base, type Page } from "@playwright/test";
import postgres from "postgres";
import { urls } from "../support/db";
export const DEMO_PASSWORD = "Demo-Marketplace-2026";
export const db = () => postgres(urls("cf_test_e2e").SYSTEM_DATABASE_URL, { max: 1, idle_timeout: 1 });
/** Fails a test on any browser error, and skips the internet: the map falls back to its built-in tiles. */
export const test = base.extend<{ page: Page }>({ page: async ({ page }, use) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error" && !/openfreemap|ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route((u) => u.hostname !== "localhost", (r) => r.abort()); await use(page); expect(errors).toEqual([]);
} });
export { expect };
export async function login(page: Page, who: string) { await page.goto("/login"); await page.getByLabel("Email").fill(`${who}@demo.contentfellow.example`); await page.getByLabel("Password").fill(DEMO_PASSWORD); await page.getByRole("button", { name: "Log in", exact: true }).click(); await page.waitForURL((u) => !u.pathname.startsWith("/login")); }
export const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), page.url()).toBeLessThanOrEqual(1);
