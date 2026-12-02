"use client";

import { Briefcase } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { repo, useQuery } from "@/lib/store";
import { businessSummary, flatRateExpenses, FLAT_RATES } from "@/lib/domain/business";
import { expensesByCategory } from "@/lib/domain/balances";
import { todayISO } from "@/lib/domain/dates";
import { businessCSV, downloadFile } from "@/lib/export";
import { monthTitle } from "@/components/month-switcher";
import { MissingRates } from "@/components/missing-rates";
import { moneyContext } from "@/lib/money-view";

export default function BusinessPage() {
  const today = todayISO();
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [rate, setRate] = useState(60);
  const { data } = useQuery(
    async (r) => {
      const [profile, categories, raw, accounts, rates] = await Promise.all([
        r.getProfile(),
        r.listCategories(),
        r.queryTransactions({ from: `${year}-01-01`, to: `${year}-12-31`, business: true }),
        r.listAccounts({ includeArchived: true }),
        r.listRates(),
      ]);
      const { txs, missing } = moneyContext(profile.currency, accounts, rates).inBase(raw);
      return { profile, categories, txs, missing };
    },
    [year],
  );
  if (!data) return <Skeleton />;
  const { profile, categories, txs } = data;
  const cur = profile.currency;

  if (!profile.settings?.business_mode)
    return (
      <>
        <PageHeader title="Podnikání" back="/vice" />
        <div className="card space-y-3 p-5 text-center">
          <Briefcase size={28} strokeWidth={1.5} className="mx-auto text-muted" />
          <p className="font-medium">Režim podnikání pro OSVČ</p>
          <p className="text-sm text-muted">Označuj firemní příjmy a výdaje, přidávej štítky a sleduj roční přehled a export pro daňové přiznání.</p>
          <button className="btn-primary w-full" onClick={() => repo().updateSettings({ business_mode: true })}>
            Zapnout režim podnikání
          </button>
        </div>
      </>
    );

  const s = businessSummary(txs, year);
  const flat = FLAT_RATES.find((f) => f.pct === rate)!;
  const flatExp = flatRateExpenses(s.income, flat.pct, flat.cap);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const byCat = [...expensesByCategory(txs, categories, `${year}-01-01`, `${year}-12-31`).entries()].sort((a, b) => b[1] - a[1]);
  const tags = [...s.byTag.entries()].sort((a, b) => b[1].income + b[1].expense - (a[1].income + a[1].expense));
  const exportCsv = async () => {
    const b = await repo().exportBackup();
    downloadFile(businessCSV(b, year, s), `podnikani-${year}.csv`, "text/csv;charset=utf-8");
  };

  return (
    <>
      <PageHeader
        title="Podnikání"
        back="/vice"
        action={
          <button onClick={exportCsv} className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label="Export pro daňové přiznání" title="Export CSV">
            <Download size={20} />
          </button>
        }
      />
      <MissingRates currencies={data.missing} />
      <div className="card mb-4 flex items-center justify-between px-2 py-1">
        <button className="rounded-full p-2 hover:bg-surface-2" onClick={() => setYear(year - 1)} aria-label="Předchozí rok">
          <ChevronLeft size={20} />
        </button>
        <span className="font-medium">Rok {year}</span>
        <button className="rounded-full p-2 hover:bg-surface-2 disabled:opacity-30" onClick={() => setYear(year + 1)} disabled={year >= Number(today.slice(0, 4))} aria-label="Další rok">
          <ChevronRight size={20} />
        </button>
      </div>

      {txs.length === 0 ? (
        <EmptyState icon={Briefcase} title={`V roce ${year} žádné firemní transakce`} text="Při přidávání transakce zapni přepínač „Firemní transakce“" href="/transakce/nova" cta="Přidat transakci" />
      ) : (
        <>
          <section className="card mb-4 grid grid-cols-3 gap-3 p-4">
            <div>
              <p className="text-xs text-muted">Příjmy</p>
              <Money cents={s.income} currency={cur} className="font-medium text-income" />
            </div>
            <div>
              <p className="text-xs text-muted">Výdaje</p>
              <Money cents={s.expense} currency={cur} className="font-medium text-expense" />
            </div>
            <div>
              <p className="text-xs text-muted">Rozdíl</p>
              <Money cents={s.profit} currency={cur} className={`font-medium ${s.profit < 0 ? "text-over" : ""}`} />
            </div>
          </section>

          <section className="card mb-4 space-y-3 p-4">
            <h2 className="font-medium">Skutečné výdaje vs. paušál</h2>
            <select className="input" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Paušální výdaje">
              {FLAT_RATES.map((f) => (
                <option key={f.pct} value={f.pct}>
                  {f.label}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="text-muted">Skutečné výdaje</p>
                <Money cents={s.expense} currency={cur} className="font-medium" />
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <p className="text-muted">Paušál {flat.pct} %</p>
                <Money cents={flatExp} currency={cur} className="font-medium" />
              </div>
            </div>
            <p className="text-sm">
              {flatExp > s.expense ? "Paušál vychází výhodněji" : flatExp < s.expense ? "Skutečné výdaje vycházejí výhodněji" : "Obě varianty vycházejí stejně"}
              {flatExp !== s.expense && (
                <>
                  {" "}
                  o <Money cents={Math.abs(flatExp - s.expense)} currency={cur} className="font-medium" /> nižší základ daně.
                </>
              )}
            </p>
            <p className="text-xs text-muted">Orientační výpočet (stropy paušálu od roku 2024). Nenahrazuje daňové poradenství – ověř si podmínky pro svou činnost.</p>
          </section>

          <section className="card mb-4 p-4">
            <h2 className="mb-3 font-medium">Po měsících</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 font-medium">Měsíc</th>
                  <th className="py-1 text-right font-medium">Příjmy</th>
                  <th className="py-1 text-right font-medium">Výdaje</th>
                </tr>
              </thead>
              <tbody>
                {s.byMonth
                  .filter((m) => m.income || m.expense)
                  .map((m) => (
                    <tr key={m.month} className="border-t border-line">
                      <td className="py-1.5">{monthTitle(m.month).split(" ")[0]}</td>
                      <td className="py-1.5 text-right">
                        <Money cents={m.income} currency={cur} />
                      </td>
                      <td className="py-1.5 text-right">
                        <Money cents={m.expense} currency={cur} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>

          {byCat.length > 0 && (
            <section className="card mb-4 p-4">
              <h2 className="mb-3 font-medium">Výdaje podle kategorií</h2>
              <ul className="space-y-1.5 text-sm">
                {byCat.map(([id, v]) => (
                  <li key={id} className="flex justify-between gap-2">
                    <span>
                      {catMap.get(id)?.name ?? "Bez kategorie"}
                    </span>
                    <Money cents={v} currency={cur} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tags.length > 0 && (
            <section className="card mb-4 p-4">
              <h2 className="mb-3 font-medium">Štítky</h2>
              <ul className="space-y-1.5 text-sm">
                {tags.map(([tag, v]) => (
                  <li key={tag} className="flex justify-between gap-2">
                    <Link className="font-medium text-brand" href={`/transakce?stitek=${encodeURIComponent(tag)}&od=${year}-01-01&do=${year}-12-31`}>
                      #{tag}
                    </Link>
                    <span className="text-muted">
                      {v.income > 0 && (
                        <>
                          +<Money cents={v.income} currency={cur} />{" "}
                        </>
                      )}
                      {v.expense > 0 && (
                        <>
                          −<Money cents={v.expense} currency={cur} />
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button className="btn-ghost w-full" onClick={exportCsv}>
            <Download size={16} /> Export {year} pro daňové přiznání (CSV)
          </button>
        </>
      )}
      <button className="mt-6 w-full text-sm text-muted underline" onClick={() => repo().updateSettings({ business_mode: false })}>
        Vypnout režim podnikání
      </button>
    </>
  );
}
