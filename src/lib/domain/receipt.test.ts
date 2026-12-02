import { describe, expect, it } from "vitest";
import { parseReceipt } from "./receipt";

describe("parseReceipt", () => {
  it("typical Czech supermarket receipt", () => {
    const text = `ALBERT
Albert Česká republika, s.r.o.
IČ: 44012373 DIČ: CZ44012373
Rohlík 10x 2,90 29,00
Mléko 1,5% 24,90
Máslo 250g 54,90
-----------------
CELKEM 108,80
K ÚHRADĚ Kč 108,80
Platba kartou 108,80
DPH 12% 11,66
Datum: 01.12.2026 14:32`;
    expect(parseReceipt(text)).toEqual({ amount: 10880, date: "2026-12-01", merchant: "ALBERT" });
  });

  it("total on next line, thousands separator, OCR digit noise", () => {
    const text = `Kavárna U Mostu
Daňový doklad č. 2231
Espresso 55,00
Dort 1O9,00
Celkem k úhradě:
1 2O4,00 Kč
2. 12. 2026`;
    expect(parseReceipt(text)).toEqual({ amount: 120400, date: "2026-12-02", merchant: "Kavárna U Mostu" });
  });

  it("falls back to the largest amount", () => {
    expect(parseReceipt("Lékárna\n12,50\n199,00\n35,10").amount).toBe(19900);
  });

  it("nothing recognisable", () => {
    expect(parseReceipt("~~ ### ~~")).toEqual({ amount: null, date: null, merchant: null });
  });
});
