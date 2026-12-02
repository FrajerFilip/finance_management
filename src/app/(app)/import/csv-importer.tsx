"use client";

import { FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { repo } from "@/lib/store";
import { mapRows, parseCSV, type ColumnMapping } from "@/lib/domain/csv";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { matchRule } from "@/lib/domain/rules";

function guess(header: string[], words: string[]): number {
  return header.findIndex((h) => words.some((w) => h.toLowerCase().includes(w)));
}

async function readFile(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buf);
  // Některé české banky exportují ve Windows-1250.
  return utf8.includes("�") ? new TextDecoder("windows-1250").decode(buf) : utf8;
}

export function CsvImporter({ accounts }: { accounts: { id: string; name: string }[] }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<ColumnMapping>({ date: 0, amount: 1, description: 2 });
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const onFile = async (file: File | undefined) => {
    setResult(null);
    setError(null);
    if (!file) return;
    if (file.size > 5_000_000) return setError("Soubor je příliš velký (max. 5 MB).");
    const parsed = parseCSV(await readFile(file));
    if (parsed.length === 0) return setError("Soubor je prázdný.");
    const header = parsed[0];
    const d = guess(header, ["datum", "date", "zaúčtování", "splatnost"]);
    const a = guess(header, ["částka", "castka", "amount", "objem", "suma"]);
    const p = guess(header, ["popis", "poznámka", "zpráva", "protistrana", "název", "description", "merchant", "obchodník"]);
    setMapping({ date: Math.max(0, d), amount: a >= 0 ? a : Math.min(1, header.length - 1), description: p >= 0 ? p : -1 });
    setHasHeader(d >= 0 || a >= 0);
    setRows(parsed);
    setFileName(file.name);
  };

  const mapped = useMemo(() => (rows ? mapRows(rows, mapping, hasHeader) : null), [rows, mapping, hasHeader]);
  const columns = rows ? rows[0].map((h, i) => (hasHeader ? h || `Sloupec ${i + 1}` : `Sloupec ${i + 1} (${h.slice(0, 15)})`)) : [];

  const submit = () =>
    start(async () => {
      if (!mapped?.rows.length) return;
      setError(null);
      let inserted: number, skipped: number;
      let categorized = 0;
      try {
        // Automatická kategorizace podle pravidel (Více → Pravidla).
        const [rules, categories] = await Promise.all([repo().listRules(), repo().listCategories()]);
        const typeOf = new Map(categories.map((c) => [c.id, c.type]));
        const rows = mapped.rows.map((r) => {
          const rule = matchRule(r.note, rules.filter((x) => typeOf.get(x.category_id) === r.type));
          if (rule) categorized++;
          return { ...r, category_id: rule?.category_id ?? null };
        });
        ({ inserted, skipped } = await repo().importTransactions(accountId, rows));
      } catch (e) {
        return setError("Import se nezdařil: " + (e instanceof Error ? e.message : ""));
      }
      setResult(`Importováno ${inserted} transakcí${skipped ? `, ${skipped} už v aplikaci bylo` : ""}.${categorized ? ` Automaticky zařazeno podle pravidel: ${categorized}.` : ""}`);
      setRows(null);
    });

  const select = (key: keyof ColumnMapping, label: string, optional = false) => (
    <label>
      <span className="label">{label}</span>
      <select className="input" value={mapping[key]} onChange={(e) => setMapping({ ...mapping, [key]: Number(e.target.value) })}>
        {optional && <option value={-1}>— nepoužít —</option>}
        {columns.map((c, i) => (
          <option key={i} value={i}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );

  if (accounts.length === 0) return <p>Nejdřív si vytvoř účet</p>;

  return (
    <div className="space-y-4">
      {result && (
        <div className="rounded-xl bg-income/10 p-3 text-sm">
          {result}{" "}
          <Link className="font-medium text-brand" href="/transakce">
            Zobrazit transakce
          </Link>
        </div>
      )}
      <label className="card flex cursor-pointer flex-col items-center gap-1 border-dashed p-6 text-center">
        <FileSpreadsheet size={28} strokeWidth={1.5} className="text-muted" />
        <span className="font-medium">{fileName || "Vybrat soubor CSV"}</span>
        <span className="text-sm text-muted">Datum, částka (záporná = výdaj) a popis</span>
        <input
          type="file"
          accept=".csv,text/csv,text/plain"
          className="sr-only"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = ""; // umožní znovu vybrat stejný soubor
          }}
        />
      </label>
      {error && <p className="rounded-xl bg-expense/10 p-3 text-sm text-expense">{error}</p>}

      {rows && mapped && (
        <>
          <div className="card grid grid-cols-2 gap-3 p-4">
            <h2 className="col-span-2 font-medium">Mapování sloupců</h2>
            {select("date", "Datum")}
            {select("amount", "Částka")}
            {select("description", "Popis", true)}
            <label>
              <span className="label">Na účet</span>
              <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} /> První řádek je záhlaví
            </label>
          </div>

          <div className="card overflow-hidden">
            <p className="border-b border-line px-4 py-2 text-sm text-muted">
              Náhled: {mapped.rows.length} platných řádků{mapped.errors.length > 0 && `, ${mapped.errors.length} přeskočeno`}
            </p>
            <ul className="max-h-72 divide-y divide-line overflow-auto text-sm">
              {mapped.rows.slice(0, 50).map((r, i) => (
                <li key={i} className="flex gap-3 px-4 py-2">
                  <span className="num w-24 shrink-0 text-muted">{formatDate(r.date)}</span>
                  <span className="flex-1 truncate">{r.note || "—"}</span>
                  <span className={`num money whitespace-nowrap ${r.type === "income" ? "text-income" : "text-expense"}`}>
                    {formatMoney(r.type === "expense" ? -r.amount : r.amount)}
                  </span>
                </li>
              ))}
            </ul>
            {mapped.errors.length > 0 && (
              <p className="border-t border-line px-4 py-2 text-xs text-muted">
                Přeskočené řádky: {mapped.errors.slice(0, 10).map((e) => `${e.line} (${e.reason.toLowerCase()})`).join(", ")}
                {mapped.errors.length > 10 && "…"}
              </p>
            )}
          </div>

          <button className="btn-primary w-full py-3" disabled={pending || mapped.rows.length === 0} onClick={submit}>
            {pending ? "Importuji…" : `Importovat ${mapped.rows.length} transakcí`}
          </button>
          <p className="text-xs text-muted">Kategorie se doplní podle tvých pravidel (Více → Pravidla kategorizace). Zbytek zařadíš v detailu transakce – aplikace ti pak nabídne vytvořit pravidlo.</p>
        </>
      )}
    </div>
  );
}
