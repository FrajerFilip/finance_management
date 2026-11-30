import { describe, expect, it } from "vitest";
import { accountBalance, expensesByCategory, percentChange, periodTotals, totalBalance, type TxLike } from "./balances";

const txs: TxLike[] = [
  { type: "income", amount: 3000000, account_id: "bank", date: "2026-11-01", category_id: "salary" },
  { type: "expense", amount: 1500000, account_id: "bank", date: "2026-11-02", category_id: "rent" },
  { type: "transfer", amount: 500000, account_id: "bank", transfer_account_id: "savings", date: "2026-11-03" },
  { type: "transfer", amount: 200000, account_id: "bank", transfer_account_id: "cash", date: "2026-11-04" },
  { type: "expense", amount: 35000, account_id: "cash", date: "2026-11-05", category_id: "groceries" },
  { type: "expense", amount: 10000, account_id: "bank", date: "2026-10-20", category_id: "food" },
];

describe("balances", () => {
  it("computes per-account balance including transfers", () => {
    expect(accountBalance(100000, "bank", txs)).toBe(100000 + 3000000 - 1500000 - 500000 - 200000 - 10000);
    expect(accountBalance(0, "savings", txs)).toBe(500000);
    expect(accountBalance(5000, "cash", txs)).toBe(5000 + 200000 - 35000);
  });

  it("transfers do not change total balance", () => {
    const accounts = [
      { id: "bank", initial_balance: 100000 },
      { id: "savings", initial_balance: 0 },
      { id: "cash", initial_balance: 5000 },
    ];
    expect(totalBalance(accounts, txs)).toBe(105000 + 3000000 - 1500000 - 35000 - 10000);
  });

  it("credit card with negative balance", () => {
    expect(accountBalance(-200000, "card", [{ type: "expense", amount: 50000, account_id: "card", date: "2026-11-01" }])).toBe(-250000);
  });

  it("period totals exclude transfers", () => {
    expect(periodTotals(txs, "2026-11-01", "2026-11-30")).toEqual({ income: 3000000, expense: 1535000, net: 1465000 });
    expect(periodTotals(txs, "2026-10-01", "2026-10-31")).toEqual({ income: 0, expense: 10000, net: -10000 });
  });

  it("percent change", () => {
    expect(percentChange(1500, 1000)).toBe(50);
    expect(percentChange(900, 1000)).toBe(-10);
    expect(percentChange(100, 0)).toBeNull();
  });

  it("rolls subcategories into parents", () => {
    const cats = [
      { id: "food", parent_id: null },
      { id: "groceries", parent_id: "food" },
      { id: "rent", parent_id: null },
    ];
    const m = expensesByCategory(txs, cats, "2026-10-01", "2026-11-30");
    expect(m.get("food")).toBe(45000);
    expect(m.get("rent")).toBe(1500000);
    expect(m.has("groceries")).toBe(false);
  });
});
