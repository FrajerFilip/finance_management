import { describe, expect, it } from "vitest";
import { businessSummary, flatRateExpenses, parseTags } from "./business";

describe("business", () => {
  const t = (date: string, type: "income" | "expense" | "transfer", amount: number, business = true, tags: string[] = []) => ({ date, type, amount, account_id: "a", business, tags });
  it("summary only counts business transactions of the year", () => {
    const s = businessSummary(
      [
        t("2026-01-10", "income", 100000, true, ["faktura"]),
        t("2026-01-20", "expense", 30000, true, ["auto"]),
        t("2026-02-01", "expense", 5000, false),
        t("2025-12-31", "income", 999, true),
        t("2026-03-01", "transfer", 777, true),
      ],
      2026,
    );
    expect(s).toMatchObject({ income: 100000, expense: 30000, profit: 70000 });
    expect(s.byMonth[0]).toEqual({ month: "2026-01", income: 100000, expense: 30000 });
    expect(s.byTag.get("auto")).toEqual({ income: 0, expense: 30000 });
  });
  it("flat-rate expenses respect the cap", () => {
    expect(flatRateExpenses(100_000_000, 60, 120_000_000)).toBe(60_000_000);
    expect(flatRateExpenses(300_000_000, 60, 120_000_000)).toBe(120_000_000);
  });
  it("parses tags", () => {
    expect(parseTags("faktura, Auto ,auto,, kancelář")).toEqual(["faktura", "Auto", "kancelář"]);
  });
});
