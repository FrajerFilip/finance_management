"use client";

import Link from "next/link";
import { Save } from "lucide-react";
import { useEffect, useState } from "react";
import { repo } from "@/lib/store";
import { isBackup } from "@/lib/store/repo";
import { backupFileName, backupToCSV, csvFileName, downloadFile, lastBackupAt, markBackedUp } from "@/lib/export";
import { formatDate, toISODate } from "@/lib/domain/dates";

const REMIND_DAYS = 14;

export async function downloadBackup() {
  const b = await repo().exportBackup();
  downloadFile(JSON.stringify(b), backupFileName(), "application/json");
  markBackedUp();
}

export async function downloadCsv() {
  const b = await repo().exportBackup();
  downloadFile(backupToCSV(b), csvFileName(), "text/csv;charset=utf-8");
}

/** Připomínka zálohy – jen v lokálním režimu, kde data nejsou nikde jinde. */
export function BackupReminder({ hasData }: { hasData: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (repo().kind !== "local" || !hasData) return;
    const last = lastBackupAt();
    setShow(!last || Date.now() - last.getTime() > REMIND_DAYS * 86400000);
  }, [hasData]);
  if (!show) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm">
      <Save size={18} strokeWidth={1.5} className="shrink-0 text-muted" aria-hidden />
      <span className="flex-1">Data máš jen v tomto zařízení. Stáhni si zálohu, ať o ně nepřijdeš</span>
      <button
        className="font-medium text-brand"
        onClick={async () => {
          await downloadBackup();
          setShow(false);
        }}
      >
        Zálohovat
      </button>
    </div>
  );
}

export function BackupPanel() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [last, setLast] = useState<Date | null>(null);
  const local = repo().kind === "local";
  useEffect(() => setLast(lastBackupAt()), []);

  const restore = async (file: File | undefined) => {
    setMsg(null);
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!isBackup(data)) throw new Error("Soubor není záloha této aplikace.");
      if (local && !confirm(`Obnovit zálohu z ${formatDate(data.exported_at.slice(0, 10))}? Současná data v tomto zařízení se nahradí.`)) return;
      await repo().restoreBackup(data);
      setMsg({ ok: true, text: `Obnoveno: ${data.transactions.length} transakcí, ${data.accounts.length} účtů.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Obnovení se nezdařilo." });
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {local ? "Data máš uložená jen v tomto prohlížeči. Záloha je soubor, ze kterého je obnovíš i na jiném zařízení." : "Data jsou uložená v cloudu. Zálohu si můžeš stáhnout i tak."}
        {last && ` Poslední záloha: ${formatDate(toISODate(last))}.`}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-primary" onClick={() => downloadBackup().then(() => setLast(new Date()))}>
          Stáhnout zálohu
        </button>
        <label className="btn-ghost cursor-pointer">
          Obnovit
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <button className="btn-ghost w-full" onClick={downloadCsv}>
        Export do CSV (Excel)
      </button>
      {msg && (
        <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-income/10" : "bg-expense/10 text-expense"}`}>
          {msg.text}{" "}
          {msg.ok && (
            <Link href="/" className="font-medium text-brand">
              Na přehled
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
