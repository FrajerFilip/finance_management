/** Peníze jsou v celém programu celá čísla v haléřích (setinách měny). */

const NBSP = /[  \s]/g;

/**
 * Převede text zadaný uživatelem / z CSV na haléře.
 * Podporuje "1 234,50", "1234.5", "-250", "1.234,50", "1,234.50", "250 Kč".
 * Vrací null, pokud text není platná částka.
 */
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(NBSP, "").replace(/(kč|czk|eur|€|\$|usd)/gi, "");
  if (!s) return null;
  let sign = 1;
  if (s.startsWith("-") || s.startsWith("−")) {
    sign = -1;
    s = s.slice(1);
  } else if (s.startsWith("+")) {
    s = s.slice(1);
  }
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart: string;
  let fracPart = "";
  if (lastComma >= 0 && lastDot >= 0) {
    // oba oddělovače: ten poslední je desetinný
    const dec = lastComma > lastDot ? "," : ".";
    const thou = dec === "," ? "." : ",";
    const [i, f = ""] = s.split(thou).join("").split(dec);
    intPart = i;
    fracPart = f;
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? "," : ".";
    const parts = s.split(sep);
    const tail = parts[parts.length - 1];
    if (parts.length > 2 || tail.length === 3) {
      if (parts.slice(1).some((p) => p.length !== 3)) return null;
      // více stejných oddělovačů nebo 3 číslice za ním → oddělovač tisíců (1.234.567, 1,234)
      intPart = parts.join("");
    } else {
      intPart = parts[0];
      fracPart = tail;
    }
  } else {
    intPart = s;
  }
  if (!/^\d+$/.test(intPart || "0") || !/^\d*$/.test(fracPart) || fracPart.length > 2) return null;
  const cents = Number(intPart || "0") * 100 + Number((fracPart + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents)) return null;
  return sign * cents;
}

const formatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(cents: number, currency = "CZK", opts: { sign?: boolean } = {}): string {
  const key = `${currency}|${opts.sign ? 1 : 0}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("cs-CZ", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: opts.sign ? "exceptZero" : "auto",
    });
    formatters.set(key, f);
  }
  return f.format(cents / 100);
}

/** Hodnota pro <input>: 123450 → "1234,50", 1000 → "10". */
export function centsToInput(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return (cents < 0 ? "-" : "") + whole + (frac ? "," + String(frac).padStart(2, "0") : "");
}
