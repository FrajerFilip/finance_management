import Link from "next/link";
import { Money } from "./money";
import { goalProgress, recommendedMonthly } from "@/lib/domain/goals";
import { formatDate } from "@/lib/domain/dates";
import type { GoalWithSaved } from "@/lib/types";

export function GoalSummary({ goal, currency, today }: { goal: GoalWithSaved; currency: string; today: string }) {
  const p = goalProgress(goal.saved, goal.target_amount);
  const monthly = recommendedMonthly(goal.saved, goal.target_amount, today, goal.deadline);
  const overdue = goal.deadline && goal.deadline < today && !p.done;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>
          <Money cents={goal.saved} currency={currency} className="font-semibold" /> <span className="text-muted">z</span> <Money cents={goal.target_amount} currency={currency} />
        </span>
        <span className="num font-semibold">{p.pct} %</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Naspořeno ${goal.name}`}>
        <div className="h-full rounded-full" style={{ width: `${p.pct}%`, background: goal.color }} />
      </div>
      <p className="text-xs text-muted">
        {p.done ? (
          "🎉 Cíl splněn!"
        ) : (
          <>
            {goal.deadline ? `Termín ${formatDate(goal.deadline)}` : "Bez termínu"}
            {overdue && " – termín uplynul"}
            {monthly !== null && monthly > 0 && (
              <>
                {" · "}doporučeně <Money cents={monthly} currency={currency} className="font-semibold text-fg" /> měsíčně
              </>
            )}
          </>
        )}
      </p>
    </div>
  );
}

export function GoalLink({ goal, currency, today }: { goal: GoalWithSaved; currency: string; today: string }) {
  return (
    <Link href={`/cile/detail?id=${goal.id}`} className="card block space-y-3 p-4 hover:bg-surface-2">
      <span className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full text-xl" style={{ background: goal.color + "22" }} aria-hidden>
          {goal.icon}
        </span>
        <span className="flex-1 truncate font-semibold">{goal.name}</span>
      </span>
      <GoalSummary goal={goal} currency={currency} today={today} />
    </Link>
  );
}
