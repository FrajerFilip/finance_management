"use client";

import Link from "next/link";
import { ChevronRight, Flame, Image as ImageIcon, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Money } from "@/components/money";
import { TxRow } from "@/components/tx-row";
import { EmptyState } from "@/components/empty-state";
import { CategoryChart, type Slice } from "@/components/category-chart";
import { BackupReminder } from "@/components/backup";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { addDays, monthLocative, monthName, monthRange, parseISO, todayISO } from "@/lib/domain/dates";
import { noSpendStreak } from "@/lib/domain/gamification";
import { streakStart, wastefulSet } from "@/lib/gamification-view";
import { expensesByCategory, percentChange, periodTotals } from "@/lib/domain/balances";
import { makeTxViewer } from "@/lib/lookup";
import { budgetOverview } from "@/lib/budget-view";
import { safeDailySpend } from "@/lib/domain/budgets";
import { LevelIcon } from "@/components/progress";
import { MissingRates } from "@/components/missing-rates";
import { moneyContext, totalInBase } from "@/lib/money-view";
import { monthTitle } from "@/components/month-switcher";

export default function DashboardPage() {
  const today = todayISO();
  const cur = monthRange(today);
  const prev = monthRange(today, -1);
  const { data } = useQuery(
    async (r) => {
      const [profile, accounts, categories, rawTxs, recent, budgets, streakTxs, allAccounts, rates] = await Promise.all([
        r.getProfile(),
        r.listAccounts(),
        r.listCategories(),
        r.queryTransactions({ from: prev.start, to: cur.end }),
        r.queryTransactions({ limit: 8 }),
        r.listBudgets(),
        r.queryTransactions({ from: addDays(todayISO(), -400), type: "expense" }),
        r.listAccounts({ includeArchived: true }),
        r.listRates(),
      ]);
      const mc = moneyContext(profile.currency, allAccounts, rates);
      const { txs, missing } = mc.inBase(rawTxs);
      const total = totalInBase(accounts, mc.conv);
      return { profile, accounts: allAccounts.filter((a) => !a.archived), categories, txs, recent, budgets, streakTxs, total: total.total, missing: [...new Set([...missing, ...total.missing])] };
    },
    [today],
  );
  if (!data) return <Skeleton />;
  const { profile, accounts, categories, txs, recent, budgets, streakTxs, total, missing } = data;
  const streak = noSpendStreak(streakTxs, wastefulSet(profile, categories), streakStart(profile, today), today);
  const ov = budgetOverview(profile, budgets, categories, txs, cur.start, cur.end);
  const alerts = ov.rows.filter((r) => r.alert);
  const currency = profile.currency;

  const now = periodTotals(txs, cur.start, cur.end);
  // Minulý měsíc srovnáváme ke stejnému dni, aby porovnání bylo férové.
  const sameDay = prev.start.slice(0, 8) + String(Math.min(parseISO(today).d, parseISO(prev.end).d)).padStart(2, "0");
  const change = percentChange(now.expense, periodTotals(txs, prev.start, sameDay).expense);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const slices: Slice[] = [...expensesByCategory(txs, categories, cur.start, cur.end).entries()]
    .map(([id, value]) => {
      const c = catMap.get(id);
      return { id, value, name: c?.name ?? "Bez kategorie", icon: c?.icon ?? "?", color: c?.color ?? "var(--chart-quiet)" };
    })
    .sort((a, b) => b.value - a.value);

  const view = makeTxViewer(categories, accounts);
  const m = monthName(parseISO(today).m);

  const dayOfMonth = parseISO(today).d;
  const monthDays = parseISO(cur.end).d;
  // Moment přehledu: čerpání proti rozpočtu (nebo příjmu) a značka „kde v měsíci jsme“
  const base = ov.overall?.limit ?? (now.income > 0 ? now.income : null);
  const usedPct = base ? Math.min(100, (now.expense / base) * 100) : null;
  const timePct = (dayOfMonth / monthDays) * 100;
  const days = (n: number) => (n === 1 ? "den" : n >= 2 && n <= 4 ? "dny" : "dní");

  return (
    <>
      <PageHeader title={m[0].toUpperCase() + m.slice(1)} />
      <BackupReminder hasData={recent.length > 0} />
      <MissingRates currencies={missing} />
      {dayOfMonth <= 7 && recent.length > 0 && (
        <Link href="/shrnuti" className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm transition-colors duration-150 hover:bg-surface-2">
          <ImageIcon size={18} strokeWidth={1.5} className="shrink-0 text-muted" aria-hidden />
          <span className="flex-1">{monthTitle(monthRange(today, -1).start.slice(0, 7))} v číslech</span>
          <ChevronRight size={16} strokeWidth={1.5} className="text-faint" aria-hidden />
        </Link>
      )}
      {alerts.length > 0 && (
        <Link href="/rozpocty" className="card mb-4 block space-y-2 p-4 text-sm transition-colors duration-150 hover:bg-surface-2" aria-label="Upozornění na rozpočty">
          {alerts.map((a) => (
            <span key={a.budget.id} className="flex items-center gap-2">
              <LevelIcon level={a.status.level} size={16} />
              <span className="flex-1">{a.category.name}</span>
              <span className={`num ${a.status.level === "over" ? "text-over" : "text-warn"}`}>
                {a.alert === 100 && a.status.spent > a.status.limit ? "překročeno " : ""}
                {a.status.pct} %
              </span>
            </span>
          ))}
        </Link>
      )}

      <section className="card mb-4 p-6">
        <p className="text-sm text-muted">Zbývá v {monthLocative(parseISO(today).m)}</p>
        <Money cents={now.net} currency={currency} className={`mt-1 block text-[40px] leading-tight font-medium ${now.net < 0 ? "text-expense" : ""}`} />

        {usedPct !== null && (
          <div className="mt-5">
            <div className="relative h-2 rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(usedPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Utraceno z rozpočtu">
              <div className={`h-full rounded-full ${usedPct >= 100 ? "bg-over" : "bg-brand"}`} style={{ width: `${usedPct}%` }} />
              <span className="absolute -top-1 h-4 w-px bg-fg" style={{ left: `${timePct}%` }} aria-hidden />
            </div>
            <p className="mt-2 flex justify-between text-xs text-muted">
              <span>
                utraceno <span className="num">{Math.round(usedPct)} %</span> {ov.overall ? "rozpočtu" : "příjmů"}
              </span>
              <span>
                uplynulo <span className="num">{Math.round(timePct)} %</span> měsíce
              </span>
            </p>
          </div>
        )}

        <ul className="mt-5 space-y-2 text-sm">
          <li className="flex items-baseline gap-2">
            <span className="text-muted">Příjmy</span>
            <span className="leader" aria-hidden />
            <Money cents={now.income} currency={currency} type="income" colored />
          </li>
          <li className="flex items-baseline gap-2">
            <span className="text-muted">Výdaje</span>
            <span className="leader" aria-hidden />
            <Money cents={now.expense} currency={currency} type="expense" colored />
          </li>
          {ov.overall && (
            <li className="flex items-baseline gap-2">
              <span className="text-muted">Dnes bezpečně utratíš</span>
              <span className="leader" aria-hidden />
              <Money cents={safeDailySpend(ov.overall.remaining, today, cur.end)} currency={currency} />
            </li>
          )}
        </ul>
        {change !== null && (
          <p className="mt-4 text-xs text-muted">
            Výdaje <span className={`num ${change > 0 ? "text-expense" : "text-income"}`}>{change > 0 ? "+" : "−"}{Math.abs(change).toLocaleString("cs-CZ")} %</span> proti stejnému dni minulého měsíce
          </p>
        )}
      </section>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <Link href="/ucty" className="card p-4 transition-colors duration-150 hover:bg-surface-2">
          <span className="block text-sm text-muted">Na účtech</span>
          <Money cents={total} currency={currency} className="mt-1 block text-lg" />
          <span className="mt-1 block text-xs text-faint">
            {accounts.length} {accounts.length === 1 ? "účet" : accounts.length < 5 ? "účty" : "účtů"}
          </span>
        </Link>
        <Link href="/odznaky" className="card p-4 transition-colors duration-150 hover:bg-surface-2">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Flame size={14} strokeWidth={1.5} aria-hidden /> Bez zbytečností
          </span>
          <span className="mt-1 block text-lg">
            <span className="num">{streak.current}</span> {days(streak.current)}
          </span>
          <span className="mt-1 block text-xs text-faint">
            nejdelší série <span className="num">{streak.best}</span>
          </span>
        </Link>
      </div>

      {slices.length > 0 && (
        <section className="card mb-4 p-5">
          <h2 className="mb-4 font-medium">Kam peníze odešly</h2>
          <CategoryChart data={slices} currency={currency} />
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-medium">Poslední transakce</h2>
          {recent.length > 0 && (
            <Link href="/transakce" className="text-sm text-brand">
              Všechny
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <EmptyState icon={ReceiptText} title="Zatím tu nic není" text="Přidej první výdaj nebo příjem" href="/transakce/nova" cta="Přidat výdaj" />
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
