import { describe, expect, it } from "vitest";
import { detectDelimiter, importHashes, mapRows, parseCSV, parseDate, toCSV } from "./csv";

describe("csv", () => {
  it("parses quoted fields and detects delimiter", () => {
    const text = '﻿Datum;Částka;Popis\r\n30.11.2026;"-1 234,50";"Albert; Praha"\n01.12.2026;25000;"Výplata ""listopad"""\n';
    expect(detectDelimiter(text)).toBe(";");
    expect(parseCSV(text)).toEqual([
      ["Datum", "Částka", "Popis"],
      ["30.11.2026", "-1 234,50", "Albert; Praha"],
      ["01.12.2026", "25000", 'Výplata "listopad"'],
    ]);
  });

  it("round trips export", () => {
    const rows = [["a;b", 'c"d', "e\nf", 5]];
    expect(parseCSV(toCSV(rows), ";")).toEqual([["a;b", 'c"d', "e\nf", "5"]]);
  });

  it("parses dates", () => {
    expect(parseDate("30.11.2026")).toBe("2026-11-30");
    expect(parseDate("30. 11. 2026")).toBe("2026-11-30");
    expect(parseDate("2026-11-30")).toBe("2026-11-30");
    expect(parseDate("1/2/26")).toBe("2026-02-01");
    expect(parseDate("30.11.2026 14:05")).toBe("2026-11-30");
    expect(parseDate("31.02.2026")).toBeNull();
  });

  it("maps rows with sign → type", () => {
    const rows = parseCSV("d;a;p\n30.11.2026;-150,00;Albert\nx;1;y\n29.11.2026;30000;Výplata", ";");
    const r = mapRows(rows, { date: 0, amount: 1, description: 2 }, true);
    expect(r.rows).toEqual([
      { date: "2026-11-30", amount: 15000, type: "expense", note: "Albert" },
      { date: "2026-11-29", amount: 3000000, type: "income", note: "Výplata" },
    ]);
    expect(r.errors).toEqual([{ line: 3, reason: "Neplatné datum" }]);
  });

  it("hashes are stable and distinguish identical rows in one batch", () => {
    const row = { date: "2026-11-30", amount: 100, type: "expense" as const, note: "Káva" };
    const h = importHashes("acc", [row, row]);
    expect(h[0]).not.toBe(h[1]);
    expect(importHashes("acc", [row, row])).toEqual(h);
  });
});
