"use client";

import { Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { useQuery } from "@/lib/store";
import { balances, ME } from "@/lib/domain/split";
import { GroupForm } from "./group-form";

export default function SplitGroupsPage() {
  const [adding, setAdding] = useState(false);
  const { data } = useQuery(async (r) => {
    const [profile, groups] = await Promise.all([r.getProfile(), r.listSplitGroups()]);
    const entries = await Promise.all(groups.map((g) => r.listSplitEntries(g.id)));
    return { profile, groups: groups.map((g, i) => ({ g, my: balances(entries[i], [ME, ...g.members.map((m) => m.id)]).get(ME) ?? 0, count: entries[i].length })) };
  }, []);
  if (!data) return <Skeleton />;
  const active = data.groups.filter((x) => !x.g.archived);
  const archived = data.groups.filter((x) => x.g.archived);
  const row = ({ g, my, count }: (typeof data.groups)[number]) => (
    <li key={g.id}>
      <Link href={`/deleni/skupina?id=${g.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
          <Users size={18} strokeWidth={1.5} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{g.name}</span>
          <span className="block truncate text-sm text-muted">
            Ty, {g.members.map((m) => m.name).join(", ")} · {count} záznamů
          </span>
        </span>
        <span className="text-right text-sm">
          {my === 0 ? (
            <span className="text-muted">vyrovnáno</span>
          ) : (
            <>
              <span className="block text-xs text-muted">{my > 0 ? "dluží ti" : "dlužíš"}</span>
              <Money cents={Math.abs(my)} currency={g.currency} className={`font-medium ${my > 0 ? "text-income" : "text-expense"}`} />
            </>
          )}
        </span>
      </Link>
    </li>
  );
  return (
    <>
      <PageHeader title="Dělení útrat" back="/vice" />
      {active.length === 0 && !adding ? (
        <EmptyState icon={Users} title="Dělte se o účty" text="Vytvoř skupinu – spolubydlení, dovolenou, chatu – zapisuj společné útraty a aplikace spočítá, kdo komu kolik dluží." />
      ) : (
        active.length > 0 && <ul className="card mb-4 divide-y divide-line overflow-hidden">{active.map(row)}</ul>
      )}
      {adding ? (
        <section className="card mt-4 p-4">
          <h2 className="mb-3 font-medium">Nová skupina</h2>
          <GroupForm currency={data.profile.currency} />
        </section>
      ) : (
        <button className="btn-primary mt-4 w-full" onClick={() => setAdding(true)}>
          <Plus size={18} /> Nová skupina
        </button>
      )}
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-muted">Archivované ({archived.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">{archived.map(row)}</ul>
        </details>
      )}
      <p className="mt-6 text-xs text-muted">Ostatní členové aplikaci mít nemusí – vše eviduješ ty. Svůj podíl na útratě si můžeš zapsat i jako běžný výdaj.</p>
    </>
  );
}
