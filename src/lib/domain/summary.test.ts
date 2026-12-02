import { describe, expect, it } from "vitest";
import { monthSummary } from "./summary";

const t = (date: string, type: "income" | "expense" | "transfer", amount: number, category_id: string | null = null, note = "") => ({ date, type, amount, account_id: "a", category_id, note });

describe("monthSummary", () => {
  const cats = [
    { id: "food", parent_id: null },
    { id: "groc", parent_id: "food" },
    { id: "fun", parent_id: null },
  ];
  const txs = [
    t("2026-10-05", "expense", 10000, "fun"),
    t("2026-11-01", "income", 100000),
    t("2026-11-02", "expense", 30000, "groc", "Albert"),
    t("2026-11-02", "expense", 5000, "fun"),
    t("2026-11-20", "expense", 15000, "food"),
    t("2026-11-21", "transfer", 99999),
  ];
  it("completed month", () => {
    const s = monthSummary(txs, cats, "2026-11", "2026-12-02");
    expect(s).toMatchObject({ income: 100000, expense: 50000, saved: 50000, savingsRate: 50, expenseChange: 400, transactions: 5, noSpendDays: 28, daysCounted: 30 });
    expect(s.topCategory).toEqual({ id: "food", amount: 45000, share: 90 });
    expect(s.biggest?.note).toBe("Albert");
  });
  it("current month counts days only until today", () => {
    const s = monthSummary([t("2026-12-01", "expense", 100)], cats, "2026-12", "2026-12-02");
    expect(s).toMatchObject({ noSpendDays: 1, daysCounted: 2, savingsRate: null, expenseChange: null });
  });
});
