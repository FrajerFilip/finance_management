import { describe, expect, it } from "vitest";
import { goalProgress, monthsUntil, recommendedMonthly } from "./goals";

describe("goals", () => {
  it("progress", () => {
    expect(goalProgress(2500, 10000)).toEqual({ saved: 2500, target: 10000, remaining: 7500, pct: 25, done: false });
    expect(goalProgress(12000, 10000)).toMatchObject({ remaining: 0, pct: 100, done: true });
  });

  it("months until deadline count current and deadline month", () => {
    expect(monthsUntil("2026-12-02", "2027-03-31")).toBe(4);
    expect(monthsUntil("2026-12-02", "2026-12-24")).toBe(1);
    expect(monthsUntil("2026-12-02", "2026-11-30")).toBe(0);
  });

  it("recommended monthly deposit", () => {
    expect(recommendedMonthly(0, 1000000, "2026-12-02", "2027-03-31")).toBe(250000);
    expect(recommendedMonthly(1, 1000, "2026-12-02", "2027-02-01")).toBe(333); // 999 / 3 nahoru
    expect(recommendedMonthly(0, 1000, "2026-12-02", null)).toBeNull();
    expect(recommendedMonthly(500, 1000, "2026-12-02", "2026-01-01")).toBe(500);
    expect(recommendedMonthly(1000, 1000, "2026-12-02", "2027-01-01")).toBe(0);
  });
});
