"use client";

import { ChartColumn } from "lucide-react";
import { CatIcon } from "@/lib/icons";
import Link from "next/link";
import { Suspense, useState } from "react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { TrendChart } from "@/components/trend-chart";
import { SpendingCalendar } from "@/components/spending-calendar";
import { MonthSwitcher, useMonthParam } from "@/components/month-switcher";
import { useQuery } from "@/lib/store";
import { averageMonthlyByCategory, monthlyTrend, savingsRate, spendingCalendar, topExpenses } from "@/lib/domain/analytics";
import { formatDate, monthRange, todayISO } from "@/lib/domain/dates";
import { periodTotals } from "@/lib/domain/balances";
import { makeTxViewer } from "@/lib/lookup";
import { moneyContext } from "@/lib/money-view";
import { MissingRates } from "@/components/missing-rates";

type Period = "month" | "prev" | "3m" | "12m";
const PERIODS: { v: Period; l: string }[] = [
  { v: "month", l: "Tento měsíc" },
  { v: "prev", l: "Minulý měsíc" },
  { v: "3m", l: "3 měsíce" },
  { v: "12m", l: "12 měsíců" },
];

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Analytics />
    </Suspense>
  );
}

function Analytics() {
  const today = todayISO();
  const calMonth = useMonthParam(today, "kalendar");
  const [period, setPeriod] = useState<Period>("month");
  const from = monthRange(today, -12).start; // 12 ukončených měsíců + aktuální
  const to = monthRange(today).end;
  const cal = monthRange(calMonth + "-01");

  const { data } = useQuery(
    async (r) => {
      const [profile, accounts, categories, rawTxs, rawCal, rates] = await Promise.all([
        r.getProfile(),
        r.listAccounts({ includeArchived: true }),
        r.listCategories(),
        r.queryTransactions({ from, to }),
        calMonth + "-01" < from ? r.queryTransactions({ from: cal.start, to: cal.end, type: "expense" }) : null,
        r.listRates(),
      ]);
      const mc = moneyContext(profile.currency, accounts, rates);
      const a = mc.inBase(rawTxs);
      const b = rawCal ? mc.inBase(rawCal) : null;
      return { profile, accounts, categories, txs: a.txs, calTxs: b?.txs ?? null, missing: [...new Set([...a.missing, ...(b?.missing ?? [])])] };
    },
    [calMonth],
  );
  if (!data) return <Skeleton />;
  const { profile, accounts, categories, txs } = data;
  const cur = profile.currency;
  if (txs.length === 0 && !data.calTxs?.length)
    return (
      <>
        <PageHeader title="Analýzy" back="/vice" />
        <EmptyState icon={ChartColumn} title="Zatím není co analyzovat" text="Jakmile přidáš pár transakcí, uvidíš tu trendy, průměry a kalendář útrat" href="/transakce/nova" cta="Přidat transakci" />
      </>
    );

  const trend = monthlyTrend(txs, today, 12);
  const thisMonth = trend[trend.length - 1];
  const year = trend.reduce((s, m) => ({ income: s.income + m.income, expense: s.expense + m.expense }), { income: 0, expense: 0 });
  const rateMonth = savingsRate(thisMonth.income, thisMonth.expense);
  const rateYear = savingsRate(year.income, year.expense);

  const avg = averageMonthlyByCategory(txs, categories, today, 12);
  const cat = new Map(categories.map((c) => [c.id, c]));
  const avgRows = [...avg.averages.entries()].sort((a, b) => b[1] - a[1]);
  const avgMax = avgRows[0]?.[1] ?? 0;

  const range =
    period === "month" ? monthRange(today) : period === "prev" ? monthRange(today, -1) : { start: monthRange(today, period === "3m" ? -2 : -11).start, end: monthRange(today).end };
  const top = topExpenses(txs, range.start, range.end, 10);
  const view = makeTxViewer(categories, accounts.map(({ currency: _c, ...a }) => a)); // částky už jsou v hlavní měně
  const calendar = spendingCalendar(data.calTxs ?? txs, calMonth + "-01");
  const calTotal = periodTotals(data.calTxs ?? txs, cal.start, cal.end).expense;

  return (
    <>
      <PageHeader title="Analýzy" back="/vice" />
      <MissingRates currencies={data.missing} />

      <section className="card mb-4 p-4">
        <h2 className="mb-3 font-medium">Příjmy a výdaje za 12 měsíců</h2>
        <TrendChart data={trend} currency={cur} />
      </section>

      <section className="mb-4 grid grid-cols-2 gap-3">
        <RateTile label="Míra úspor – tento měsíc" rate={rateMonth} />
        <RateTile label="Míra úspor – 12 měsíců" rate={rateYear} />
      </section>

      <section className="card mb-4 p-4">
        <h2 className="font-medium">Průměrná měsíční útrata</h2>
        <p className="mb-3 text-xs text-muted">{avg.months > 0 ? `Za ${avg.months} ${avg.months === 1 ? "ukončený měsíc" : avg.months < 5 ? "ukončené měsíce" : "ukončených měsíců"}` : "Průměr bude k dispozici po prvním ukončeném měsíci."}</p>
        <ul className="space-y-2.5">
          {avgRows.map(([id, value]) => {
            const c = cat.get(id);
            return (
              <li key={id} className="text-sm">
                <span className="mb-1 flex justify-between gap-2">
                  <span className="truncate">
                    {c?.name ?? "Bez kategorie"}
                  </span>
                  <Money cents={value} currency={cur} className="font-medium" />
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${(value / avgMax) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card mb-4 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-medium">Největší výdaje</h2>
          <select className="rounded-lg border border-line bg-surface px-2 py-1 text-sm" value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Období">
            {PERIODS.map((p) => (
              <option key={p.v} value={p.v}>
                {p.l}
              </option>
            ))}
          </select>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-muted">V tomto období žádné výdaje</p>
        ) : (
          <ol className="divide-y divide-line">
            {top.map((t, i) => {
              const v = view(t);
              return (
                <li key={t.id}>
                  <Link href={`/transakce/upravit?id=${t.id}`} className="flex items-center gap-3 py-2.5">
                    <span className="num w-5 text-sm text-muted">{i + 1}.</span>
                    <CatIcon icon={v.icon} className="text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v.title}</span>
                      <span className="block text-xs text-muted">{formatDate(t.date)}</span>
                    </span>
                    <Money cents={t.amount} currency={cur} className="text-sm font-medium" />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-1 font-medium">Kalendář útrat</h2>
        <div className="mb-2">
          <MonthSwitcher month={calMonth} today={today} path="/analyzy" keyName="kalendar" />
        </div>
        <SpendingCalendar days={calendar.days} leading={calendar.leading} currency={cur} today={today} />
        <p className="mt-2 text-sm text-muted">
          Celkem za měsíc <Money cents={calTotal} currency={cur} className="font-medium text-fg" />
        </p>
      </section>
    </>
  );
}

function RateTile({ label, rate }: { label: string; rate: number | null }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      {rate === null ? (
        <p className="mt-1 text-sm text-muted">bez příjmů</p>
      ) : (
        <p className={`money num text-2xl font-medium ${rate < 0 ? "text-over" : ""}`}>{rate.toLocaleString("cs-CZ")} %</p>
      )}
      <p className="text-xs text-muted">příjmů zůstalo</p>
    </div>
  );
}
