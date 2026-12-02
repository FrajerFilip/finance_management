import { toCSV } from "./domain/csv";
import { centsToInput } from "./domain/money";
import { todayISO } from "./domain/dates";
import { ACCOUNT_TYPE_LABELS, TX_TYPE_LABELS } from "./types";
import type { Backup } from "./store/repo";

/** CSV se všemi transakcemi a pod nimi účty (oddělovač ;, UTF-8 s BOM – otevře se v Excelu). */
export function backupToCSV(b: Backup): string {
  const acc = new Map(b.accounts.map((a) => [a.id, a]));
  const cat = new Map(b.categories.map((c) => [c.id, c]));
  const rows: (string | number)[][] = [["Datum", "Typ", "Částka", "Měna", "Účet", "Cílový účet", "Kategorie", "Podkategorie", "Poznámka", "Opakovaná", "Firemní", "Štítky"]];
  const txs = [...b.transactions].sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : x.created_at < y.created_at ? -1 : 1));
  for (const t of txs) {
    const c = t.category_id ? cat.get(t.category_id) : undefined;
    const parent = c?.parent_id ? cat.get(c.parent_id) : undefined;
    const amount = Number(t.amount);
    rows.push([
      t.date,
      TX_TYPE_LABELS[t.type],
      centsToInput(t.type === "expense" ? -amount : amount),
      acc.get(t.account_id)?.currency ?? b.profile.currency,
      acc.get(t.account_id)?.name ?? "",
      t.transfer_account_id ? (acc.get(t.transfer_account_id)?.name ?? "") : "",
      parent ? parent.name : (c?.name ?? ""),
      parent ? (c?.name ?? "") : "",
      t.note,
      t.recurring_id ? "ano" : "",
      t.business ? "ano" : "",
      (t.tags ?? []).join(", "),
    ]);
  }
  rows.push([], ["Účet", "Typ", "Počáteční zůstatek", "Měna", "Archivovaný"]);
  for (const a of b.accounts) rows.push([a.name, ACCOUNT_TYPE_LABELS[a.type], centsToInput(Number(a.initial_balance)), a.currency, a.archived ? "ano" : ""]);
  return toCSV(rows);
}

export function downloadFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const csvFileName = () => `finance-export-${todayISO()}.csv`;
export const backupFileName = () => `finance-zaloha-${todayISO()}.json`;

const LAST_BACKUP_KEY = "finance:last-backup";

export function markBackedUp() {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {}
}

export function lastBackupAt(): Date | null {
  try {
    const v = localStorage.getItem(LAST_BACKUP_KEY);
    return v ? new Date(v) : null;
  } catch {
    return null;
  }
}

/** Export firemních transakcí za rok + souhrn (podklad pro daňové přiznání OSVČ). */
export function businessCSV(b: Backup, year: number, summary: { income: number; expense: number; profit: number }): string {
  const acc = new Map(b.accounts.map((a) => [a.id, a]));
  const cat = new Map(b.categories.map((c) => [c.id, c]));
  const rows: (string | number)[][] = [["Datum", "Typ", "Částka", "Měna", "Kategorie", "Popis", "Štítky", "Účet"]];
  const txs = b.transactions.filter((t) => t.business && t.type !== "transfer" && t.date.startsWith(`${year}-`)).sort((x, y) => x.date.localeCompare(y.date));
  for (const t of txs) {
    const c = t.category_id ? cat.get(t.category_id) : undefined;
    const parent = c?.parent_id ? cat.get(c.parent_id) : undefined;
    rows.push([
      t.date,
      t.type === "income" ? "Příjem" : "Výdaj",
      centsToInput(Number(t.amount)),
      acc.get(t.account_id)?.currency ?? b.profile.currency,
      c ? (parent ? `${parent.name} › ${c.name}` : c.name) : "",
      t.note,
      (t.tags ?? []).join(", "),
      acc.get(t.account_id)?.name ?? "",
    ]);
  }
  rows.push([], ["Souhrn " + year, "", "", b.profile.currency], ["Příjmy", "", centsToInput(summary.income)], ["Výdaje", "", centsToInput(summary.expense)], ["Rozdíl (zisk)", "", centsToInput(summary.profit)]);
  return toCSV(rows);
}
