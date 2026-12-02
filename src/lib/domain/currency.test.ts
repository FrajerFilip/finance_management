import { describe, expect, it } from "vitest";
import { makeConverter, parseCnbRates, txsInBase } from "./currency";

const CNB = `02.12.2026 #233
země|měna|množství|kód|kurz
Austrálie|dolar|1|AUD|15,234
EMU|euro|1|EUR|25,105
Japonsko|jen|100|JPY|15,120
USA|dolar|1|USD|23,410`;

describe("currency", () => {
  it("parses ČNB daily rates incl. quantity", () => {
    const r = parseCnbRates(CNB);
    expect(r.date).toBe("2026-12-02");
    expect(r.rates.get("EUR")).toBe(25.105);
    expect(r.rates.get("JPY")).toBeCloseTo(0.1512);
    expect(r.rates.size).toBe(4);
  });

  it("converts via CZK to any base", () => {
    const czk = makeConverter([{ currency: "EUR", rate: 25 }, { currency: "USD", rate: 20 }], "CZK");
    expect(czk.toBase(10000, "EUR")).toBe(250000); // 100 € → 2 500 Kč
    expect(czk.toBase(500, "CZK")).toBe(500);
    expect(czk.toBase(100, "GBP")).toBeNull();
    const eur = makeConverter([{ currency: "EUR", rate: 25 }, { currency: "USD", rate: 20 }], "EUR");
    expect(eur.toBase(250000, "CZK")).toBe(10000);
    expect(eur.toBase(10000, "USD")).toBe(8000);
    expect(czk.convert(10000, "EUR", "USD")).toBe(12500);
  });

  it("txs in base: converted, missing reported", () => {
    const acc = new Map([
      ["cz", "CZK"],
      ["eu", "EUR"],
      ["gb", "GBP"],
    ]);
    const conv = makeConverter([{ currency: "EUR", rate: 25 }], "CZK");
    const t = (account_id: string, amount: number) => ({ type: "expense" as const, amount, account_id, date: "2026-12-01" });
    const r = txsInBase([t("cz", 100), t("eu", 100), t("gb", 100)], acc, conv);
    expect(r.txs.map((x) => x.amount)).toEqual([100, 2500]);
    expect(r.missing).toEqual(["GBP"]);
  });
});
