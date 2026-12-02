import type { TxLike } from "./balances";

/**
 * Paušální výdaje OSVČ (§ 7 odst. 7 ZDP) a jejich stropy v Kč – stav pro zdaňovací
 * období od roku 2024 (strop = procento z příjmu 2 000 000 Kč). Slouží jen pro orientační
 * srovnání, nejde o daňové poradenství.
 */
export const FLAT_RATES = [
  { pct: 80, cap: 160_000_000, label: "80 % – řemeslné živnosti, zemědělství" },
  { pct: 60, cap: 120_000_000, label: "60 % – ostatní živnosti" },
  { pct: 40, cap: 80_000_000, label: "40 % – svobodná povolání, autorská práva" },
  { pct: 30, cap: 60_000_000, label: "30 % – pronájem majetku v obchodním majetku" },
] as const;

export function flatRateExpenses(income: number, pct: number, cap: number): number {
  return Math.min(Math.floor((income * pct) / 100), cap);
}

export interface BusinessSummary {
  income: number;
  expense: number;
  profit: number;
  byMonth: { month: string; income: number; expense: number }[];
  byTag: Map<string, { income: number; expense: number }>;
}

export function businessSummary<T extends TxLike & { business?: boolean; tags?: string[] }>(txs: T[], year: number): BusinessSummary {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, "0")}`, income: 0, expense: 0 }));
  const byTag = new Map<string, { income: number; expense: number }>();
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (!t.business || !t.date.startsWith(`${year}-`) || t.type === "transfer") continue;
    const m = months[Number(t.date.slice(5, 7)) - 1];
    const key = t.type === "income" ? "income" : "expense";
    m[key] += t.amount;
    if (key === "income") income += t.amount;
    else expense += t.amount;
    for (const tag of t.tags ?? []) {
      const e = byTag.get(tag) ?? { income: 0, expense: 0 };
      e[key] += t.amount;
      byTag.set(tag, e);
    }
  }
  return { income, expense, profit: income - expense, byMonth: months, byTag };
}

/** "faktura, Auto ,auto" → ["faktura", "Auto"] (bez duplicit bez ohledu na velikost písmen) */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(",")) {
    const t = raw.trim().replace(/\s+/g, " ").slice(0, 30);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out.slice(0, 10);
}
