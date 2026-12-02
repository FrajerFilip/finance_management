import { describe, expect, it } from "vitest";
import type { TxLike } from "./balances";
import { averageMonthlyByCategory, monthlyTrend, savingsRate, shiftMonth, shortMonthLabel, spendingCalendar, topExpenses } from "./analytics";

const t = (date: string, type: TxLike["type"], amount: number, category_id: string | null = null): TxLike => ({ date, type, amount, account_id: "a", category_id });

describe("analytics", () => {
  const txs = [
    t("2026-12-01", "expense", 1000, "groceries"),
    t("2026-12-02", "expense", 3000, "rent"),
    t("2026-12-02", "income", 50000),
    t("2026-11-15", "expense", 2000, "groceries"),
    t("2026-10-15", "expense", 4000, "food"),
    t("2026-10-15", "transfer", 9999),
    t("2025-11-30", "expense", 7777, "food"), // mimo 12 měsíců
  ];
  const cats = [
    { id: "food", parent_id: null },
    { id: "groceries", parent_id: "food" },
    { id: "rent", parent_id: null },
  ];

  it("12-month trend, oldest first, transfers ignored", () => {
    const tr = monthlyTrend(txs, "2026-12-02");
    expect(tr).toHaveLength(12);
    expect(tr[0].month).toBe("2026-01");
    expect(tr[11]).toEqual({ month: "2026-12", income: 50000, expense: 4000 });
    expect(tr[9]).toEqual({ month: "2026-10", income: 0, expense: 4000 });
  });

  it("savings rate", () => {
    expect(savingsRate(50000, 4000)).toBe(92);
    expect(savingsRate(1000, 1500)).toBe(-50);
    expect(savingsRate(0, 100)).toBeNull();
  });

  it("average per category over completed months since first use", () => {
    // poslední ukončené měsíce: 12/2025–11/2026, první transakce 11/2025 → 12 měsíců
    const r = averageMonthlyByCategory(txs, cats, "2026-12-02");
    expect(r.months).toBe(12);
    expect(r.averages.get("food")).toBe(Math.round((2000 + 4000) / 12));
    expect(r.averages.has("rent")).toBe(false); // prosinec 2026 ještě neskončil
    // nový uživatel od října: dělí se 2 měsíci
    const fresh = averageMonthlyByCategory(txs.slice(0, 6), cats, "2026-12-02");
    expect(fresh.months).toBe(2);
    expect(fresh.averages.get("food")).toBe(3000);
  });

  it("top expenses", () => {
    expect(topExpenses(txs, "2026-10-01", "2026-12-31", 2).map((x) => x.amount)).toEqual([4000, 3000]);
  });

  it("calendar with Monday-first offset and intensity", () => {
    const c = spendingCalendar(txs, "2026-12-15");
    expect(c.days).toHaveLength(31);
    expect(c.leading).toBe(1); // 1. 12. 2026 je úterý
    expect(c.max).toBe(3000);
    expect(c.days[0]).toMatchObject({ day: 1, expense: 1000, level: 2 });
    expect(c.days[1].level).toBe(4);
    expect(c.days[2].level).toBe(0);
  });

  it("month helpers", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shortMonthLabel("2027-01")).toBe("led 27");
    expect(shortMonthLabel("2026-11")).toBe("lis");
  });
});
