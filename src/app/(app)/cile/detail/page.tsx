"use client";

import { SearchX } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { GoalSummary } from "@/components/goal-card";
import { FieldError, FormError } from "@/components/fields";
import { Money } from "@/components/money";
import { addDeposit, useFormAction } from "@/lib/actions";
import { repo, useQuery } from "@/lib/store";
import { formatDate, todayISO } from "@/lib/domain/dates";
import { GoalForm } from "../goal-form";

export default function GoalDetailPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <GoalDetail />
    </Suspense>
  );
}

function GoalDetail() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const today = todayISO();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data, loading } = useQuery(
    async (r) => {
      const [profile, goals, deposits] = await Promise.all([r.getProfile(), r.listGoals(), r.listGoalDeposits(id)]);
      return { profile, goal: goals.find((g) => g.id === id) ?? null, deposits };
    },
    [id],
  );
  if (!data) return <Skeleton />;
  const { profile, goal, deposits } = data;
  if (!goal)
    return (
      <>
        <PageHeader title="Cíl" back="/cile" />
        {!loading && <EmptyState icon={SearchX} title="Cíl nenalezen" href="/cile" cta="Zpět na cíle" />}
      </>
    );
  const cur = profile.currency;

  return (
    <>
      <PageHeader
        title={goal.name}
        back="/cile"
        action={
          <button className="rounded-full p-2 text-muted hover:bg-surface-2" onClick={() => setEditing((e) => !e)} aria-label="Upravit cíl">
            <Pencil size={18} />
          </button>
        }
      />
      {editing ? (
        <section className="card mb-4 space-y-4 p-4">
          <GoalForm goal={goal} onDone={() => setEditing(false)} />
          <div className="flex gap-2 border-t border-line pt-4 text-sm">
            <button className="btn-ghost flex-1" onClick={() => repo().saveGoal(goal.id, { name: goal.name, target_amount: goal.target_amount, deadline: goal.deadline, icon: goal.icon, color: goal.color, archived: !goal.archived })}>
              {goal.archived ? "Obnovit cíl" : "Archivovat"}
            </button>
            {confirmDelete ? (
              <button
                className="btn flex-1 bg-expense text-white"
                onClick={async () => {
                  await repo().deleteGoal(goal.id);
                  router.replace("/cile");
                }}
              >
                Opravdu smazat
              </button>
            ) : (
              <button className="btn-ghost flex-1 text-expense" onClick={() => setConfirmDelete(true)}>
                Smazat cíl
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="card mb-4 p-4">
          <GoalSummary goal={goal} currency={cur} today={today} />
        </section>
      )}

      <section className="card mb-4 p-4">
        <h2 className="mb-3 font-medium">Vklad na cíl</h2>
        <DepositForm goalId={goal.id} today={today} />
      </section>

      <section>
        <h2 className="mb-2 px-1 font-medium">Historie</h2>
        {deposits.length === 0 ? (
          <p className="px-1 text-sm text-muted">Zatím žádné vklady</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {deposits.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{formatDate(d.date)}</span>
                  {d.note && <span className="block truncate text-sm text-muted">{d.note}</span>}
                </span>
                <Money cents={Math.abs(d.amount)} currency={cur} type={d.amount > 0 ? "income" : "expense"} colored className="font-medium" />
                <button className="rounded-full p-2 text-muted hover:text-expense" onClick={() => repo().deleteGoalDeposit(d.id)} aria-label="Smazat vklad">
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 px-1 text-xs text-muted">Vklady jsou evidence – peníze nikam nepřesouvají. Skutečný převod na spořicí účet zapiš tlačítkem + jako převod.</p>
      </section>
    </>
  );
}

function DepositForm({ goalId, today }: { goalId: string; today: string }) {
  const [state, action, pending] = useFormAction(addDeposit);
  const [kind, setKind] = useState<"deposit" | "withdraw">("deposit");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="goal_id" value={goalId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
        {(["deposit", "withdraw"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-lg py-2 text-sm font-medium ${kind === k ? "bg-surface shadow-sm" : "text-muted"}`} aria-pressed={kind === k}>
            {k === "deposit" ? "Vklad" : "Výběr"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Částka</span>
          <input className="input num" name="amount" inputMode="decimal" required />
          <FieldError state={state} name="amount" />
        </label>
        <label>
          <span className="label">Datum</span>
          <input className="input" type="date" name="date" defaultValue={today} required />
        </label>
      </div>
      <input className="input" name="note" placeholder="Poznámka (volitelně)" maxLength={200} aria-label="Poznámka" />
      <FormError state={state} />
      <button className="btn-primary w-full" disabled={pending}>
        {kind === "deposit" ? "Přidat vklad" : "Zapsat výběr"}
      </button>
    </form>
  );
}
