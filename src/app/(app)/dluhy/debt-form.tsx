"use client";

import { useEffect, useState } from "react";
import { saveDebt, useFormAction } from "@/lib/actions";
import { CURRENCIES, FieldError, FormError } from "@/components/fields";
import { centsToInput } from "@/lib/domain/money";
import { todayISO } from "@/lib/domain/dates";
import type { Debt, DebtDirection } from "@/lib/types";

export function DebtForm({ debt, currency, onDone }: { debt?: Debt; currency: string; onDone?: () => void }) {
  const [state, action, pending] = useFormAction(saveDebt);
  const [direction, setDirection] = useState<DebtDirection>(debt?.direction ?? "owed_to_me");
  useEffect(() => {
    if (state?.ok && debt) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form action={action} className="space-y-3">
      {debt && <input type="hidden" name="id" value={debt.id} />}
      <input type="hidden" name="direction" value={direction} />
      <div className="grid grid-cols-2 rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Směr">
        {(["owed_to_me", "i_owe"] as const).map((d) => (
          <button key={d} type="button" role="tab" aria-selected={direction === d} onClick={() => setDirection(d)} className={`rounded-lg py-2 text-sm font-semibold ${direction === d ? "bg-surface shadow-sm" : "text-muted"}`}>
            {d === "owed_to_me" ? "Půjčil/a jsem" : "Dlužím"}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="label">{direction === "owed_to_me" ? "Kdo mi dluží" : "Komu dlužím"}</span>
        <input className="input" name="person" defaultValue={debt?.person ?? ""} maxLength={60} required autoFocus={!debt} />
        <FieldError state={state} name="person" />
      </label>
      <label className="block">
        <span className="label">Za co (volitelně)</span>
        <input className="input" name="title" defaultValue={debt?.title ?? ""} maxLength={120} placeholder="např. lístky na koncert" />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-2">
          <span className="label">Částka</span>
          <input className="input num" name="amount" inputMode="decimal" defaultValue={debt ? centsToInput(debt.amount) : ""} required />
          <FieldError state={state} name="amount" />
        </label>
        <label>
          <span className="label">Měna</span>
          <select className="input" name="currency" defaultValue={debt?.currency ?? currency}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Datum</span>
          <input className="input" type="date" name="date" defaultValue={debt?.date ?? todayISO()} required />
        </label>
        <label>
          <span className="label">Splatnost (volitelně)</span>
          <input className="input" type="date" name="due_date" defaultValue={debt?.due_date ?? ""} />
          <FieldError state={state} name="due_date" />
        </label>
      </div>
      <FormError state={state} />
      <button className="btn-primary w-full" disabled={pending}>
        {debt ? "Uložit změny" : "Přidat záznam"}
      </button>
    </form>
  );
}
