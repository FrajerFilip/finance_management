"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { FieldError, FormError } from "@/components/fields";
import { saveRule, useFormAction } from "@/lib/actions";
import { repo, useQuery } from "@/lib/store";
import type { Category } from "@/lib/types";

export default function RulesPage() {
  const { data } = useQuery(async (r) => ({ rules: await r.listRules(), categories: await r.listCategories() }), []);
  const [applied, setApplied] = useState<string | null>(null);
  if (!data) return <Skeleton />;
  const { rules, categories } = data;
  const cat = new Map(categories.map((c) => [c.id, c]));
  const label = (c?: Category) => {
    if (!c) return "?";
    const p = c.parent_id ? cat.get(c.parent_id) : undefined;
    return `${c.icon} ${p ? p.name + " › " : ""}${c.name}`;
  };

  return (
    <>
      <PageHeader title="Pravidla kategorizace" back="/vice" />
      <p className="mb-4 text-sm text-muted">
        Když popis transakce obsahuje zadaný text, dostane transakce automaticky kategorii. Nezáleží na velkých písmenech ani diakritice. Pravidla se použijí při ručním zadání bez kategorie i při importu z banky.
      </p>
      <section className="card mb-4 p-4">
        <h2 className="mb-3 font-semibold">Nové pravidlo</h2>
        <RuleForm categories={categories} />
      </section>
      {rules.length > 0 && (
        <>
          <ul className="card mb-4 divide-y divide-line overflow-hidden">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">„{r.match_text}“</span>
                  <span className="block truncate text-sm text-muted">→ {label(cat.get(r.category_id))}</span>
                </span>
                <button className="rounded-full p-2 text-muted hover:text-expense" onClick={() => repo().deleteRule(r.id)} aria-label={`Smazat pravidlo ${r.match_text}`}>
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
          <button
            className="btn-ghost w-full"
            onClick={async () => {
              const n = await repo().applyRules();
              setApplied(n ? `Zařazeno ${n} transakcí.` : "Žádná nezařazená transakce neodpovídá pravidlům.");
            }}
          >
            <Wand2 size={16} /> Použít na nezařazené transakce
          </button>
          {applied && (
            <p className="mt-2 text-center text-sm text-muted" role="status">
              {applied}
            </p>
          )}
        </>
      )}
    </>
  );
}

function RuleForm({ categories }: { categories: Category[] }) {
  const [state, action, pending] = useFormAction(saveRule);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const active = categories.filter((c) => !c.archived);
  const mains = active.filter((c) => !c.parent_id);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <label className="block">
        <span className="label">Popis obsahuje</span>
        <input className="input" name="match_text" placeholder="např. Albert" maxLength={60} required />
        <FieldError state={state} name="match_text" />
      </label>
      <label className="block">
        <span className="label">Kategorie</span>
        <select className="input" name="category_id" required>
          {(["expense", "income"] as const).map((type) => (
            <optgroup key={type} label={type === "expense" ? "Výdaje" : "Příjmy"}>
              {mains
                .filter((m) => m.type === type)
                .flatMap((m) => [m, ...active.filter((s) => s.parent_id === m.id)])
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent_id ? "   " : ""}
                    {c.icon} {c.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <FormError state={state} />
      <button className="btn-primary w-full" disabled={pending}>
        Přidat pravidlo
      </button>
    </form>
  );
}
