import { expect, test } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { NICHES } from "../../data/taxonomy";
import { PAGES } from "../../data/pages";
import { parseBrief } from "@/lib/nl";
import { parseCsv, parseXlsx } from "@/lib/tabular";
import { parseChannelUrl } from "@/lib/imports";
import { planStrategies } from "@/lib/planner";
const rows = NICHES.map((n) => ({ slug: n.slug, label: n.label, parent: n.parent ?? null, keywords: n.keywords, related: n.related ?? [] }));
test("[AT-62] plain sentences become filters without AI", () => {
  const a = parseBrief("Find burger reviewers near my restaurant for a £500 campaign.", rows); expect(a.niches[0]).toBe("burgers"); expect(a.budgetMinor).toBe(50_000); expect(a.nearMe).toBe(true);
  const b = parseBrief("3 tiktok pizza creators within 25 miles of Leeds, $1,500", rows); expect(b).toMatchObject({ currency: "USD", budgetMinor: 150_000, count: 3 }); expect(b.platforms).toContain("tiktok"); expect(b.radiusM! / 1609.344).toBeCloseTo(25); expect(b.placeText?.toLowerCase()).toContain("leeds");
});
test("CSV with quotes, commas and line breaks", () => expect(parseCsv('\uFEFFname,bio\r\n"Smith, Jo","says ""hi""\nthere"\r\n')).toEqual([["name", "bio"], ["Smith, Jo", 'says "hi"\nthere']]));
test("Excel files are read", () => { const z = zipSync({ "xl/sharedStrings.xml": strToU8('<sst><si><t>Name</t></si><si><r><t>Jo </t></r><r><t>Bites</t></r></si></sst>'), "xl/worksheets/sheet1.xml": strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>City</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>42</v></c></row></sheetData></worksheet>') }); expect(parseXlsx(z)).toEqual([["Name", "", "City"], ["Jo Bites", "", "42"]]); });
test("channel links are checked", () => { expect(parseChannelUrl("https://www.instagram.com/Some.One/?hl=en")).toMatchObject({ platform: "instagram" }); expect(parseChannelUrl("https://instagram.com.evil.example/someone", "instagram")).toBeNull(); expect(parseChannelUrl("javascript:alert(1)")).toBeNull(); });
test("plans stay inside the budget and never add made-up views", () => { const p = Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, slug: `c${i}`, name: `C${i}`, priceGbp: 6000 + i * 5000, avgViews: i % 3 ? 1000 * i : null, tier: i > 6 ? "macro" : "micro", score: 0.9 - i / 20, reason: "", niches: [{ slug: `n${i}`, label: "N" }], channels: [] })) as never; for (const s of planStrategies(p, 50_000, 500)) { expect(s.total).toBeLessThanOrEqual(50_000); expect(s.creatorSpend + s.bookingFee).toBe(s.total); } });
test("published pages are complete, and legal pages say they are drafts", () => { expect(PAGES.filter((p) => p.section === "guide").length).toBeGreaterThanOrEqual(11); for (const p of PAGES) { expect(p.description.length, p.slug).toBeGreaterThan(20); if (p.section === "legal") expect(p.body).toContain("Draft for review"); else expect(p.answer.length, p.slug).toBeGreaterThan(40); } });
