import { describe, expect, it } from "vitest";
import { debtStatus } from "./debts";

describe("debts", () => {
  it("remaining, progress, settled, overdue", () => {
    const d = { amount: 100000, due_date: "2026-12-01", closed: false };
    expect(debtStatus(d, [{ amount: 30000 }], "2026-12-02")).toEqual({ paid: 30000, remaining: 70000, pct: 30, settled: false, overdue: true });
    expect(debtStatus(d, [{ amount: 60000 }, { amount: 50000 }], "2026-12-02")).toMatchObject({ remaining: 0, pct: 100, settled: true, overdue: false });
    expect(debtStatus({ ...d, closed: true }, [], "2026-12-02")).toMatchObject({ settled: true, overdue: false });
    expect(debtStatus({ ...d, due_date: null }, [], "2030-01-01").overdue).toBe(false);
  });
});
