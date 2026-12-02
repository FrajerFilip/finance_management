"use client";

import { useEffect, useState } from "react";
import { saveGoal, useFormAction } from "@/lib/actions";
import { CatIcon, GOAL_ICON_CHOICES, iconKey } from "@/lib/icons";
import { ColorPicker, FieldError, FormError } from "@/components/fields";
import { centsToInput } from "@/lib/domain/money";
import type { Goal } from "@/lib/types";

export function GoalForm({ goal, onDone }: { goal?: Goal; onDone?: () => void }) {
  const [state, action, pending] = useFormAction(saveGoal);
  const [icon, setIcon] = useState(iconKey(goal?.icon ?? "target"));
  useEffect(() => {
    if (state?.ok && goal) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form action={action} className="space-y-3">
      {goal && <input type="hidden" name="id" value={goal.id} />}
      <input type="hidden" name="icon" value={icon} />
      <label className="block">
        <span className="label">Název</span>
        <input className="input" name="name" defaultValue={goal?.name ?? ""} placeholder="např. Dovolená v Itálii" maxLength={60} required autoFocus={!goal} />
        <FieldError state={state} name="name" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Cílová částka</span>
          <input className="input num" name="target_amount" inputMode="decimal" defaultValue={goal ? centsToInput(goal.target_amount) : ""} required />
          <FieldError state={state} name="target_amount" />
        </label>
        <label>
          <span className="label">Termín (volitelně)</span>
          <input className="input" type="date" name="deadline" defaultValue={goal?.deadline ?? ""} />
          <FieldError state={state} name="deadline" />
        </label>
      </div>
      <div>
        <span className="label">Ikona</span>
        <div className="flex flex-wrap gap-1">
          {GOAL_ICON_CHOICES.map((i) => (
            <button
              type="button"
              key={i}
              onClick={() => setIcon(i)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 ${icon === i ? "bg-brand/10 text-brand ring-1 ring-brand" : "text-muted hover:bg-surface-2"}`}
              aria-pressed={icon === i}
              aria-label={i}
            >
              <CatIcon icon={i} />
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Barva</span>
        <ColorPicker name="color" defaultValue={goal?.color} />
      </div>
      <FormError state={state} />
      <button className="btn-primary w-full" disabled={pending}>
        {goal ? "Uložit změny" : "Vytvořit cíl"}
      </button>
    </form>
  );
}
