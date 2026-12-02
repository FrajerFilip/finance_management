import { makeConverter, txsInBase, type Converter } from "./domain/currency";
import type { TxLike } from "./domain/balances";
import type { AccountWithBalance, ExchangeRate } from "./types";

/** Kontext pro přepočet částek z měn účtů na hlavní měnu profilu. */
export function moneyContext(base: string, accounts: { id: string; currency: string }[], rates: ExchangeRate[]) {
  const conv = makeConverter(rates, base);
  const accCur = new Map(accounts.map((a) => [a.id, a.currency]));
  return {
    conv,
    accCur,
    /** transakce přepočtené na hlavní měnu (bez těch, kde chybí kurz) */
    inBase<T extends TxLike>(txs: T[]) {
      return txsInBase(txs, accCur, conv);
    },
  };
}

export function totalInBase(accounts: Pick<AccountWithBalance, "balance" | "currency">[], conv: Converter): { total: number; missing: string[] } {
  let total = 0;
  const missing = new Set<string>();
  for (const a of accounts) {
    const v = conv.toBase(a.balance, a.currency);
    if (v === null) missing.add(a.currency);
    else total += v;
  }
  return { total, missing: [...missing] };
}
