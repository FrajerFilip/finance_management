import { expensesByCategory, percentChange, periodTotals, type TxLike } from "./balances";
import { savingsRate } from "./analytics";
import { daysInMonth, monthRange, parseISO } from "./dates";

export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  saved: number;
  savingsRate: number | null;
  /** změna výdajů proti předchozímu měsíci v % */
  expenseChange: number | null;
  topCategory: { id: string; amount: number; share: number } | null;
  biggest: (TxLike & { note?: string }) | null;
  transactions: number;
  /** dny bez jediného výdaje (do konce měsíce, nebo do dneška u aktuálního) */
  noSpendDays: number;
  daysCounted: number;
}

/** Souhrn měsíce „Tvůj měsíc v číslech“. `txs` musí obsahovat i předchozí měsíc kvůli srovnání. */
export function monthSummary<T extends TxLike & { note?: string }>(txs: T[], categories: { id: string; parent_id: string | null }[], month: string, today: string): MonthSummary {
  const r = monthRange(month + "-01");
  const prev = monthRange(month + "-01", -1);
  const cur = periodTotals(txs, r.start, r.end);
  const before = periodTotals(txs, prev.start, prev.end);
  const byCat = [...expensesByCategory(txs, categories, r.start, r.end).entries()].sort((a, b) => b[1] - a[1]);
  const inMonth = txs.filter((t) => t.date >= r.start && t.date <= r.end);
  const expenses = inMonth.filter((t) => t.type === "expense");
  const biggest = expenses.reduce<T | null>((m, t) => (!m || t.amount > m.amount ? t : m), null);
  const { y, m } = parseISO(r.start);
  const lastDay = today.slice(0, 7) === month ? parseISO(today).d : daysInMonth(y, m);
  const spendDays = new Set(expenses.filter((t) => parseISO(t.date).d <= lastDay).map((t) => t.date));
  return {
    month,
    income: cur.income,
    expense: cur.expense,
    saved: cur.net,
    savingsRate: savingsRate(cur.income, cur.expense),
    expenseChange: percentChange(cur.expense, before.expense),
    topCategory: byCat.length ? { id: byCat[0][0], amount: byCat[0][1], share: Math.round((byCat[0][1] / cur.expense) * 100) } : null,
    biggest,
    transactions: inMonth.length,
    noSpendDays: lastDay - spendDays.size,
    daysCounted: lastDay,
  };
}
