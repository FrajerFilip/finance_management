import { describe, expect, it } from "vitest";
import { balances, ME, settleUp, splitEqually, validShares } from "./split";

describe("split", () => {
  it("splits equally with haléř remainder", () => {
    expect(splitEqually(1000, [ME, "a", "b"])).toEqual([
      { member_id: ME, amount: 334 },
      { member_id: "a", amount: 333 },
      { member_id: "b", amount: 333 },
    ]);
    expect(validShares(1000, splitEqually(1000, [ME, "a", "b"]))).toBe(true);
    expect(validShares(1000, [{ member_id: ME, amount: 999 }])).toBe(false);
  });

  it("balances and settle up", () => {
    const members = [ME, "petr", "jana"];
    const entries = [
      // já zaplatil 300 za všechny tři
      { kind: "expense" as const, amount: 30000, paid_by: ME, shares: splitEqually(30000, members) },
      // Petr zaplatil 60 jen za sebe a Janu
      { kind: "expense" as const, amount: 6000, paid_by: "petr", shares: splitEqually(6000, ["petr", "jana"]) },
    ];
    const b = balances(entries, members);
    expect(b.get(ME)).toBe(20000);
    expect(b.get("petr")).toBe(-10000 + 3000);
    expect(b.get("jana")).toBe(-10000 - 3000);
    expect([...b.values()].reduce((s, v) => s + v, 0)).toBe(0);
    const t = settleUp(b);
    expect(t).toEqual([
      { from: "jana", to: ME, amount: 13000 },
      { from: "petr", to: ME, amount: 7000 },
    ]);
    // po vyrovnání (Jana zaplatí mně) jsou salda nulová kromě Petra
    const after = balances([...entries, { kind: "settlement", amount: 13000, paid_by: "jana", shares: [{ member_id: ME, amount: 13000 }] }], members);
    expect(after.get("jana")).toBe(0);
    expect(settleUp(after)).toEqual([{ from: "petr", to: ME, amount: 7000 }]);
  });
});
