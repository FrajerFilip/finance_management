import { describe, expect, it } from "vitest";
import { badges, expandCategories, noSpendStreak } from "./gamification";

const t = (date: string, category_id: string | null, amount = 100, type: "expense" | "income" = "expense") => ({ date, type, amount, account_id: "a", category_id });
const cats = [
  { id: "fun", parent_id: null },
  { id: "food", parent_id: null },
  { id: "rest", parent_id: "food" },
];

describe("gamification", () => {
  it("expands subcategories", () => {
    expect([...expandCategories(["food"], cats)].sort()).toEqual(["food", "rest"]);
  });

  it("streak counts from start, resets on wasteful spend only", () => {
    const w = expandCategories(["fun", "rest"], cats);
    const txs = [t("2026-11-25", "fun"), t("2026-11-28", "food"), t("2026-11-29", "rest")];
    // od 20. 11.: 20–24 = 5 dní, slip 25., 26–28 = 3, slip 29., 30.–2. 12. = 4
    expect(noSpendStreak(txs, w, "2026-11-20", "2026-12-02")).toEqual({ current: 3, best: 5, lastSlip: "2026-11-29" });
    expect(noSpendStreak([], w, "2026-12-01", "2026-12-02")).toEqual({ current: 2, best: 2, lastSlip: null });
    expect(noSpendStreak([t("2026-12-02", "fun")], w, "2026-12-01", "2026-12-02").current).toBe(0);
  });

  it("badges", () => {
    const txs = [t("2026-10-01", null, 100000, "income"), t("2026-10-02", "food", 50000), t("2026-11-01", "food", 1000), t("2026-12-01", "fun", 10)];
    const list = badges({
      txs,
      categories: cats,
      streak: { current: 3, best: 8, lastSlip: null },
      goals: [{ saved: 500, target_amount: 1000 }],
      budgets: [{ category_id: "food", limit_amount: 60000 }],
      debts: [{ direction: "i_owe", amount: 100, paid: 100, closed: false }],
      today: "2026-12-02",
    });
    const by = Object.fromEntries(list.map((b) => [b.id, b]));
    expect(by.first.earned && by.week.earned && by.regular.earned && by.saver.earned && by.budget.earned && by.debtfree.earned).toBe(true);
    expect(by.month.earned).toBe(false);
    expect(by.month.progress).toBeCloseTo(8 / 30);
    expect(by.goal).toMatchObject({ earned: false, progress: 0.5 });
    expect(by.hundred.earned).toBe(false);
  });
});
