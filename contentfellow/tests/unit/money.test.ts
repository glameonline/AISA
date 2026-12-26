import { expect, test } from "vitest";
import { calculateFees, money, spendableWithin } from "@/lib/money";
test("[AT-29] the £1,000 example from the brief", () => expect(calculateFees(100_000, { brandFeeBps: 500, creatorFeeBps: 1500 })).toMatchObject({ brandFee: 5000, brandTotal: 105_000, creatorFee: 15_000, creatorNet: 85_000, platformFee: 20_000 }));
test("[AT-29] a creator's own brand pays 3% commission", () => expect(calculateFees(100_000, { brandFeeBps: 500, creatorFeeBps: 300 })).toMatchObject({ creatorNet: 97_000, platformFee: 8000 }));
test.each([[300, 3000], [0, 0]])("[AT-29] paid brand plans: %i basis points", (b, fee) => expect(calculateFees(100_000, { brandFeeBps: b, creatorFeeBps: 1500 }).brandFee).toBe(fee));
test("[AT-29] money in always equals money out, for every price up to £50 and awkward rates", () => {
  for (let p = 1; p <= 5000; p++) for (const r of [[500, 1500], [333, 1777], [0, 0]]) { const f = calculateFees(p, { brandFeeBps: r[0], creatorFeeBps: r[1] }); if (f.brandTotal !== f.creatorNet + f.platformFee || !Number.isInteger(f.creatorNet)) throw new Error(`${p}`); }
});
test("the amount left after fees never goes over the budget", () => { for (let b = 5; b < 30_000; b += 7) { const s = spendableWithin(b, 500); expect(calculateFees(s, { brandFeeBps: 500, creatorFeeBps: 0 }).brandTotal).toBeLessThanOrEqual(b); } });
test("prices read well", () => { expect(money(105_000)).toBe("£1,050"); expect(money(21_250)).toBe("£212.50"); });
