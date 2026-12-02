import type { TxLike } from "./balances";
import { addMonths, daysInMonth, makeISO, monthRange, parseISO, type ISODate } from "./dates";

export interface MonthTotals {
  /** "YYYY-MM" */
  month: string;
  income: number;
  expense: number;
}

/** Příjmy a výdaje po měsících za posledních `count` měsíců včetně aktuálního (od nejstaršího). */
export function monthlyTrend(txs: TxLike[], today: ISODate, count = 12): MonthTotals[] {
  const months: MonthTotals[] = [];
  const index = new Map<string, MonthTotals>();
  for (let i = count - 1; i >= 0; i--) {
    const m = monthRange(today, -i).start.slice(0, 7);
    const row = { month: m, income: 0, expense: 0 };
    months.push(row);
    index.set(m, row);
  }
  for (const t of txs) {
    const row = index.get(t.date.slice(0, 7));
    if (!row) continue;
    if (t.type === "income") row.income += t.amount;
    else if (t.type === "expense") row.expense += t.amount;
  }
  return months;
}

/** Míra úspor v % příjmu (zaokrouhleno na 1 desetinné místo). Null, když nebyl příjem. */
export function savingsRate(income: number, expense: number): number | null {
  if (income <= 0) return null;
  return Math.round(((income - expense) / income) * 1000) / 10;
}

/**
 * Průměrná měsíční útrata podle hlavní kategorie za posledních `months` ukončených měsíců.
 * Dělí se jen počtem měsíců, kdy už uživatel aplikaci používal (od první transakce),
 * aby nový uživatel neměl průměr „rozředěný“ prázdnými měsíci.
 */
export function averageMonthlyByCategory(
  txs: TxLike[],
  categories: { id: string; parent_id: string | null }[],
  today: ISODate,
  months = 12,
): { averages: Map<string, number>; months: number } {
  const end = monthRange(today, -1).end;
  let start = monthRange(today, -months).start;
  const first = txs.reduce<string | null>((min, t) => (!min || t.date < min ? t.date : min), null);
  if (first && first.slice(0, 8) + "01" > start) start = first.slice(0, 8) + "01";
  const span = first && start <= end ? monthDiff(start, end) + 1 : 0;
  const parentOf = new Map(categories.map((c) => [c.id, c.parent_id]));
  const sums = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "expense" || t.date < start || t.date > end) continue;
    let key = t.category_id ?? "none";
    key = parentOf.get(key) ?? key;
    sums.set(key, (sums.get(key) ?? 0) + t.amount);
  }
  const averages = new Map<string, number>();
  if (span > 0) for (const [k, v] of sums) averages.set(k, Math.round(v / span));
  return { averages, months: span };
}

function monthDiff(a: ISODate, b: ISODate): number {
  const x = parseISO(a);
  const y = parseISO(b);
  return (y.y - x.y) * 12 + (y.m - x.m);
}

/** Největší výdaje v období (sestupně). */
export function topExpenses<T extends TxLike>(txs: T[], start: ISODate, end: ISODate, n = 10): T[] {
  return txs
    .filter((t) => t.type === "expense" && t.date >= start && t.date <= end)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, n);
}

export interface CalendarDay {
  date: ISODate;
  day: number;
  expense: number;
  /** 0 = nic, 1–4 = intenzita podle kvartilů útrat v měsíci */
  level: 0 | 1 | 2 | 3 | 4;
}

/** Kalendář útrat pro měsíc daný libovolným dnem; `leading` = počet prázdných polí před 1. dnem (týden od pondělí). */
export function spendingCalendar(txs: TxLike[], anyDay: ISODate): { days: CalendarDay[]; leading: number; max: number } {
  const { y, m } = parseISO(anyDay);
  const n = daysInMonth(y, m);
  const totals = new Array<number>(n).fill(0);
  const prefix = makeISO(y, m, 1).slice(0, 8);
  for (const t of txs) if (t.type === "expense" && t.date.startsWith(prefix)) totals[parseISO(t.date).d - 1] += t.amount;
  const max = Math.max(0, ...totals);
  const days = totals.map((expense, i) => ({
    date: makeISO(y, m, i + 1),
    day: i + 1,
    expense,
    level: (expense === 0 || max === 0 ? 0 : Math.min(4, Math.ceil((expense / max) * 4))) as CalendarDay["level"],
  }));
  const weekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = neděle
  return { days, leading: (weekday + 6) % 7, max };
}

/** "2026-11" → posun o n měsíců. */
export function shiftMonth(month: string, n: number): string {
  return addMonths(month + "-01", n).slice(0, 7);
}

const SHORT = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];
export function shortMonthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${SHORT[m - 1]}${m === 1 ? " " + String(y).slice(2) : ""}`;
}
