import { describe, expect, it } from "vitest";
import { addDays, addMonths, dayLabel, formatDate, isValidISODate, monthRange } from "./dates";

describe("dates", () => {
  it("formats Czech date", () => expect(formatDate("2026-11-30")).toBe("30. 11. 2026"));
  it("adds days across months/years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("clamps month end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-02-28", 1, 31)).toBe("2026-03-31");
    expect(addMonths("2026-11-15", -11)).toBe("2025-12-15");
  });
  it("month range", () => {
    expect(monthRange("2026-11-30")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(monthRange("2026-03-15", -1)).toEqual({ start: "2026-02-01", end: "2026-02-28" });
  });
  it("validates", () => {
    expect(isValidISODate("2026-02-29")).toBe(false);
    expect(isValidISODate("2028-02-29")).toBe(true);
  });
  it("day labels", () => {
    expect(dayLabel("2026-11-30", "2026-11-30")).toBe("Dnes");
    expect(dayLabel("2026-11-29", "2026-11-30")).toBe("Včera");
    expect(dayLabel("2026-11-23", "2026-11-30")).toBe("pondělí 23. 11. 2026");
  });
});

import { monthLocative } from "./dates";
describe("monthLocative", () => {
  it("v prosinci / v září / v červenci", () => {
    expect([monthLocative(12), monthLocative(9), monthLocative(7), monthLocative(1)]).toEqual(["prosinci", "září", "červenci", "lednu"]);
  });
});
