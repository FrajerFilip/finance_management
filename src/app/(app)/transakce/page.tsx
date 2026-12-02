"use client";

import { ReceiptText, SearchX } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/header";
import { EmptyState } from "@/components/empty-state";
import { TxList, type DayGroup } from "@/components/tx-list";
import { Money } from "@/components/money";
import { Skeleton } from "@/components/app-shell";
import { downloadCsv } from "@/components/backup";
import { useQuery } from "@/lib/store";
import type { TxFilter } from "@/lib/store/repo";
import { dayLabel, isValidISODate, monthRange, todayISO } from "@/lib/domain/dates";
import { parseAmount } from "@/lib/domain/money";
import { periodTotals } from "@/lib/domain/balances";
import { makeTxViewer } from "@/lib/lookup";
import { moneyContext } from "@/lib/money-view";
import { TX_TYPE_LABELS } from "@/lib/types";

const LIMIT = 1000;
const FILTER_KEYS = ["typ", "ucet", "kategorie", "min", "max", "q", "od", "do", "rozsah", "stitek"];

export default function TransactionsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Transactions />
    </Suspense>
  );
}

function Transactions() {
  const router = useRouter();
  const params = useSearchParams();
  const sp = Object.fromEntries(params.entries()) as Record<string, string | undefined>;
  const today = todayISO();
  const month = monthRange(today);
  const od = sp.od && isValidISODate(sp.od) ? sp.od : month.start;
  const doDate = sp.do && isValidISODate(sp.do) ? sp.do : month.end;
  const min = sp.min ? parseAmount(sp.min) : null;
  const max = sp.max ? parseAmount(sp.max) : null;
  const q = (sp.q ?? "").trim().slice(0, 100);

  const { data } = useQuery(
    async (r) => {
      const [profile, accounts, categories, rates] = await Promise.all([r.getProfile(), r.listAccounts({ includeArchived: true }), r.listCategories(), r.listRates()]);
      const f: TxFilter = { from: od, to: doDate, limit: LIMIT };
      if (sp.typ === "expense" || sp.typ === "income" || sp.typ === "transfer") f.type = sp.typ;
      if (sp.ucet && accounts.some((a) => a.id === sp.ucet)) f.accountId = sp.ucet;
      if (sp.kategorie && categories.some((c) => c.id === sp.kategorie)) f.categoryIds = [sp.kategorie, ...categories.filter((c) => c.parent_id === sp.kategorie).map((c) => c.id)];
      if (min !== null) f.min = Math.abs(min);
      if (max !== null) f.max = Math.abs(max);
      if (q) f.q = q;
      if (sp.rozsah === "firemni") f.business = true;
      if (sp.rozsah === "osobni") f.business = false;
      if (sp.stitek) f.tag = sp.stitek;
      return { profile, accounts, categories, rates, txs: await r.queryTransactions(f) };
    },
    [params.toString()],
  );

  const applyFilters = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const out = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v.trim()) out.set(k, v.trim());
    router.push(`/transakce${out.size ? "?" + out : ""}`);
  };

  if (!data) return <Skeleton />;
  const { profile, accounts, categories, txs } = data;
  const view = makeTxViewer(categories, accounts);
  const groups: DayGroup[] = [];
  for (const t of txs) {
    let g = groups[groups.length - 1];
    if (!g || g.date !== t.date) groups.push((g = { date: t.date, label: dayLabel(t.date, today), items: [] }));
    g.items.push(view(t));
  }
  const totals = periodTotals(moneyContext(profile.currency, accounts, data.rates).inBase(txs).txs, od, doDate);
  const filtersActive = FILTER_KEYS.some((k) => sp[k]);
  const mainCats = categories.filter((c) => !c.parent_id && !c.archived);

  return (
    <>
      <PageHeader
        title="Transakce"
        action={
          <button onClick={downloadCsv} className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label="Export CSV" title="Export CSV">
            <Download size={20} />
          </button>
        }
      />

      <form className="mb-4 space-y-2" onSubmit={applyFilters} key={params.toString()}>
        <input className="input" type="search" name="q" defaultValue={q} placeholder="Hledat v poznámkách…" aria-label="Hledat v poznámkách" />
        <details className="card" open={filtersActive && !q ? true : undefined}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium">
            <SlidersHorizontal size={16} /> Filtry {filtersActive && <span className="rounded-full bg-brand px-2 text-xs text-brand-fg">aktivní</span>}
          </summary>
          <div className="grid grid-cols-2 gap-3 border-t border-line p-4">
            <label>
              <span className="label">Od</span>
              <input className="input" type="date" name="od" defaultValue={od} />
            </label>
            <label>
              <span className="label">Do</span>
              <input className="input" type="date" name="do" defaultValue={doDate} />
            </label>
            <label>
              <span className="label">Typ</span>
              <select className="input" name="typ" defaultValue={sp.typ ?? ""}>
                <option value="">Vše</option>
                {Object.entries(TX_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Účet</span>
              <select className="input" name="ucet" defaultValue={sp.ucet ?? ""}>
                <option value="">Všechny</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="col-span-2">
              <span className="label">Kategorie</span>
              <select className="input" name="kategorie" defaultValue={sp.kategorie ?? ""}>
                <option value="">Všechny</option>
                {mainCats.map((c) => (
                  <optgroup key={c.id} label={`${c.name}${c.type === "income" ? " (příjem)" : ""}`}>
                    <option value={c.id}>
                      {c.name}
                      {c.type === "income" ? " (příjem)" : ""} – vše
                    </option>
                    {categories
                      .filter((s) => s.parent_id === c.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {(profile.settings?.business_mode || sp.rozsah || sp.stitek) && (
              <>
                <label>
                  <span className="label">Osobní / firemní</span>
                  <select className="input" name="rozsah" defaultValue={sp.rozsah ?? ""}>
                    <option value="">Vše</option>
                    <option value="osobni">Osobní</option>
                    <option value="firemni">Firemní</option>
                  </select>
                </label>
                <label>
                  <span className="label">Štítek</span>
                  <input className="input" name="stitek" defaultValue={sp.stitek ?? ""} placeholder="např. faktura" />
                </label>
              </>
            )}
            <label>
              <span className="label">Částka od</span>
              <input className="input num" name="min" inputMode="decimal" defaultValue={sp.min ?? ""} />
            </label>
            <label>
              <span className="label">Částka do</span>
              <input className="input num" name="max" inputMode="decimal" defaultValue={sp.max ?? ""} />
            </label>
            <div className="col-span-2 flex gap-2">
              <button className="btn-primary flex-1">Použít</button>
              <Link href="/transakce" className="btn-ghost">
                Zrušit
              </Link>
            </div>
          </div>
        </details>
      </form>

      {txs.length > 0 && (
        <div className="mb-4 flex justify-between px-1 text-sm">
          <span>
            Příjmy <Money cents={totals.income} currency={profile.currency} className="font-medium text-income" />
          </span>
          <span>
            Výdaje <Money cents={totals.expense} currency={profile.currency} className="font-medium text-expense" />
          </span>
        </div>
      )}

      {txs.length === 0 && !sp.smazat ? (
        filtersActive ? (
          <EmptyState icon={SearchX} title="Nic jsme nenašli" text="Zkus upravit filtry nebo období" href="/transakce" cta="Zrušit filtry" />
        ) : (
          <EmptyState icon={ReceiptText} title="Tento měsíc zatím žádné transakce" text="Přidej první výdaj – zabere to pár vteřin" href="/transakce/nova" cta="Přidat výdaj" />
        )
      ) : (
        <TxList groups={groups} currency={profile.currency} initialDelete={sp.smazat} />
      )}
      {txs.length === LIMIT && <p className="mt-4 text-center text-sm text-muted">Zobrazeno prvních {LIMIT} transakcí – zúž filtr.</p>}
    </>
  );
}
