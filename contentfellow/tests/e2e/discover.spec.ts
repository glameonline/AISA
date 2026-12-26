import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import AxeBuilder from "@axe-core/playwright";
import { expect, login, noOverflow, test } from "./helpers";
const near = "/marketplace?lat=53.7893&lon=-2.2405&country=GB&label=Burger%20Barn%20Burnley&biz=1&niches=burgers&budget=50000&miles=10";
test("[AT-1] [AT-6] [AT-7] [AT-16] a restaurant owner picks their business and sees creators, with no account", async ({ page }) => {
  await page.goto("/"); const box = page.getByLabel("1. Where is your business?"); await box.fill("burger barn"); await page.getByRole("option", { name: /Burger Barn Burnley/ }).click();
  await expect(page.getByLabel("What do you do?")).toHaveValue("burgers"); await expect(page.getByRole("img", { name: /Burger Barn Burnley: your location/ })).toBeAttached();
  await page.getByRole("button", { name: /3\. See \d+ matching creators/ }).click(); await page.waitForURL(/marketplace/); await expect(page.locator("[data-creator]").first()).toBeVisible(); await expect(page.locator("[data-creator]").first()).toContainText("Best"); await noOverflow(page);
});
test("[AT-10] a business that is not listed can be added by hand on the map", async ({ page }) => {
  await page.goto("/"); await page.getByLabel("1. Where is your business?").fill("zzcorner"); await page.getByRole("button", { name: /Add it yourself/ }).click(); const d = page.getByRole("dialog"); await d.getByLabel("Business name").fill("Corner Chippy"); await d.getByLabel("What do you sell?").fill("fish and chips"); await d.getByLabel("Town or postcode").fill("padiham"); await page.getByRole("option", { name: /Padiham/ }).first().click(); await d.getByRole("button", { name: "Use this location" }).click(); await expect(page.getByLabel("1. Where is your business?")).toHaveValue(/Corner Chippy/); await expect(page.getByRole("button", { name: /See \d+ matching/ })).toBeVisible();
});
test("[AT-12] [AT-13] [AT-14] [AT-15] [AT-21] price pins open a preview, then the full profile", async ({ page, isMobile }) => {
  await page.goto(near); if (isMobile) await page.getByRole("button", { name: "Map", exact: true }).last().click();
  const pins = page.locator("button.pin"); await expect(pins.first()).toBeVisible({ timeout: 15_000 }); for (const t of await pins.allTextContents()) expect(t).toMatch(/^[£$€][\d.,k]+$|^Ask$/i);
  const top = page.locator('button.pin[data-top="true"]').first(), rest = page.locator('button.pin[data-top="false"]').first(); await expect(top).toHaveAttribute("aria-label", /top match/); if (await rest.count()) expect(await top.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(await rest.evaluate((e) => getComputedStyle(e).backgroundColor));
  const name = (await top.getAttribute("aria-label"))!.split(",")[0]; await top.focus(); await page.keyboard.press("Enter"); const card = isMobile ? page.locator("[data-slide]").filter({ hasText: name }) : page.locator("div.absolute").filter({ has: page.getByRole("button", { name: "Close preview" }) }).last(); await expect(card).toContainText(name); await expect(card.locator("svg").first()).toBeVisible();
  await card.getByRole("link", { name }).click(); const d = page.getByRole("dialog", { name: "Creator profile" }); await expect(d.getByRole("heading", { name: new RegExp(name) })).toBeVisible(); await page.keyboard.press("Escape"); await expect(d).toBeHidden(); await noOverflow(page);
});
test("[AT-18] [AT-19] outside picks are labelled, and the strict filter removes them", async ({ page }) => {
  await page.goto(near); await expect(page.locator("[data-creator]").filter({ hasText: "Smash Patrol" })).toContainText("Further away, but a stronger fit"); await page.getByRole("button", { name: /^Filters/ }).click(); await page.getByLabel("Only show creators inside my radius").check(); await page.getByRole("button", { name: "Show results" }).click(); await expect(page.locator("[data-creator]").filter({ hasText: "Smash Patrol" })).toHaveCount(0); await expect(page.getByRole("button", { name: /Remove filter: Only inside/ })).toBeVisible();
});
test("[AT-45] an empty search says what to try next", async ({ page }) => { await page.goto("/marketplace?lat=-54.8&lon=-68.3&label=Ushuaia&country=AR&niches=dental&miles=10&strict=1"); await expect(page.getByText("No creators found")).toBeVisible(); await expect(page.getByRole("button", { name: "Search 100 miles" })).toBeVisible(); });
test("[AT-24] a creator browses sponsorships on a map and in a list", async ({ page, isMobile }) => { await page.goto("/sponsorships"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); if (isMobile) await page.getByRole("button", { name: "Map", exact: true }).last().click(); await expect(page.locator("button.pin, button.pin-cluster").first()).toBeVisible({ timeout: 15_000 }); await noOverflow(page); });
for (const p of ["/", near, "/creator/smash-patrol", "/sponsorships", "/pricing", "/guides/youtube-sponsorship-cost", "/login", "/register?as=brand", "/contact"]) test(`accessibility and width: ${p.split("?")[0]}`, async ({ page }) => {
  await page.goto(p); await page.waitForLoadState("load"); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude(".maplibregl-ctrl-attrib").analyze(); expect(r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]); await noOverflow(page);
});
const AREAS = { brand: ["/brand", "/brand/campaigns", "/brand/campaigns/new", "/brand/saved", "/brand/planner", "/brand/deals", "/brand/analytics", "/brand/payments", "/brand/settings", "/messages", "/account"], creator: ["/creator", "/creator/sponsorships", "/creator/media-kit", "/creator/analytics", "/creator/campaigns", "/creator/channels", "/creator/packages", "/creator/earnings", "/creator/deals", "/creator/settings", "/messages"] };
for (const [who, pages] of Object.entries(AREAS)) test(`[AT-32] ${who} studio works at this screen size`, async ({ page }) => {
  await login(page, who); const bad: string[] = []; for (const p of pages) { const r = await page.goto(p); if (r!.status() === 404) { bad.push(`${p} 404`); continue; } await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible(); await noOverflow(page); const a = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).exclude(".maplibregl-ctrl-attrib").analyze(); a.violations.forEach((v) => bad.push(`${p} ${v.id}: ${v.nodes[0].target}`)); } expect(bad).toEqual([]);
});
test("[AT-59] a widget pasted into another page loads and links back to the app", async ({ page }) => {
  const partner = createServer((_q, r) => r.setHeader("content-type", "text/html").end('<!doctype html><html lang="en"><title>Partner</title><div data-contentfellow="creators" data-count="3"></div><div data-contentfellow="search"></div><script src="http://localhost:3102/widget.js"></script></html>')); await new Promise<void>((ok) => partner.listen(0, ok));
  try { await page.goto(`http://localhost:${(partner.address() as AddressInfo).port}/`); const f = page.frameLocator('iframe[title="Featured creators"]'); await expect(f.locator("[data-creator]")).toHaveCount(3); await expect(f.locator("[data-creator] a").first()).toHaveAttribute("target", "_top"); await expect(page.frameLocator('iframe[title="Find creators"]').getByLabel("1. Where is your business?")).toBeVisible(); } finally { partner.close(); partner.closeAllConnections(); }
});
test("[AT-32] nothing is cut off on a very small phone with a wide font", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only"); await page.setViewportSize({ width: 320, height: 640 });
  for (const p of ["/", near, "/creator/smash-patrol", "/sponsorships", "/pricing", "/login", "/register?as=brand", "/contact"]) {
    await page.goto(p); await page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync("*{font-family:'DejaVu Sans',Verdana,sans-serif!important}"); document.adoptedStyleSheets = [s]; }); await noOverflow(page);
  }
});
