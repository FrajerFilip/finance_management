/** Dělení útrat ve skupině (ve stylu Splitwise). Člen "me" je uživatel aplikace. */

export const ME = "me";

export interface Share {
  member_id: string;
  amount: number;
}

export interface SplitEntryLike {
  kind: "expense" | "settlement";
  amount: number;
  paid_by: string;
  /** U výdaje: kolik z částky připadá na koho. U vyrovnání: jeden příjemce. */
  shares: Share[];
}

/**
 * Rozdělí částku rovným dílem. Haléře navíc (zbytek po dělení) dostanou
 * první členové v pořadí, takže součet vždy přesně sedí.
 */
export function splitEqually(amount: number, memberIds: string[]): Share[] {
  if (memberIds.length === 0) return [];
  const base = Math.floor(amount / memberIds.length);
  let rest = amount - base * memberIds.length;
  return memberIds.map((member_id) => ({ member_id, amount: base + (rest-- > 0 ? 1 : 0) }));
}

/** Ověří, že podíly dávají dohromady celou částku a nejsou záporné. */
export function validShares(amount: number, shares: Share[]): boolean {
  return shares.length > 0 && shares.every((s) => Number.isInteger(s.amount) && s.amount >= 0) && shares.reduce((a, s) => a + s.amount, 0) === amount;
}

/**
 * Saldo každého člena: kladné = ostatní mu dluží, záporné = dluží on.
 * Výdaj: plátce +částka, každý podíl −podíl. Vyrovnání: plátce +částka, příjemce −částka.
 */
export function balances(entries: SplitEntryLike[], memberIds: string[]): Map<string, number> {
  const b = new Map(memberIds.map((m) => [m, 0]));
  const add = (m: string, v: number) => b.set(m, (b.get(m) ?? 0) + v);
  for (const e of entries) {
    add(e.paid_by, e.amount);
    for (const s of e.shares) add(s.member_id, -s.amount);
  }
  return b;
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/** Minimální (hladový) seznam plateb, které vyrovnají všechna salda. */
export function settleUp(bal: Map<string, number>): Transfer[] {
  const debtors = [...bal].filter(([, v]) => v < 0).map(([m, v]) => ({ m, v: -v }));
  const creditors = [...bal].filter(([, v]) => v > 0).map(([m, v]) => ({ m, v }));
  debtors.sort((a, b) => b.v - a.v || a.m.localeCompare(b.m));
  creditors.sort((a, b) => b.v - a.v || a.m.localeCompare(b.m));
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const x = Math.min(debtors[i].v, creditors[j].v);
    if (x > 0) out.push({ from: debtors[i].m, to: creditors[j].m, amount: x });
    debtors[i].v -= x;
    creditors[j].v -= x;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}
