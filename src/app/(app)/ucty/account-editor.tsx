"use client";

import { useActionState, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { saveAccount, setAccountArchived } from "@/actions/finance";
import { AccountTypeSelect, ColorPicker, FieldError, FormError } from "@/components/fields";
import { centsToInput } from "@/lib/domain/money";
import type { AccountWithBalance } from "@/lib/types";

export function AccountEditor({ account, label, balance }: { account?: AccountWithBalance; label?: string; currency: string; balance?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(saveAccount, undefined);
  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);

  const header = account ? (
    <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2" aria-expanded={open}>
      <span className="h-9 w-9 shrink-0 rounded-full" style={{ background: account.color }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{account.name}</span>
        <span className="text-sm text-muted">{label}</span>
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
            <button type="button" className="text-sm font-semibold text-muted underline" onClick={() => setAccountArchived(account.id, !account.archived)}>
              {account.archived ? "Obnovit účet" : "Archivovat účet (transakce zůstanou)"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
