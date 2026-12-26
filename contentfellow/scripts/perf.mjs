// node scripts/perf.mjs [address]   Loads key pages as a mid-range phone on slow 4G (4x slower processor) and prints Core Web Vitals. Lab numbers, not real visitors.
import { chromium, devices } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:3000", b = await chromium.launch(), rows = [];
const pages = { Home: "/", "Find creators": "/marketplace?lat=53.7893&lon=-2.2405&label=Burnley&country=GB&niches=burgers&miles=10", "Creator profile": "/creator/smash-patrol", "City page": "/creators/uk/manchester", Guide: "/guides/youtube-sponsorship-cost", Pricing: "/pricing", "Sign up": "/register?as=brand" };
for (const [name, path] of Object.entries(pages)) {
  const runs = []; for (let i = 0; i < 3; i++) {
    const c = await b.newContext(devices["Pixel 7"]), p = await c.newPage(), s = await c.newCDPSession(p); await p.route((u) => u.hostname !== new URL(base).hostname, (r) => r.abort());
    await s.send("Network.enable"); await s.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 7.5e5 / 8 }); await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let bytes = 0; s.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
    await p.addInitScript(() => { window.__v = { lcp: 0, cls: 0, inp: 0 }; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__v.lcp = e.startTime; })).observe({ type: "largest-contentful-paint", buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__v.cls += e.value; })).observe({ type: "layout-shift", buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId) window.__v.inp = Math.max(window.__v.inp, e.duration); })).observe({ type: "event", durationThreshold: 16, buffered: true }); });
    await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(1500); const load = bytes; const menu = p.getByRole("button", { name: "Menu" }); await menu.click(); await p.waitForTimeout(300); await menu.click(); await p.waitForTimeout(300);
    runs.push({ ...(await p.evaluate(() => window.__v)), ttfb: await p.evaluate(() => performance.getEntriesByType("navigation")[0].responseStart), kb: load / 1024 }); await c.close();
  }
  const med = (k) => runs.map((r) => r[k]).sort((x, y) => x - y)[1]; rows.push({ Page: name, "LCP s": +(med("lcp") / 1000).toFixed(2), "CLS": +med("cls").toFixed(3), "Tap response ms": Math.round(med("inp")), "First byte ms": Math.round(med("ttfb")), "Sent KB": Math.round(med("kb")) });
}
console.table(rows); console.log(JSON.stringify(rows)); await b.close();
