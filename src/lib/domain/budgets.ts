import { parseISO, type ISODate } from "./dates";

export type BudgetLevel = "ok" | "warn" | "over";

export interface BudgetStatus {
  spent: number;
  limit: number;
  remaining: number;
  /** Čerpání v procentech (zaokrouhleno na celé). */
  pct: number;
  /** zelená < 80 %, oranžová 80–100 %, červená > 100 % */
  level: BudgetLevel;
}

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  const ratio = limit > 0 ? spent / limit : spent > 0 ? Infinity : 0;
  const level: BudgetLevel = ratio > 1 ? "over" : ratio >= 0.8 ? "warn" : "ok";
  return { spent, limit, remaining: limit - spent, pct: Number.isFinite(ratio) ? Math.round(ratio * 100) : 999, level };
}

/** Které hranice upozornění (80 %, 100 %) už čerpání překročilo. */
export function budgetAlert(s: BudgetStatus): 80 | 100 | null {
  if (s.limit <= 0) return null;
  if (s.spent >= s.limit) return 100;
  if (s.spent * 5 >= s.limit * 4) return 80;
  return null;
}

/** Zbývající dny v měsíci včetně dneška (30. 11. → 1). */
export function daysLeftInMonth(today: ISODate, monthEnd: ISODate): number {
  return Math.max(0, parseISO(monthEnd).d - parseISO(today).d + 1);
}

/**
 * Bezpečná denní útrata = zbývající rozpočet ÷ zbývající dny v měsíci (včetně dneška).
 * Výsledek v haléřích, zaokrouhlený dolů; při vyčerpaném rozpočtu 0.
 */
export function safeDailySpend(remaining: number, today: ISODate, monthEnd: ISODate): number {
  const days = daysLeftInMonth(today, monthEnd);
  if (remaining <= 0 || days === 0) return 0;
  return Math.floor(remaining / days);
}
