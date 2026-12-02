import { describe, expect, it } from "vitest";
import { budgetAlert, budgetStatus, daysLeftInMonth, safeDailySpend } from "./budgets";

describe("budgets", () => {
  it("colors: < 80 % green, 80–100 % orange, > 100 % red", () => {
    expect(budgetStatus(7999, 10000).level).toBe("ok");
    expect(budgetStatus(8000, 10000).level).toBe("warn");
    expect(budgetStatus(10000, 10000).level).toBe("warn");
    expect(budgetStatus(10001, 10000).level).toBe("over");
    expect(budgetStatus(15000, 10000)).toMatchObject({ pct: 150, remaining: -5000 });
  });

  it("alerts at 80 % and 100 %", () => {
    expect(budgetAlert(budgetStatus(7999, 10000))).toBeNull();
    expect(budgetAlert(budgetStatus(8000, 10000))).toBe(80);
    expect(budgetAlert(budgetStatus(10000, 10000))).toBe(100);
    expect(budgetAlert(budgetStatus(0, 0))).toBeNull();
  });

  it("days left include today", () => {
    expect(daysLeftInMonth("2026-12-02", "2026-12-31")).toBe(30);
    expect(daysLeftInMonth("2026-11-30", "2026-11-30")).toBe(1);
  });

  it("safe daily spend = remaining ÷ remaining days", () => {
    expect(safeDailySpend(300000, "2026-12-02", "2026-12-31")).toBe(10000);
    expect(safeDailySpend(100, "2026-12-02", "2026-12-31")).toBe(3); // zaokrouhleno dolů
    expect(safeDailySpend(-500, "2026-12-02", "2026-12-31")).toBe(0);
    expect(safeDailySpend(5000, "2026-11-30", "2026-11-30")).toBe(5000);
  });
});
