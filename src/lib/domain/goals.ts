import { parseISO, type ISODate } from "./dates";

export interface GoalProgress {
  saved: number;
  target: number;
  remaining: number;
  pct: number;
  done: boolean;
}

export function goalProgress(saved: number, target: number): GoalProgress {
  const remaining = Math.max(0, target - saved);
  return { saved, target, remaining, pct: target > 0 ? Math.min(100, Math.floor((saved / target) * 100)) : 100, done: saved >= target };
}

/**
 * Počet měsíčních úložek do termínu. Počítá se aktuální měsíc i měsíc termínu
 * (dnes 2. 12., termín 31. 3. → prosinec, leden, únor, březen = 4).
 */
export function monthsUntil(today: ISODate, deadline: ISODate): number {
  if (deadline < today) return 0;
  const a = parseISO(today);
  const b = parseISO(deadline);
  return (b.y - a.y) * 12 + (b.m - a.m) + 1;
}

/** Doporučená měsíční úložka (haléře, zaokrouhleno nahoru). Null bez termínu; po termínu celý zbytek. */
export function recommendedMonthly(saved: number, target: number, today: ISODate, deadline: ISODate | null): number | null {
  const remaining = Math.max(0, target - saved);
  if (remaining === 0) return 0;
  if (!deadline) return null;
  const months = monthsUntil(today, deadline);
  return months <= 0 ? remaining : Math.ceil(remaining / months);
}
