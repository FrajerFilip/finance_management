"use client";

import { PiggyBank } from "lucide-react";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { GoalLink } from "@/components/goal-card";
import { Money } from "@/components/money";
import { useQuery } from "@/lib/store";
import { todayISO } from "@/lib/domain/dates";
import { recommendedMonthly } from "@/lib/domain/goals";
import { GoalForm } from "./goal-form";

export default function GoalsPage() {
  const today = todayISO();
  const [adding, setAdding] = useState(false);
  const { data } = useQuery(async (r) => ({ profile: await r.getProfile(), goals: await r.listGoals() }), []);
  if (!data) return <Skeleton />;
  const { profile, goals } = data;
  const active = goals.filter((g) => !g.archived);
  const archived = goals.filter((g) => g.archived);
  const monthlyTotal = active.reduce((s, g) => s + (recommendedMonthly(g.saved, g.target_amount, today, g.deadline) ?? 0), 0);

  return (
    <>
      <PageHeader title="Spořicí cíle" back="/vice" />
      {active.length > 0 && monthlyTotal > 0 && (
        <section className="card mb-4 p-4">
          <p className="text-sm text-muted">Doporučená měsíční úložka na všechny cíle s termínem</p>
          <Money cents={monthlyTotal} currency={profile.currency} className="text-2xl font-medium" />
        </section>
      )}
      {active.length === 0 && !adding ? (
        <EmptyState icon={PiggyBank} title="Na co šetříš" text="Založ si cíl – dovolenou, nové kolo nebo rezervu. Aplikace spočítá, kolik odkládat každý měsíc." />
      ) : (
        <div className="mb-4 space-y-3">
          {active.map((g) => (
            <GoalLink key={g.id} goal={g} currency={profile.currency} today={today} />
          ))}
        </div>
      )}
      {adding ? (
        <section className="card mt-4 p-4">
          <h2 className="mb-3 font-medium">Nový cíl</h2>
          <GoalForm />
        </section>
      ) : (
        <button className="btn-primary mt-4 w-full" onClick={() => setAdding(true)}>
          <Plus size={18} /> Nový cíl
        </button>
      )}
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-muted">Archivované cíle ({archived.length})</summary>
          <div className="mt-2 space-y-3 opacity-70">
            {archived.map((g) => (
              <GoalLink key={g.id} goal={g} currency={profile.currency} today={today} />
            ))}
          </div>
        </details>
      )}
    </>
  );
}
