import { parseAmount } from "./money";
import { isValidISODate, makeISO } from "./dates";

/** Odhad oddělovače podle první řádky (; je u českých bank nejčastější). */
export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const candidates = [";", ",", "\t", "|"];
  let best = ";";
  let bestCount = -1;
  for (const c of candidates) {
    const count = countOutsideQuotes(firstLine, c);
    if (count > bestCount) {
      best = c;
      bestCount = count;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, ch: string): number {
  let inQ = false;
  let n = 0;
  for (const c of line) {
    if (c === '"') inQ = !inQ;
    else if (c === ch && !inQ) n++;
  }
  return n;
}

/** RFC 4180 parser (uvozovky, zdvojené uvozovky, nové řádky v poli). */
export function parseCSV(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  return rows;
}

function escapeField(v: string, delimiter: string): string {
  return /["\r\n]/.test(v) || v.includes(delimiter) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCSV(rows: (string | number | null | undefined)[][], delimiter = ";"): string {
  return "﻿" + rows.map((r) => r.map((v) => escapeField(v == null ? "" : String(v), delimiter)).join(delimiter)).join("\r\n") + "\r\n";
}

/** Rozpozná "30.11.2026", "30. 11. 2026", "2026-11-30", "30/11/2026", "30.11.26". */
export function parseDate(input: string): string | null {
  const s = input.trim().split(/[ T]\d{1,2}:\d{2}/)[0].trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{2,4})$/) ?? s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return valid(y, +m[2], +m[1]);
  }
  return null;
}

function valid(y: number, m: number, d: number): string | null {
  const iso = makeISO(y, m, d);
  return isValidISODate(iso) ? iso : null;
}

export interface ColumnMapping {
  date: number;
  amount: number;
  description: number;
}

export interface ImportedRow {
  date: string;
  /** haléře, kladné */
  amount: number;
  type: "income" | "expense";
  note: string;
}

export interface ImportResult {
  rows: ImportedRow[];
  errors: { line: number; reason: string }[];
}

/** Převede řádky CSV podle mapování sloupců. Záporná částka = výdaj, kladná = příjem. */
export function mapRows(rows: string[][], mapping: ColumnMapping, hasHeader: boolean): ImportResult {
  const out: ImportedRow[] = [];
  const errors: ImportResult["errors"] = [];
  rows.forEach((r, idx) => {
    if (hasHeader && idx === 0) return;
    const line = idx + 1;
    const date = parseDate(r[mapping.date] ?? "");
    const amount = parseAmount(r[mapping.amount] ?? "");
    if (!date) return errors.push({ line, reason: "Neplatné datum" });
    if (amount === null || amount === 0) return errors.push({ line, reason: "Neplatná částka" });
    out.push({
      date,
      amount: Math.abs(amount),
      type: amount < 0 ? "expense" : "income",
      note: (mapping.description >= 0 ? r[mapping.description] ?? "" : "").trim().slice(0, 500),
    });
  });
  return { rows: out, errors };
}

/** Stabilní otisk řádku importu – opakovaný import stejného výpisu nevytvoří duplicity. */
export function importHash(accountId: string, row: ImportedRow, occurrence: number): string {
  const s = `${accountId}|${row.date}|${row.type}|${row.amount}|${row.note}|${occurrence}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

/** Otisky pro celou dávku – stejné řádky v jednom výpisu dostanou pořadové číslo. */
export function importHashes(accountId: string, rows: ImportedRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const k = `${r.date}|${r.type}|${r.amount}|${r.note}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return importHash(accountId, r, n);
  });
}
