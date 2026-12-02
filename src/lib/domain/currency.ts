import type { ExchangeRate } from "../types";
import type { TxLike } from "./balances";

/** Kurzovní lístek ČNB (denni_kurz.txt) → kurzy CZK za 1 jednotku. */
export function parseCnbRates(text: string): { date: string | null; rates: Map<string, number> } {
  const lines = text.trim().split(/\r?\n/);
  const d = lines[0]?.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  const rates = new Map<string, number>();
  for (const line of lines.slice(2)) {
    const [, , qty, code, rate] = line.split("|");
    const q = Number(qty);
    const r = Number((rate ?? "").replace(",", "."));
    if (/^[A-Z]{3}$/.test(code ?? "") && q > 0 && r > 0) rates.set(code, r / q);
  }
  return { date: d ? `${d[3]}-${d[2]}-${d[1]}` : null, rates };
}

/** Převodník mezi měnami přes CZK (kurzy = CZK za 1 jednotku, CZK = 1). */
export function makeConverter(rates: Pick<ExchangeRate, "currency" | "rate">[], base: string) {
  const czk = new Map(rates.map((r) => [r.currency, r.rate]));
  czk.set("CZK", 1);
  const has = (c: string) => czk.has(c);
  /** Haléře v měně `from` → haléře v hlavní měně; null když chybí kurz. */
  const toBase = (amount: number, from: string): number | null => {
    if (from === base) return amount;
    const a = czk.get(from);
    const b = czk.get(base);
    if (!a || !b) return null;
    return Math.round((amount * a) / b);
  };
  const convert = (amount: number, from: string, to: string): number | null => {
    if (from === to) return amount;
    const a = czk.get(from);
    const b = czk.get(to);
    if (!a || !b) return null;
    return Math.round((amount * a) / b);
  };
  return { base, has, toBase, convert };
}

export type Converter = ReturnType<typeof makeConverter>;

/**
 * Transakce přepočtené na hlavní měnu (pro součty, grafy, rozpočty).
 * Transakce v měně bez kurzu se vynechají a jejich měny se vrátí v `missing`.
 */
export function txsInBase<T extends TxLike>(txs: T[], accountCurrency: Map<string, string>, conv: Converter): { txs: T[]; missing: string[] } {
  const missing = new Set<string>();
  const out: T[] = [];
  for (const t of txs) {
    const cur = accountCurrency.get(t.account_id) ?? conv.base;
    const v = conv.toBase(t.amount, cur);
    if (v === null) {
      missing.add(cur);
      continue;
    }
    out.push(v === t.amount ? t : { ...t, amount: v });
  }
  return { txs: out, missing: [...missing].sort() };
}
