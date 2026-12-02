import { budgetAlert, budgetStatus, type BudgetStatus } from "./domain/budgets";
import { expensesByCategory, periodTotals, type TxLike } from "./domain/balances";
import type { Budget, Category, Profile } from "./types";

export interface BudgetRow {
  budget: Budget;
  category: Category;
  status: BudgetStatus;
  alert: 80 | 100 | null;
}

export interface BudgetOverview {
  rows: BudgetRow[];
  /** Celkový rozpočet: měsíční rozpočet z profilu, jinak součet limitů kategorií. */
  overall: (BudgetStatus & { source: "profile" | "categories" }) | null;
  /** Výdaje podle hlavní kategorie v měsíci. */
  spentByCategory: Map<string, number>;
}

export function budgetOverview(profile: Profile, budgets: Budget[], categories: Category[], txs: TxLike[], start: string, end: string): BudgetOverview {
  const spentByCategory = expensesByCategory(txs, categories, start, end);
  const cat = new Map(categories.map((c) => [c.id, c]));
  const rows = budgets
    .filter((b) => cat.has(b.category_id))
    .map((b) => {
      const status = budgetStatus(spentByCategory.get(b.category_id) ?? 0, b.limit_amount);
      return { budget: b, category: cat.get(b.category_id)!, status, alert: budgetAlert(status) };
    })
    .sort((a, b) => b.status.spent / b.status.limit - a.status.spent / a.status.limit);
  const spentTotal = periodTotals(txs, start, end).expense;
  const limit = profile.monthly_budget ?? (rows.length ? rows.reduce((s, r) => s + r.budget.limit_amount, 0) : null);
  return {
    rows,
    overall: limit ? { ...budgetStatus(spentTotal, limit), source: profile.monthly_budget ? "profile" : "categories" } : null,
    spentByCategory,
  };
}
