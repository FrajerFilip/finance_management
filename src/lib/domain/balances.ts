import type { TransactionType } from "../types";

export interface TxLike {
  type: TransactionType;
  amount: number; // haléře, > 0
  account_id: string;
  transfer_account_id?: string | null;
  category_id?: string | null;
  date: string;
  /** převod mezi měnami: částka připsaná na cílový účet */
  transfer_amount?: number | null;
}

/** Vliv jedné transakce na zůstatek daného účtu. */
export function balanceEffect(tx: TxLike, accountId: string): number {
  switch (tx.type) {
    case "income":
      return tx.account_id === accountId ? tx.amount : 0;
    case "expense":
      return tx.account_id === accountId ? -tx.amount : 0;
    case "transfer":
      if (tx.account_id === accountId) return -tx.amount;
      if (tx.transfer_account_id === accountId) return tx.transfer_amount ?? tx.amount;
      return 0;
  }
}

export function accountBalance(initial: number, accountId: string, txs: TxLike[]): number {
  return txs.reduce((sum, tx) => sum + balanceEffect(tx, accountId), initial);
}

/** Celkový zůstatek – převody se vzájemně vyruší. */
export function totalBalance(accounts: { id: string; initial_balance: number }[], txs: TxLike[]): number {
  return accounts.reduce((sum, a) => sum + accountBalance(a.initial_balance, a.id, txs), 0);
}

export interface PeriodTotals {
  income: number;
  expense: number;
  /** příjmy − výdaje */
  net: number;
}

/** Součet příjmů a výdajů v období [start, end]. Převody se nepočítají. */
export function periodTotals(txs: TxLike[], start: string, end: string): PeriodTotals {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (tx.date < start || tx.date > end) continue;
    if (tx.type === "income") income += tx.amount;
    else if (tx.type === "expense") expense += tx.amount;
  }
  return { income, expense, net: income - expense };
}

/** Procentní změna (např. výdaje proti minulému měsíci). Null, když není s čím srovnávat. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export interface CategoryLike {
  id: string;
  parent_id: string | null;
}

/**
 * Výdaje podle hlavní kategorie (podkategorie se přičtou k rodiči).
 * Transakce bez kategorie spadnou pod klíč "none".
 */
export function expensesByCategory(txs: TxLike[], categories: CategoryLike[], start: string, end: string): Map<string, number> {
  const parentOf = new Map(categories.map((c) => [c.id, c.parent_id]));
  const out = new Map<string, number>();
  for (const tx of txs) {
    if (tx.type !== "expense" || tx.date < start || tx.date > end) continue;
    let key = tx.category_id ?? "none";
    const parent = parentOf.get(key);
    if (parent) key = parent;
    out.set(key, (out.get(key) ?? 0) + tx.amount);
  }
  return out;
}
