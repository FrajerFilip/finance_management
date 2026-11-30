import { addDays, addMonths, parseISO, type ISODate } from "./dates";
import type { RecurringFrequency } from "../types";

export interface RecurrenceRule {
  frequency: RecurringFrequency;
  interval_count: number;
  start_date: ISODate;
  end_date?: ISODate | null;
}

/** Další výskyt po `date`. Měsíční/roční opakování drží den z `start_date` (31. → konec měsíce). */
export function nextOccurrence(date: ISODate, rule: RecurrenceRule): ISODate {
  const n = Math.max(1, rule.interval_count);
  const anchor = parseISO(rule.start_date).d;
  switch (rule.frequency) {
    case "daily":
      return addDays(date, n);
    case "weekly":
      return addDays(date, 7 * n);
    case "monthly":
      return addMonths(date, n, anchor);
    case "yearly":
      return addMonths(date, 12 * n, anchor);
  }
}

/**
 * Všechny výskyty od `nextDate` do `until` (včetně), které je potřeba zapsat,
 * a nové `next_date` pro uložení. `limit` chrání před nekonečnými smyčkami.
 */
export function dueOccurrences(
  nextDate: ISODate,
  rule: RecurrenceRule,
  until: ISODate,
  limit = 400,
): { dates: ISODate[]; nextDate: ISODate; finished: boolean } {
  const dates: ISODate[] = [];
  let d = nextDate;
  while (d <= until && dates.length < limit) {
    if (rule.end_date && d > rule.end_date) break;
    dates.push(d);
    d = nextOccurrence(d, rule);
  }
  const finished = !!rule.end_date && d > rule.end_date;
  return { dates, nextDate: d, finished };
}

/** Přibližný měsíční ekvivalent částky (pro přehled předplatných). */
export function monthlyEquivalent(amount: number, rule: Pick<RecurrenceRule, "frequency" | "interval_count">): number {
  const n = Math.max(1, rule.interval_count);
  const perMonth = { daily: 365 / 12, weekly: 52 / 12, monthly: 1, yearly: 1 / 12 }[rule.frequency];
  return Math.round((amount * perMonth) / n);
}

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: "Denně",
  weekly: "Týdně",
  monthly: "Měsíčně",
  yearly: "Ročně",
};
