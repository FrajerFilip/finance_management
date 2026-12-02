"use client";

import { Target } from "lucide-react";
import { CatIcon } from "@/lib/icons";
import Link from "next/link";
import { Suspense, useState } from "react";
import { PageHeader } from "@/components/header";
import { Money } from "@/components/money";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { LevelIcon, ProgressBar } from "@/components/progress";
import { MonthSwitcher, useMonthParam } from "@/components/month-switcher";
import { useQuery } from "@/lib/store";
import { budgetOverview } from "@/lib/budget-view";
import { monthRange, todayISO } from "@/lib/domain/dates";
import { daysLeftInMonth, safeDailySpend } from "@/lib/domain/budgets";
import { BudgetEditor } from "./budget-editor";
import { MissingRates } from "@/components/missing-rates";
import { moneyContext } from "@/lib/money-view";

export default function BudgetsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Budgets />
    </Suspense>
  );
}

function Budgets() {
  const today = todayISO();
  const month = useMonthParam(today);
  const range = monthRange(month + "-01");
  const isCurrent = month === today.slice(0, 7);
  const [editing, setEditing] = useState<string | null>(null);

  const { data } = useQuery(
    async (r) => {
      const [profile, categories, budgets, raw, accounts, rates] = await Promise.all([
        r.getProfile(),
        r.listCategories(),
        r.listBudgets(),
        r.queryTransactions({ from: range.start, to: range.end, type: "expense" }),
        r.listAccounts({ includeArchived: true }),
        r.listRates(),
      ]);
      const { txs, missing } = moneyContext(profile.currency, accounts, rates).inBase(raw);
      return { profile, categories, budgets, txs, missing };
    },
    [month],
  );
  if (!data) return <Skeleton />;
  const { profile, categories, budgets, txs } = data;
  const cur = profile.currency;
  const ov = budgetOverview(profile, budgets, categories, txs, range.start, range.end);
  const mains = categories.filter((c) => !c.parent_id && c.type === "expense" && !c.archived);
  const free = mains.filter((c) => !budgets.some((b) => b.category_id === c.id));
  const alerts = ov.rows.filter((r) => r.alert);
  const daily = ov.overall && isCurrent ? safeDailySpend(ov.overall.remaining, today, range.end) : null;

  return (
    <>
      <PageHeader title="Rozpočty" />
      <MissingRates currencies={data.missing} />
      <div className="card mb-4 px-2 py-1">
        <MonthSwitcher month={month} today={today} path="/rozpocty" />
      </div>

      {ov.overall ? (
        <section className="card mb-4 space-y-3 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm text-muted">{ov.overall.source === "profile" ? "Měsíční rozpočet" : "Součet limitů kategorií"}</p>
            <p className="text-sm text-muted">
              <Money cents={ov.overall.spent} currency={cur} /> z <Money cents={ov.overall.limit} currency={cur} />
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LevelIcon level={ov.overall.level} />
            <ProgressBar pct={ov.overall.pct} level={ov.overall.level} label="Celkové čerpání" />
            <span className="num w-14 shrink-0 whitespace-nowrap text-right text-sm font-medium">{ov.overall.pct} %</span>
          </div>
          <p className="text-sm">
            {ov.overall.remaining >= 0 ? "Zbývá " : "Překročeno o "}
            <Money cents={Math.abs(ov.overall.remaining)} currency={cur} className={`font-medium ${ov.overall.remaining < 0 ? "text-over" : ""}`} />
          </p>
          {daily !== null && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-sm text-muted">Bezpečná denní útrata</p>
              <Money cents={daily} currency={cur} className="text-2xl font-medium" />
              <p className="text-xs text-muted">
                zbývající rozpočet ÷ {daysLeftInMonth(today, range.end)} {daysLeftInMonth(today, range.end) === 1 ? "den" : daysLeftInMonth(today, range.end) < 5 ? "dny" : "dní"} do konce měsíce (včetně dneška)
              </p>
            </div>
          )}
          {ov.overall.source === "categories" && (
            <p className="text-xs text-muted">
              Celkový měsíční rozpočet můžeš nastavit v{" "}
              <Link href="/nastaveni" className="font-medium text-brand">
                Nastavení
              </Link>
              .
            </p>
          )}
        </section>
      ) : null}

      {alerts.length > 0 && (
        <section className="mb-4 space-y-2" aria-label="Upozornění">
          {alerts.map((a) => (
            <div key={a.budget.id} className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${a.alert === 100 ? "border-over/40 bg-over/10" : "border-warn/40 bg-warn/10"}`}>
              <LevelIcon level={a.status.level} />
              <span>
                <strong>
                  {a.category.name}
                </strong>
                {a.alert === 100 ? (a.status.spent > a.status.limit ? ` – limit překročen (${a.status.pct} %)` : " – limit vyčerpán (100 %)") : ` – vyčerpáno ${a.status.pct} % limitu`}
              </span>
            </div>
          ))}
        </section>
      )}

      {ov.rows.length === 0 ? (
        <EmptyState icon={Target} title="Zatím žádné limity" text="Nastav měsíční limit pro kategorie, kde chceš hlídat útraty – třeba Jídlo nebo Zábava" />
      ) : (
        <ul className="card mb-4 divide-y divide-line overflow-hidden">
          {ov.rows.map((r) => (
            <li key={r.budget.id}>
              <button className="w-full space-y-2 px-4 py-3 text-left hover:bg-surface-2" onClick={() => setEditing(editing === r.category.id ? null : r.category.id)} aria-expanded={editing === r.category.id}>
                <span className="flex items-center gap-2">
                  <CatIcon icon={r.category.icon} className="text-muted" />
                  <span className="flex-1 font-medium">{r.category.name}</span>
                  <span className="num text-sm text-muted">
                    <Money cents={r.status.spent} currency={cur} /> / <Money cents={r.status.limit} currency={cur} />
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <LevelIcon level={r.status.level} size={14} />
                  <ProgressBar pct={r.status.pct} level={r.status.level} label={`Čerpání ${r.category.name}`} />
                  <span className="num w-14 shrink-0 whitespace-nowrap text-right text-sm font-medium">{r.status.pct} %</span>
                </span>
                <span className="block text-xs text-muted">
                  {r.status.remaining >= 0 ? "Zbývá " : "Přes limit "}
                  <Money cents={Math.abs(r.status.remaining)} currency={cur} />
                </span>
              </button>
              {editing === r.category.id && (
                <div className="border-t border-line p-4">
                  <BudgetEditor categoryId={r.category.id} limit={r.budget.limit_amount} onDone={() => setEditing(null)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {free.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3 font-medium">Přidat limit</h2>
          <BudgetEditor categories={free} spent={ov.spentByCategory} currency={cur} onDone={() => {}} />
        </section>
      )}
    </>
  );
}
