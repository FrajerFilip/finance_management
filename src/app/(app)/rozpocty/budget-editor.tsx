"use client";

import { useEffect, useRef } from "react";
import { setBudget, useFormAction } from "@/lib/actions";
import { repo } from "@/lib/store";
import { FieldError, FormError } from "@/components/fields";
import { centsToInput, formatMoney } from "@/lib/domain/money";
import type { Category } from "@/lib/types";

interface Props {
  categoryId?: string;
  limit?: number;
  categories?: Category[];
  spent?: Map<string, number>;
  currency?: string;
  onDone: () => void;
}

export function BudgetEditor({ categoryId, limit, categories, spent, currency = "CZK", onDone }: Props) {
  const [state, action, pending] = useFormAction(setBudget);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      onDone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      {categoryId ? (
        <input type="hidden" name="category_id" value={categoryId} />
      ) : (
        <label className="block">
          <span className="label">Kategorie</span>
          <select className="input" name="category_id" required>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
                {spent?.get(c.id) ? ` (utraceno ${formatMoney(spent.get(c.id)!, currency)})` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        <span className="label">Měsíční limit</span>
        <input className="input num" name="limit_amount" inputMode="decimal" defaultValue={limit ? centsToInput(limit) : ""} placeholder="např. 6 000" required />
        <FieldError state={state} name="limit_amount" />
      </label>
      <FormError state={state} />
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={pending}>
          Uložit limit
        </button>
        {categoryId && (
          <button
            type="button"
            className="btn-ghost text-expense"
            onClick={async () => {
              await repo().setBudget(categoryId, null);
              onDone();
            }}
          >
            Zrušit limit
          </button>
        )}
      </div>
    </form>
  );
}
