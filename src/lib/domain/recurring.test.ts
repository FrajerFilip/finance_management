import { describe, expect, it } from "vitest";
import { dueOccurrences, monthlyEquivalent, nextOccurrence } from "./recurring";

describe("recurring", () => {
  it("monthly keeps anchor day after short month", () => {
    const rule = { frequency: "monthly" as const, interval_count: 1, start_date: "2026-01-31" };
    expect(nextOccurrence("2026-01-31", rule)).toBe("2026-02-28");
    expect(nextOccurrence("2026-02-28", rule)).toBe("2026-03-31");
  });

  it("collects all missed occurrences up to today", () => {
    const rule = { frequency: "weekly" as const, interval_count: 1, start_date: "2026-11-02" };
    const r = dueOccurrences("2026-11-02", rule, "2026-11-30");
    expect(r.dates).toEqual(["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(r.nextDate).toBe("2026-12-07");
    expect(r.finished).toBe(false);
  });

  it("nothing due in the future", () => {
    const rule = { frequency: "monthly" as const, interval_count: 1, start_date: "2026-12-15" };
    expect(dueOccurrences("2026-12-15", rule, "2026-11-30").dates).toEqual([]);
  });

  it("respects end date", () => {
    const rule = { frequency: "daily" as const, interval_count: 1, start_date: "2026-11-28", end_date: "2026-11-29" };
    const r = dueOccurrences("2026-11-28", rule, "2026-11-30");
    expect(r.dates).toEqual(["2026-11-28", "2026-11-29"]);
    expect(r.finished).toBe(true);
  });

  it("yearly and interval", () => {
    expect(nextOccurrence("2028-02-29", { frequency: "yearly", interval_count: 1, start_date: "2028-02-29" })).toBe("2029-02-28");
    expect(nextOccurrence("2026-11-01", { frequency: "monthly", interval_count: 3, start_date: "2026-11-01" })).toBe("2027-02-01");
  });

  it("monthly equivalent", () => {
    expect(monthlyEquivalent(120000, { frequency: "yearly", interval_count: 1 })).toBe(10000);
    expect(monthlyEquivalent(19900, { frequency: "monthly", interval_count: 1 })).toBe(19900);
  });
});
