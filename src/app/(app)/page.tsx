"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Money } from "@/components/money";
import { TxRow } from "@/components/tx-row";
import { EmptyState } from "@/components/empty-state";
import { CategoryChart, type Slice } from "@/components/category-chart";
import { BackupReminder } from "@/components/backup";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { monthName, monthRange, parseISO, todayISO } from "@/lib/domain/dates";
import { expensesByCategory, percentChange, periodTotals } from "@/lib/domain/balances";
import { makeTxViewer } from "@/lib/lookup";
import { budgetOverview } from "@/lib/budget-view";
import { safeDailySpend } from "@/lib/domain/budgets";
import { LevelIcon } from "@/components/progress";

export default function DashboardPage() {
  const today = todayISO();
  const cur = monthRange(today);
  const prev = monthRange(today, -1);
  const { data } = useQuery(
    async (r) => {
      const [profile, accounts, categories, txs, recent, budgets] = await Promise.all([
        r.getProfile(),
        r.listAccounts(),
        r.listCategories(),
        r.queryTransactions({ from: prev.start, to: cur.end }),
        r.queryTransactions({ limit: 8 }),
        r.listBudgets(),
      ]);
      return { profile, accounts, categories, txs, recent, budgets };
    },
    [today],
  );
  if (!data) return <Skeleton />;
  const { profile, accounts, categories, txs, recent, budgets } = data;
  const ov = budgetOverview(profile, budgets, categories, txs, cur.start, cur.end);
  const alerts = ov.rows.filter((r) => r.alert);
  const currency = profile.currency;

  const now = periodTotals(txs, cur.start, cur.end);
  // Minulý měsíc srovnáváme ke stejnému dni, aby porovnání bylo férové.
  const sameDay = prev.start.slice(0, 8) + String(Math.min(parseISO(today).d, parseISO(prev.end).d)).padStart(2, "0");
  const change = percentChange(now.expense, periodTotals(txs, prev.start, sameDay).expense);
  const total = accounts.reduce((s, a) => s + a.balance, 0);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const slices: Slice[] = [...expensesByCategory(txs, categories, cur.start, cur.end).entries()]
    .map(([id, value]) => {
      const c = catMap.get(id);
      return { id, value, name: c?.name ?? "Bez kategorie", icon: c?.icon ?? "❔", color: c?.color ?? "#94a3b8" };
    })
    .sort((a, b) => b.value - a.value);

  const view = makeTxViewer(categories, accounts);
  const m = monthName(parseISO(today).m);

  return (
    <>
      <PageHeader title={m[0].toUpperCase() + m.slice(1)} />
      <BackupReminder hasData={recent.length > 0} />
      {alerts.length > 0 && (
        <Link href="/rozpocty" className="mb-4 block space-y-1 rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm" aria-label="Upozornění na rozpočty">
          {alerts.map((a) => (
            <span key={a.budget.id} className="flex items-center gap-2">
              <LevelIcon level={a.status.level} size={16} />
              <span>
                <strong>
                  {a.category.icon} {a.category.name}
                </strong>{" "}
                {a.alert === 100 ? (a.status.spent > a.status.limit ? `– limit překročen (${a.status.pct} %)` : "– limit vyčerpán") : `– vyčerpáno ${a.status.pct} % limitu`}
              </span>
            </span>
          ))}
        </Link>
      )}

      <section className="card mb-4 p-5">
        <p className="text-sm text-muted">Zbývá tento měsíc</p>
        <Money cents={now.net} currency={currency} className={`text-3xl font-bold ${now.net < 0 ? "text-expense" : ""}`} />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="flex items-center gap-1 text-xs text-muted">
              <ArrowDownRight size={14} className="text-income" /> Příjmy
            </p>
            <Money cents={now.income} currency={currency} className="font-semibold text-income" />
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="flex items-center gap-1 text-xs text-muted">
              <ArrowUpRight size={14} className="text-expense" /> Výdaje
            </p>
            <Money cents={now.expense} currency={currency} className="font-semibold text-expense" />
          </div>
        </div>
        {change !== null && (
          <p className="mt-3 text-sm text-muted">
            Výdaje jsou o{" "}
            <strong className={change > 0 ? "text-expense" : "text-income"}>
              {Math.abs(change).toLocaleString("cs-CZ")} % {change > 0 ? "vyšší" : "nižší"}
            </strong>{" "}
            než ke stejnému dni minulého měsíce.
          </p>
        )}
        {ov.overall && (
          <Link href="/rozpocty" className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 p-3 text-sm">
            <span>
              <span className="block text-muted">Dnes můžeš bezpečně utratit</span>
              <Money cents={safeDailySpend(ov.overall.remaining, today, cur.end)} currency={currency} className="text-lg font-semibold" />
            </span>
            <span className="text-right text-muted">
              z rozpočtu {ov.overall.remaining >= 0 ? "zbývá" : "přečerpáno"}
              <br />
              <Money cents={Math.abs(ov.overall.remaining)} currency={currency} className={`font-semibold ${ov.overall.remaining < 0 ? "text-over" : "text-fg"}`} />
            </span>
          </Link>
        )}
      </section>

      <Link href="/ucty" className="card mb-4 flex items-center justify-between p-4 hover:bg-surface-2">
        <span>
          <span className="block text-sm text-muted">
            Celkový zůstatek · {accounts.length} {accounts.length === 1 ? "účet" : accounts.length < 5 ? "účty" : "účtů"}
          </span>
          <Money cents={total} currency={currency} className="text-lg font-semibold" />
        </span>
        <span className="text-sm font-semibold text-brand">Účty →</span>
      </Link>

      {slices.length > 0 && (
        <section className="card mb-4 p-4">
          <h2 className="mb-3 font-semibold">Výdaje podle kategorií</h2>
          <CategoryChart data={slices} currency={currency} />
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Poslední transakce</h2>
          {recent.length > 0 && (
            <Link href="/transakce" className="text-sm font-semibold text-brand">
              Vše
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <EmptyState icon="🧾" title="Zatím tu nic není" text="Přidej svůj první výdaj nebo příjem." href="/transakce/nova" cta="Přidat první výdaj" />
        ) : (
          <div className="card divide-y divide-line overflow-hidden">
            {recent.map((t) => (
              <TxRow key={t.id} view={view(t)} currency={currency} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
