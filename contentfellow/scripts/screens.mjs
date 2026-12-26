// node scripts/screens.mjs <booking id> <deal id> <campaign id>   Takes the handover screenshots of the running demo and checks every studio page for accessibility faults and sideways overflow.
import { chromium } from "@playwright/test"; import { AxeBuilder } from "@axe-core/playwright"; import { execFileSync } from "node:child_process"; import { mkdirSync } from "node:fs";
const base = "http://localhost:3000", [, , booking, deal, campaign] = process.argv, b = await chromium.launch(), DIR = "docs/screenshots"; mkdirSync(DIR, { recursive: true });
const PW = process.env.DEMO_PASSWORD || "Demo-Marketplace-2026", search = "/marketplace?lat=53.7893&lon=-2.2405&label=Burnley&country=GB&niches=burgers&miles=10";
const sets = [
  [null, { home: "/", "find-creators": search, "creator-profile": "/creator/smash-patrol", sponsorships: "/sponsorships", "city-page": "/creators/uk/manchester", pricing: "/pricing", guide: "/guides/youtube-sponsorship-cost", "sign-up": "/register?as=brand" }],
  ["brand", { "brand-home": "/brand", "brand-campaigns": "/brand/campaigns", "brand-new-campaign": "/brand/campaigns/new", "brand-saved": "/brand/saved", "deal": `/deals/${deal}`, "booking": `/bookings/${booking}`, messages: "/messages", account: "/account" }],
  ["creator", { "creator-home": "/creator", "creator-sponsorships": "/creator/sponsorships", "creator-packages": "/creator/packages", "creator-channels": "/creator/channels", "creator-media-kit": "/creator/media-kit", "creator-earnings": "/creator/earnings", "creator-analytics": "/creator/analytics" }],
  ["admin", Object.fromEntries(["", "bookings", "brands", "campaigns", "categories", "changes", "creators", "disputes", "enquiries", "finance", "imports", "integrations", "moderation", "notifications", "pages", "privacy", "security", "settings", "verification"].map((p) => ["admin-" + (p || "home"), "/admin" + (p ? "/" + p : "")]))],
];
const KEEP = /^(home|find-creators|creator-profile|sponsorships|city-page|pricing|sign-up|brand-home|brand-campaigns|deal|booking|messages|creator-home|creator-sponsorships|creator-packages|creator-media-kit|creator-earnings|admin-(home|brands|creators|finance|bookings|integrations|settings|security))$/;
let bad = 0;
for (const [who, pages] of sets) {
  let state; if (who) { const c = await b.newContext(), code = who === "admin" ? /\b\d{6}\b/.exec(execFileSync("npm", ["run", "-s", "demo:code"], { encoding: "utf8" }))[0] : undefined, r = await c.request.post(base + "/api/auth/login", { data: { email: `${who}@demo.contentfellow.example`, password: PW, code }, headers: { origin: base } }); if (!r.ok()) throw new Error(`${who}: ${await r.text()}`); state = await c.storageState(); await c.close(); }
  for (const phone of [false, true]) {
    const c = await b.newContext({ storageState: state, viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 860 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2, reducedMotion: "reduce" }), todo = Object.entries(pages);
    await Promise.all([0, 1, 2].map(async () => { for (let x; (x = todo.shift()); ) {
      const [name, path] = x, p = await c.newPage(), size = phone ? "phone" : "desktop"; p.on("pageerror", (e) => { bad++; console.log(name, size, "error:", e.message.slice(0, 200)); });
      const r = await p.goto(base + path); await p.waitForTimeout(name === "find-creators" || name === "home" ? 4500 : 700); if (r.status() !== 200) { bad++; console.log(name, r.status()); }
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0) { bad++; console.log(name, size, "is too wide by", wide); }
      for (const v of (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations) { bad++; console.log(name, size, v.id, v.nodes.length, v.nodes[0].target.join(" ").slice(0, 120), v.nodes[0].failureSummary.split("\n")[1]?.slice(0, 160)); }
      if (KEEP.test(name)) await p.screenshot({ path: `${DIR}/${size}-${name}.jpg`, type: "jpeg", quality: 72 }); await p.close();
    } })); await c.close();
  }
}
await b.close(); console.log(bad ? `${bad} problems` : "No problems on any page."); process.exitCode = bad ? 1 : 0;
