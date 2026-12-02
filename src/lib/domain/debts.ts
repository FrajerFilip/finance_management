export interface DebtLike {
  amount: number;
  due_date: string | null;
  closed: boolean;
}

export interface DebtStatus {
  paid: number;
  remaining: number;
  pct: number;
  /** splaceno (zbývá 0) nebo ručně uzavřeno */
  settled: boolean;
  overdue: boolean;
}

/** Stav dluhu/půjčky podle splátek (haléře). Přeplatek se počítá jako splaceno. */
export function debtStatus(d: DebtLike, payments: { amount: number }[], today: string): DebtStatus {
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, d.amount - paid);
  const settled = d.closed || remaining === 0;
  return {
    paid,
    remaining,
    pct: d.amount > 0 ? Math.min(100, Math.floor((paid / d.amount) * 100)) : 100,
    settled,
    overdue: !settled && !!d.due_date && d.due_date < today,
  };
}
