"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "@/actions/auth";

export function AuthForm({ mode, notice }: { mode: "login" | "register"; notice?: string }) {
  const [state, action, pending] = useActionState(mode === "login" ? signIn : signUp, undefined);
  if (mode === "register" && state?.ok) {
    return (
      <div className="card p-6 text-center">
        <div className="mb-2 text-3xl">📬</div>
        <p className="font-semibold">Zkontroluj e-mail</p>
        <p className="mt-1 text-sm text-muted">Poslali jsme ti odkaz pro potvrzení registrace.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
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
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
        />
      </div>
      {state?.error && (
        <p className="text-sm text-expense" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Moment…" : mode === "login" ? "Přihlásit se" : "Vytvořit účet"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Nemáš účet?{" "}
            <Link href="/registrace" className="font-semibold text-brand">
              Zaregistruj se
            </Link>
          </>
        ) : (
          <>
            Už máš účet?{" "}
            <Link href="/prihlaseni" className="font-semibold text-brand">
              Přihlas se
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
