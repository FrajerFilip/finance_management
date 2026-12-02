import type { TxLike } from "./balances";
import { addDays, monthRange } from "./dates";
import { savingsRate } from "./analytics";
import { budgetStatus } from "./budgets";
import { expensesByCategory, periodTotals } from "./balances";

export const DEFAULT_WASTEFUL = ["Zábava", "Restaurace", "Rozvoz"];

/** Vybrané kategorie včetně jejich podkategorií. */
export function expandCategories(ids: string[], categories: { id: string; parent_id: string | null }[]): Set<string> {
  const set = new Set(ids);
  for (const c of categories) if (c.parent_id && set.has(c.parent_id)) set.add(c.id);
  return set;
}

export interface Streak {
  current: number;
  best: number;
  /** poslední den se „zbytečnou“ útratou */
  lastSlip: string | null;
}

/**
 * Série dní bez výdaje ve „zbytečných“ kategoriích. Počítá se od `start`
 * (začátek používání aplikace) do dneška včetně.
 */
export function noSpendStreak(txs: TxLike[], wasteful: Set<string>, start: string, today: string): Streak {
  const slips = new Set(txs.filter((t) => t.type === "expense" && t.category_id && wasteful.has(t.category_id) && t.date >= start && t.date <= today).map((t) => t.date));
  let current = 0;
  for (let d = today; d >= start && !slips.has(d); d = addDays(d, -1)) current++;
  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    run = slips.has(d) ? 0 : run + 1;
    if (run > best) best = run;
  }
  const lastSlip = [...slips].sort().pop() ?? null;
  return { current, best, lastSlip };
}

export interface Badge {
  id: string;
  icon: string;
  title: string;
  description: string;
  earned: boolean;
  /** 0–1, pro zatím nezískané odznaky */
  progress: number;
}

export interface BadgeInput {
  txs: TxLike[];
  categories: { id: string; parent_id: string | null }[];
  streak: Streak;
  goals: { saved: number; target_amount: number }[];
  budgets: { category_id: string; limit_amount: number }[];
  debts: { direction: string; amount: number; paid: number; closed: boolean }[];
  today: string;
}

export function badges(i: BadgeInput): Badge[] {
  const tx = i.txs.length;
  const months = new Set(i.txs.map((t) => t.date.slice(0, 7)));
  // ukončené měsíce s pohyby
  const completed = [...months].filter((m) => m < i.today.slice(0, 7)).sort();
  const rates = completed.map((m) => {
    const r = monthRange(m + "-01");
    const p = periodTotals(i.txs, r.start, r.end);
    return savingsRate(p.income, p.expense);
  });
  const budgetMonths = i.budgets.length
    ? completed.filter((m) => {
        const r = monthRange(m + "-01");
        const spent = expensesByCategory(i.txs, i.categories, r.start, r.end);
        return i.budgets.every((b) => budgetStatus(spent.get(b.category_id) ?? 0, b.limit_amount).level !== "over");
      })
    : [];
  const myDebts = i.debts.filter((d) => d.direction === "i_owe");
  const goalDone = i.goals.some((g) => g.saved >= g.target_amount);
  const bestGoal = Math.max(0, ...i.goals.map((g) => g.saved / g.target_amount));
  const b = (id: string, icon: string, title: string, description: string, earned: boolean, progress: number): Badge => ({ id, icon, title, description, earned, progress: earned ? 1 : Math.max(0, Math.min(0.99, progress)) });
  return [
    b("first", "first", "První krok", "Zapiš první transakci", tx > 0, 0),
    b("week", "flame", "Týden bez zbytečností", "7 dní v řadě bez zbytečné útraty", i.streak.best >= 7, i.streak.best / 7),
    b("month", "trophy", "Měsíc bez zbytečností", "30 dní v řadě bez zbytečné útraty", i.streak.best >= 30, i.streak.best / 30),
    b("goal", "piggy", "Cíl splněn", "Naspoř celou částku na spořicí cíl", goalDone, bestGoal),
    b("budget", "target", "Rozpočtář", "Celý měsíc bez překročení limitů kategorií", budgetMonths.length > 0, 0),
    b("saver", "gem", "Šetřílek", "Ušetři aspoň 20 % příjmů za měsíc", rates.some((r) => r !== null && r >= 20), Math.max(0, ...rates.map((r) => (r ?? 0) / 20))),
    b("regular", "calendar", "Pravidelný", "Zapisuj útraty 3 různé měsíce", months.size >= 3, months.size / 3),
    b("hundred", "hundred", "Stovka", "Zapiš 100 transakcí", tx >= 100, tx / 100),
    b("debtfree", "feather", "Bez dluhů", "Splať všechno, co dlužíš", myDebts.length > 0 && myDebts.every((d) => d.closed || d.paid >= d.amount), myDebts.length ? myDebts.reduce((s, d) => s + Math.min(d.paid, d.amount), 0) / myDebts.reduce((s, d) => s + d.amount, 0) : 0),
  ];
}
