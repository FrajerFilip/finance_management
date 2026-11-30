"use client";

import { useActionState, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { updateProfile } from "@/actions/finance";
import { deleteAccount } from "@/actions/auth";
import { CURRENCIES, FieldError, FormError } from "@/components/fields";
import { usePrivacy } from "@/components/providers";
import { centsToInput } from "@/lib/domain/money";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <label className="col-span-2">
        <span className="label">Měna</span>
        <select className="input" name="currency" defaultValue={profile.currency}>
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Měsíční příjem</span>
        <input className="input num" name="monthly_income" inputMode="decimal" defaultValue={profile.monthly_income != null ? centsToInput(Number(profile.monthly_income)) : ""} />
        <FieldError state={state} name="monthly_income" />
      </label>
      <label>
        <span className="label">Měsíční rozpočet</span>
        <input className="input num" name="monthly_budget" inputMode="decimal" defaultValue={profile.monthly_budget != null ? centsToInput(Number(profile.monthly_budget)) : ""} />
        <FieldError state={state} name="monthly_budget" />
      </label>
      <div className="col-span-2">
        <FormError state={state} />
        {state?.ok && <p className="mb-2 text-sm text-income">Uloženo.</p>}
        <button className="btn-primary w-full" disabled={pending}>
          Uložit
        </button>
      </div>
    </form>
  );
}

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const opts = [
    { v: "light", l: "Světlý" },
    { v: "dark", l: "Tmavý" },
    { v: "system", l: "Podle systému" },
  ];
  return (
    <div>
      <span className="label">Motiv</span>
      <div className="grid grid-cols-3 rounded-xl bg-surface-2 p-1">
        {opts.map((o) => (
          <button
            key={o.v}
            onClick={() => setTheme(o.v)}
            className={`rounded-lg py-2 text-sm font-medium ${mounted && theme === o.v ? "bg-surface shadow-sm" : "text-muted"}`}
            aria-pressed={mounted && theme === o.v}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PrivacySwitch() {
  const { hidden, toggle } = usePrivacy();
  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        <span className="block font-medium">Skrýt částky</span>
        <span className="block text-sm text-muted">Rozmaže všechna čísla – hodí se na veřejnosti. Přepínač je i v záhlaví (👁).</span>
      </span>
      <input type="checkbox" checked={hidden} onChange={toggle} className="h-5 w-5 accent-[var(--brand)]" />
    </label>
  );
}

export function DeleteAccount() {
  const [confirm, setConfirm] = useState("");
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button className="w-full text-sm font-semibold text-expense underline" onClick={() => setOpen(true)}>
        Smazat účet a všechna data
      </button>
    );
  return (
    <form action={deleteAccount} className="space-y-2 rounded-xl border border-expense/40 p-3">
      <p className="text-sm">
        Tímto <strong>nevratně</strong> smažeš účet, všechny transakce, účty a kategorie. Pro jistotu si nejdřív stáhni export. Pro potvrzení napiš <strong>SMAZAT</strong>.
      </p>
      <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Potvrzení" />
      <div className="flex gap-2">
        <button className="btn flex-1 bg-expense text-white" disabled={confirm !== "SMAZAT"}>
          Smazat vše
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
          Zrušit
        </button>
      </div>
    </form>
  );
}
