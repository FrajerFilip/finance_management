"use client";

import { useActionState } from "react";
import { completeOnboarding } from "@/actions/finance";
import { AccountTypeSelect, CURRENCIES, FieldError, FormError } from "@/components/fields";

export function OnboardingForm() {
  const [state, action, pending] = useActionState(completeOnboarding, undefined);
  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">1. Měna</h2>
        <select className="input" name="currency" defaultValue="CZK" aria-label="Měna">
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">2. První účet</h2>
        <div>
          <label className="label" htmlFor="account_name">
            Název
          </label>
          <input className="input" id="account_name" name="account_name" defaultValue="Běžný účet" required />
          <FieldError state={state} name="account_name" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="account_type">
              Typ
            </label>
            <AccountTypeSelect name="account_type" id="account_type" />
          </div>
          <div>
            <label className="label" htmlFor="initial_balance">
              Zůstatek
            </label>
            <input className="input num" id="initial_balance" name="initial_balance" inputMode="decimal" placeholder="0" />
            <FieldError state={state} name="initial_balance" />
          </div>
        </div>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">
          3. Měsíční plán <span className="font-normal text-muted">(volitelné)</span>
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="monthly_income">
              Příjem
            </label>
            <input className="input num" id="monthly_income" name="monthly_income" inputMode="decimal" placeholder="např. 35 000" />
            <FieldError state={state} name="monthly_income" />
          </div>
          <div>
            <label className="label" htmlFor="monthly_budget">
              Rozpočet
            </label>
            <input className="input num" id="monthly_budget" name="monthly_budget" inputMode="decimal" placeholder="např. 25 000" />
            <FieldError state={state} name="monthly_budget" />
          </div>
        </div>
      </section>

      <FormError state={state} />
      <button className="btn-primary w-full py-3" disabled={pending}>
        {pending ? "Ukládám…" : "Začít"}
      </button>
    </form>
  );
}
