/** Datumy se ukládají jako ISO řetězec "YYYY-MM-DD" (bez času a časové zóny). */

export type ISODate = string;

export function toISODate(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Dnešní datum v časové zóně Prahy (server běží v UTC). */
export function todayISO(timeZone = "Europe/Prague"): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function parseISO(s: ISODate): { y: number; m: number; d: number } {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

export function makeISO(y: number, m: number, d: number): ISODate {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parseISO(s);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "2026-11-30" → "30. 11. 2026" */
export function formatDate(s: ISODate): string {
  const { y, m, d } = parseISO(s);
  return `${d}. ${m}. ${y}`;
}

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const WEEKDAYS = ["neděle", "pondělí", "úterý", "středa", "čtvrtek", "pátek", "sobota"];

const MONTHS_LOCATIVE = ["lednu", "únoru", "březnu", "dubnu", "květnu", "červnu", "červenci", "srpnu", "září", "říjnu", "listopadu", "prosinci"];

/** „v prosinci“ – 6. pád názvu měsíce */
export function monthLocative(m: number): string {
  return MONTHS_LOCATIVE[m - 1];
}

export function monthName(m: number): string {
  return MONTHS[m - 1];
}

/** Popisek dne pro seznam transakcí: "Dnes", "Včera" nebo "pondělí 30. 11. 2026". */
export function dayLabel(s: ISODate, today: ISODate): string {
  if (s === today) return "Dnes";
  if (s === addDays(today, -1)) return "Včera";
  const { y, m, d } = parseISO(s);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${formatDate(s)}`;
}

export function addDays(s: ISODate, days: number): ISODate {
  const { y, m, d } = parseISO(s);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return makeISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Přičte měsíce; den se ořízne na konec měsíce (31. 1. + 1 měsíc = 28./29. 2.). */
export function addMonths(s: ISODate, months: number, anchorDay?: number): ISODate {
  const { y, m, d } = parseISO(s);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const day = Math.min(anchorDay ?? d, daysInMonth(ny, nm));
  return makeISO(ny, nm, day);
}

export interface MonthRange {
  start: ISODate; // první den
  end: ISODate; // poslední den
}

export function monthRange(s: ISODate, offset = 0): MonthRange {
  const { y, m } = parseISO(s);
  const first = addMonths(makeISO(y, m, 1), offset);
  const p = parseISO(first);
  return { start: first, end: makeISO(p.y, p.m, daysInMonth(p.y, p.m)) };
}
