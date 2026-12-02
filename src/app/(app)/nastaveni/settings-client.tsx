"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { updateProfile, useFormAction } from "@/lib/actions";
import { localRepo, repo } from "@/lib/store";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";
import { CURRENCIES, FieldError, FormError } from "@/components/fields";
import { usePrivacy } from "@/components/providers";
import { centsToInput } from "@/lib/domain/money";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useFormAction(updateProfile);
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
        {state?.ok && <p className="mb-2 text-sm text-income">Uloženo</p>}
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
        <span className="block text-sm text-muted">Rozmaže všechna čísla – hodí se na veřejnosti. Přepínač je i v záhlaví (ikona oka).</span>
      </span>
      <input type="checkbox" checked={hidden} onChange={toggle} className="h-5 w-5 accent-[var(--brand)]" />
    </label>
  );
}

export function AccountSection() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    if (CLOUD_ENABLED) supabase().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  if (!CLOUD_ENABLED)
    return (
      <p className="text-sm text-muted">
        Data jsou uložená jen v tomto prohlížeči. Pro synchronizaci mezi zařízeními lze později zapnout cloud (Supabase) – postup je v README. Data z tohoto zařízení se pak dají přenést.
      </p>
    );
  return (
    <>
      <p className="text-sm text-muted">Přihlášen/a jako {email}</p>
      <button className="btn-ghost w-full" onClick={() => supabase().auth.signOut()}>
        Odhlásit se
      </button>
    </>
  );
}

/** V cloudovém režimu nabídne přenos dat, která zůstala v tomto prohlížeči z lokálního režimu. */
export function CloudMigration() {
  const [count, setCount] = useState(0);
  const [state, setState] = useState<"idle" | "busy" | "done" | string>("idle");
  useEffect(() => {
    localRepo()
      .queryTransactions({})
      .then((t) => setCount(t.length))
      .catch(() => {});
  }, []);
  if (count === 0 && state !== "done") return null;
  const migrate = async () => {
    setState("busy");
    try {
      await repo().restoreBackup(await localRepo().exportBackup());
      setState("done");
    } catch (e) {
      setState(e instanceof Error ? e.message : "Přenos se nezdařil.");
    }
  };
  return (
    <section className="card space-y-3 p-4">
      <h2 className="font-medium">Data z tohoto zařízení</h2>
      {state === "done" ? (
        <p className="rounded-xl bg-income/10 p-3 text-sm">Hotovo – data jsou v cloudu. Kopie v prohlížeči zůstala jako záloha.</p>
      ) : (
        <>
          <p className="text-sm text-muted">V tomto prohlížeči je {count} transakcí z režimu bez účtu. Můžeš je přenést do cloudu (jen do prázdného účtu).</p>
          <button className="btn-primary w-full" disabled={state === "busy"} onClick={migrate}>
            {state === "busy" ? "Přenáším…" : "Přenést do cloudu"}
          </button>
          {state !== "idle" && state !== "busy" && <p className="text-sm text-expense">{state}</p>}
        </>
      )}
    </section>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const [confirmText, setConfirm] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const label = CLOUD_ENABLED ? "Smazat účet a všechna data" : "Smazat všechna data v tomto zařízení";
  if (!open)
    return (
      <button className="w-full text-sm font-medium text-expense underline" onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  const run = async () => {
    setPending(true);
    await repo().deleteAll();
    if (CLOUD_ENABLED) location.replace("/registrace/?smazano=1");
    else router.replace("/onboarding");
  };
  return (
    <div className="space-y-2 rounded-xl border border-expense/40 p-3">
      <p className="text-sm">
        Tímto <strong>nevratně</strong> smažeš {CLOUD_ENABLED ? "účet, " : ""}všechny transakce, účty a kategorie. Pro jistotu si nejdřív stáhni zálohu. Pro potvrzení napiš <strong>SMAZAT</strong>.
      </p>
      <input className="input" value={confirmText} onChange={(e) => setConfirm(e.target.value)} aria-label="Potvrzení" />
      <div className="flex gap-2">
        <button className="btn flex-1 bg-expense text-white" disabled={confirmText !== "SMAZAT" || pending} onClick={run}>
          Smazat vše
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
          Zrušit
        </button>
      </div>
    </div>
  );
}
