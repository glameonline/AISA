import { expect, test } from "vitest";
import { decrypt, encrypt, newTotpSecret, totpAt, totpStep, verifyTotp } from "@/lib/crypto";
import { sign, verifySignature } from "@/lib/payments";
import { assertPublicUrl, isPublicIp } from "@/lib/safefetch";
import { safeCell, SHEETS } from "@/lib/sheets";
import { maskContacts } from "@/lib/chat";
import { sniff } from "@/lib/uploads";
import { checkEnv, env } from "@/lib/env";
import { paymentsOpenFor } from "@/lib/payments";
test("[AT-50] payment messages need a fresh, correct signature", () => {
  const b = '{"id":"evt_1"}', s = "secret", now = Math.floor(Date.now() / 1000);
  expect(verifySignature(b, sign(b, s), s)).toBe(true); expect(verifySignature(b + " ", sign(b, s), s)).toBe(false); expect(verifySignature(b, sign(b, "other"), s)).toBe(false); expect(verifySignature(b, null, s)).toBe(false); expect(verifySignature(b, sign(b, s, now - 301), s)).toBe(false);
});
test("[AT-51] two-step codes work once and match the published standard", () => {
  expect(totpAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1)).toBe("287082"); // RFC 6238, T=59
  const k = newTotpSecret(), step = totpStep(); expect(verifyTotp(k, totpAt(k, step), null)).toBe(step); expect(verifyTotp(k, totpAt(k, step), step)).toBeNull(); expect(verifyTotp(k, totpAt(k, step - 5), null)).toBeNull();
});
test("stored secrets are encrypted, and tampering is noticed", () => { const e = encrypt("JBSWY3DP"); expect(e).not.toContain("JBSWY3DP"); expect(decrypt(e)).toBe("JBSWY3DP"); expect(encrypt("a")).not.toBe(encrypt("a")); const at = e.length - 6; expect(() => decrypt(e.slice(0, at) + (e[at] === "A" ? "B" : "A") + e.slice(at + 1))).toThrow(); });
test("a website address can never reach our own network", async () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "fd00::1", "fe80::1", "64:ff9b::a00:1"]) expect(isPublicIp(ip), ip).toBe(false);
  expect(isPublicIp("93.184.216.34")).toBe(true);
  for (const u of ["http://169.254.169.254/latest/meta-data", "http://[::1]/", "file:///etc/passwd", "http://user:pw@example.com", "http://example.com:22", "http://2130706433/", "http://0x7f.1/"]) await expect(assertPublicUrl(u, async () => ["127.0.0.1"]), u).rejects.toThrow();
  await expect(assertPublicUrl("https://mixed.example", async () => ["93.184.216.34", "10.0.0.1"])).rejects.toThrow();
});
test("[AT-40] spreadsheets cannot receive secrets, contact details or formulas", () => {
  const cols = Object.values(SHEETS).flatMap((s) => s.columns).join("|").toLowerCase(); expect(cols).not.toMatch(/email|phone|password|token|secret|address|message|card|bank|account/);
  expect(safeCell("=IMPORTXML(1)")).toBe("'=IMPORTXML(1)"); expect(safeCell("+44")).toBe("'+44"); expect(safeCell(-5)).toBe(-5); expect(safeCell("Burger Barn")).toBe("Burger Barn");
});
test("contact details are hidden in messages, prices are not", () => { const m = (s: string) => { const r = maskContacts(s) as unknown; return typeof r === "string" ? r : JSON.stringify(r); }; expect(m("mail me at sam@example.com")).not.toContain("sam@example.com"); expect(m("call 07700 900123")).not.toContain("900123"); expect(m("I can do £1,250 for 2 videos by 14 March 2027")).toContain("£1,250 for 2 videos by 14 March 2027"); });
test("uploads are judged by their content, not their name", () => { expect(sniff(Buffer.from("<svg onload=alert(1)>"))).toBeNull(); expect(sniff(Buffer.from("<html><script>"))).toBeNull(); expect(sniff(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("image/png"); });
test("live mode refuses to start with development settings", () => { const p = checkEnv({ ...env, APP_MODE: "live" }).join("\n"); for (const w of ["APP_SECRET", "https", "database passwords", "fictional", "TRUST_PROXY_HEADER"]) expect(p).toContain(w); expect(checkEnv({ ...env, PAYMENTS_LIVE: true })[0]).toContain("demo"); expect(checkEnv({ ...env, BUSINESS_PROVIDER: "google", GOOGLE_PLACES_API_KEY: "x" })[0]).toContain("licence"); });
test("a live site accepts only real payments", () => {
  const o = (APP_MODE: "demo" | "live", PAYMENT_PROVIDER: "sandbox" | "stripe", PAYMENTS_LIVE: boolean) => paymentsOpenFor({ APP_MODE, PAYMENT_PROVIDER, PAYMENTS_LIVE });
  expect([o("demo", "sandbox", false), o("demo", "stripe", false), o("live", "stripe", true)]).toEqual([true, true, true]); expect([o("live", "sandbox", false), o("live", "sandbox", true), o("live", "stripe", false)]).toEqual([false, false, false]);
});
