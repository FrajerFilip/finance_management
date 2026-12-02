import { parseAmount } from "./money";
import { parseDate } from "./csv";

export interface ReceiptData {
  /** haléře */
  amount: number | null;
  date: string | null;
  merchant: string | null;
}

// pořadí = priorita (K ÚHRADĚ je spolehlivější než CELKEM, které bývá i u DPH)
const TOTAL_KEYS = [/k\s*[uú]hrad[eě]/i, /celkem\s*(k[čc]|czk)?\s*[:=]?/i, /celkov[áa]\s*[čc][áa]stka/i, /zaplaceno/i, /\bsuma\b/i, /\btotal\b/i, /platba\s*kartou/i];
const MONEY = /(\d{1,3}(?:[ . ]\d{3})+|\d+)[,.]\s?(\d{2})(?!\d)/g;
const NOT_MERCHANT = /(i[čc]o?\b|di[čc]\b|da[ňn]ov[ýy]|doklad|[úu][čc]tenk|pokladna|tel\.?|www\.|http|e-?mail|datum|[čc]as\b|eet|bkp|fik)/i;

/** OCR občas plete písmena s číslicemi uvnitř čísel (O→0, l/I→1, S→5, B→8). */
function fixDigits(line: string): string {
  return line.replace(/(?<=\d)[oO](?=[\d,.])|(?<=[\d,.])[oO](?=\d)/g, "0").replace(/(?<=\d)[lI](?=\d)/g, "1").replace(/(?<=\d)S(?=\d)/g, "5").replace(/(?<=\d)B(?=\d)/g, "8");
}

function amountsIn(line: string): number[] {
  const out: number[] = [];
  for (const m of fixDigits(line).matchAll(MONEY)) {
    const v = parseAmount(`${m[1].replace(/[ . ]/g, "")},${m[2]}`);
    if (v !== null && v > 0) out.push(v);
  }
  return out;
}

/** Vytáhne z textu účtenky částku k úhradě, datum a název obchodu. */
export function parseReceipt(text: string): ReceiptData {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let amount: number | null = null;
  outer: for (const key of TOTAL_KEYS) {
    for (let i = 0; i < lines.length; i++) {
      if (!key.test(lines[i])) continue;
      const here = amountsIn(lines[i].split(key).pop() ?? lines[i]);
      const found = here.length ? here : amountsIn(lines[i + 1] ?? "");
      if (found.length) {
        amount = found[found.length - 1];
        break outer;
      }
    }
  }
  if (amount === null) {
    const all = lines.flatMap(amountsIn);
    amount = all.length ? Math.max(...all) : null;
  }

  let date: string | null = null;
  for (const l of lines) {
    const m = l.match(/(\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4})|(\d{4}-\d{2}-\d{2})/);
    if (m) {
      date = parseDate(m[0].replace(/\s/g, ""));
      if (date) break;
    }
  }

  const merchantLine = lines.slice(0, 6).find((l) => (l.match(/\p{L}/gu)?.length ?? 0) >= 3 && !NOT_MERCHANT.test(l) && !/\d{3,}/.test(l));
  const merchant = merchantLine ? merchantLine.replace(/[^\p{L}\p{N} .,&'-]/gu, "").trim().slice(0, 40) || null : null;

  return { amount, date, merchant };
}
