"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";

const credentials = z.object({
  email: z.string().trim().email("Neplatný e-mail"),
  password: z.string().min(8, "Heslo musí mít alespoň 8 znaků"),
});

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    // Bez Supabase se nepřihlašuje – data jsou v tomto zařízení.
    if (!CLOUD_ENABLED) router.replace("/");
  }, [router]);

  const notice = sp.get("chyba") ? "Odkaz je neplatný nebo vypršel. Zkus se přihlásit." : sp.get("smazano") ? "Tvůj účet a všechna data byla smazána." : null;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const parsed = credentials.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setPending(true);
    try {
      const sb = supabase();
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword(parsed.data);
        if (error) return setError(error.message === "Email not confirmed" ? "E-mail ještě není potvrzený – klikni na odkaz v e-mailu." : "Nesprávný e-mail nebo heslo.");
        router.replace("/");
      } else {
        const { data, error } = await sb.auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${location.origin}/auth/confirm` } });
        if (error) return setError(error.message.includes("registered") ? "Tento e-mail už je zaregistrovaný." : "Registrace se nezdařila: " + error.message);
        if (data.session) router.replace("/onboarding");
        else setSent(true);
      }
    } finally {
      setPending(false);
    }
  };

  if (sent) {
    return (
      <div className="card p-6 text-center">
        <MailCheck size={28} strokeWidth={1.5} className="mx-auto mb-3 text-muted" />
        <p className="font-medium">Zkontroluj e-mail</p>
        <p className="mt-1 text-sm text-muted">Poslali jsme ti odkaz pro potvrzení registrace</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {notice && <p className="rounded-xl bg-surface-2 p-3 text-sm">{notice}</p>}
      <div>
        <label className="label" htmlFor="email">
          E-mail
        </label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Heslo
        </label>
        <input className="input" id="password" name="password" type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
      </div>
      {error && (
        <p className="text-sm text-expense" role="alert">
          {error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Moment…" : mode === "login" ? "Přihlásit se" : "Vytvořit účet"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Nemáš účet?{" "}
            <Link href="/registrace" className="font-medium text-brand">
              Zaregistruj se
            </Link>
          </>
        ) : (
          <>
            Už máš účet?{" "}
            <Link href="/prihlaseni" className="font-medium text-brand">
              Přihlas se
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
