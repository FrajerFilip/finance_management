"use client";

import { Calendar, Check, Feather, Flame, Footprints, Gem, Hash, PiggyBank, Target, Trophy, type LucideIcon } from "lucide-react";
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
    .map((c) => c!.name);
  const earned = list.filter((b) => b.earned).length;

  return (
    <>
      <PageHeader title="Série a odznaky" back="/vice" />
      <section className="card mb-4 p-5 text-center">
        <Flame size={24} strokeWidth={1.5} className="mx-auto text-brand" aria-hidden />
        <p className="num mt-3 text-5xl font-medium">
          {streak.current} <span className="font-sans text-xl text-muted">{days(streak.current)}</span>
        </p>
        <p className="text-sm text-muted">bez zbytečné útraty v řadě</p>
        <p className="mt-3 text-sm">
          Nejdelší série: <strong>{streak.best}</strong> {days(streak.best)}
          {streak.lastSlip && <span className="text-muted"> · naposledy {formatDate(streak.lastSlip)}</span>}
        </p>
        <p className="mt-3 text-xs text-muted">
          Zbytečné útraty: {names.length ? names.join(", ") : "nevybráno"} ·{" "}
          <Link href="/nastaveni" className="font-medium text-brand">
            změnit
          </Link>
        </p>
      </section>

      <h2 className="mb-2 px-1 font-medium">
        Odznaky <span className="font-normal text-muted">({earned} z {list.length})</span>
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((b) => (
          <li key={b.id} className="card flex flex-col items-center p-4 text-center">
            <BadgeIcon id={b.icon} earned={b.earned} />
            <span className="mt-2 text-sm font-medium">{b.title}</span>
            <span className="mt-1 text-xs text-muted">{b.description}</span>
            {b.earned ? (
              <span className="mt-2 flex items-center gap-1 text-xs text-ok">
                <Check size={12} strokeWidth={2} aria-hidden /> Získáno
              </span>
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

const BADGE_ICONS: Record<string, LucideIcon> = { first: Footprints, flame: Flame, trophy: Trophy, piggy: PiggyBank, target: Target, gem: Gem, calendar: Calendar, hundred: Hash, feather: Feather };

function BadgeIcon({ id, earned }: { id: string; earned: boolean }) {
  const I = BADGE_ICONS[id] ?? Trophy;
  return (
    <span className={`flex h-12 w-12 items-center justify-center rounded-full ${earned ? "bg-brand/10 text-brand" : "bg-surface-2 text-faint"}`}>
      <I size={20} strokeWidth={1.5} aria-hidden />
    </span>
  );
}
