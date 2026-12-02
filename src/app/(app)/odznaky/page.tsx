"use client";

import Link from "next/link";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { badges, noSpendStreak } from "@/lib/domain/gamification";
import { formatDate, todayISO } from "@/lib/domain/dates";
import { streakStart, wastefulIds, wastefulSet } from "@/lib/gamification-view";

const days = (n: number) => (n === 1 ? "den" : n >= 2 && n <= 4 ? "dny" : "dní");

export default function BadgesPage() {
  const today = todayISO();
  const { data } = useQuery(async (r) => {
    const [profile, categories, txs, goals, budgets, debts] = await Promise.all([r.getProfile(), r.listCategories(), r.queryTransactions({}), r.listGoals(), r.listBudgets(), r.listDebts()]);
    return { profile, categories, txs, goals, budgets, debts };
  }, []);
  if (!data) return <Skeleton />;
  const { profile, categories, txs, goals, budgets, debts } = data;
  const streak = noSpendStreak(txs, wastefulSet(profile, categories), streakStart(profile, today), today);
  const list = badges({ txs, categories, streak, goals, budgets, debts, today });
  const names = wastefulIds(profile, categories)
    .map((id) => categories.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => `${c!.icon} ${c!.name}`);
  const earned = list.filter((b) => b.earned).length;

  return (
    <>
      <PageHeader title="Série a odznaky" back="/vice" />
      <section className="card mb-4 p-5 text-center">
        <div className="text-5xl" aria-hidden>
          🔥
        </div>
        <p className="mt-2 text-4xl font-bold">
          {streak.current} <span className="text-xl font-semibold">{days(streak.current)}</span>
        </p>
        <p className="text-sm text-muted">bez zbytečné útraty v řadě</p>
        <p className="mt-3 text-sm">
          Nejdelší série: <strong>{streak.best}</strong> {days(streak.best)}
          {streak.lastSlip && <span className="text-muted"> · naposledy {formatDate(streak.lastSlip)}</span>}
        </p>
        <p className="mt-3 text-xs text-muted">
          Zbytečné útraty: {names.length ? names.join(", ") : "nevybráno"} ·{" "}
          <Link href="/nastaveni" className="font-semibold text-brand">
            změnit
          </Link>
        </p>
      </section>

      <h2 className="mb-2 px-1 font-semibold">
        Odznaky <span className="font-normal text-muted">({earned} z {list.length})</span>
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((b) => (
          <li key={b.id} className={`card flex flex-col items-center p-4 text-center ${b.earned ? "" : "opacity-60"}`}>
            <span className={`text-4xl ${b.earned ? "" : "grayscale"}`} aria-hidden>
              {b.icon}
            </span>
            <span className="mt-2 text-sm font-semibold">{b.title}</span>
            <span className="mt-1 text-xs text-muted">{b.description}</span>
            {b.earned ? (
              <span className="mt-2 text-xs font-semibold text-ok">✓ Získáno</span>
            ) : (
              b.progress > 0 && (
                <span className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(b.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Postup ${b.title}`}>
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${b.progress * 100}%` }} />
                </span>
              )
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
