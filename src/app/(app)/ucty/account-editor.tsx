"use client";

import { useEffect, useState } from "react";
import { Landmark, Plus } from "lucide-react";
import { saveAccount, useFormAction } from "@/lib/actions";
import { repo } from "@/lib/store";
import { AccountTypeSelect, ColorPicker, CURRENCIES, FieldError, FormError } from "@/components/fields";
import { centsToInput } from "@/lib/domain/money";
import type { AccountWithBalance } from "@/lib/types";

export function AccountEditor({ account, label, balance, baseCurrency = "CZK" }: { account?: AccountWithBalance; label?: string; balance?: React.ReactNode; baseCurrency?: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFormAction(saveAccount);
  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  const header = account ? (
    <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2" aria-expanded={open}>
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
        <Landmark size={18} strokeWidth={1.5} aria-hidden />
        <span className="absolute right-0.5 bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface" style={{ background: account.color }} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{account.name}</span>
        <span className="text-sm text-muted">
          {[label !== account.name ? label : null, account.currency !== baseCurrency ? account.currency : null].filter(Boolean).join(" · ") || "Účet"}
        </span>
      </span>
      {balance}
    </button>
  ) : (
    !open && (
      <button onClick={() => setOpen(true)} className="btn-ghost w-full">
        <Plus size={18} /> Přidat účet
      </button>
    )
  );

  return (
    <div className={account ? "" : "card"}>
      {header}
      {open && (
        <form action={action} className="space-y-3 border-t border-line p-4">
          {account && <input type="hidden" name="id" value={account.id} />}
          <label className="block">
            <span className="label">Název</span>
            <input className="input" name="name" defaultValue={account?.name ?? ""} required autoFocus />
            <FieldError state={state} name="name" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">Typ</span>
              <AccountTypeSelect name="type" defaultValue={account?.type} />
            </label>
            <label>
              <span className="label">Počáteční zůstatek</span>
              <input className="input num" name="initial_balance" inputMode="decimal" defaultValue={account ? centsToInput(account.initial_balance) : ""} placeholder="0" />
              <FieldError state={state} name="initial_balance" />
            </label>
          </div>
          <label className="block">
            <span className="label">Měna účtu</span>
            <select className="input" name="currency" defaultValue={account?.currency ?? baseCurrency}>
              {[...new Set([baseCurrency, ...CURRENCIES, account?.currency ?? baseCurrency])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {account && <span className="mt-1 block text-xs text-muted">Změna měny nepřepočítává existující transakce – jen určuje, v jaké měně jsou</span>}
          </label>
          <div>
            <span className="label">Barva</span>
            <ColorPicker name="color" defaultValue={account?.color} />
          </div>
          <FormError state={state} />
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={pending}>
              Uložit
            </button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Zavřít
            </button>
          </div>
          {account && (
            <button type="button" className="text-sm font-medium text-muted underline" onClick={() => repo().setAccountArchived(account.id, !account.archived)}>
              {account.archived ? "Obnovit účet" : "Archivovat účet (transakce zůstanou)"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
