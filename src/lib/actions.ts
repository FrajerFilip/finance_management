"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { repo } from "./store";
import { todayISO } from "./domain/dates";
import { accountSchema, categorySchema, formErrors, onboardingSchema, transactionSchema, type FormState } from "./validation/schemas";

const form = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
const id = (fd: FormData) => {
  const v = fd.get("id");
  return typeof v === "string" && v ? v : null;
};
const fail = (e: unknown): FormState => ({ error: e instanceof Error ? e.message : "Něco se nepovedlo." });

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

/** useActionState + přesměrování, když akce vrátí `redirect`. */
export function useFormAction(action: Action) {
  const router = useRouter();
  const [state, run, pending] = useActionState(action, undefined);
  useEffect(() => {
    if (state?.redirect) router.push(state.redirect);
  }, [state, router]);
  return [state, run, pending] as const;
}

export const completeOnboarding: Action = async (_, fd) => {
  const p = onboardingSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().completeOnboarding(p.data);
    return { ok: true, redirect: "/" };
  } catch (e) {
    return fail(e);
  }
};

export const updateProfile: Action = async (_, fd) => {
  const p = onboardingSchema.pick({ currency: true, monthly_income: true, monthly_budget: true }).safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().updateProfile(p.data);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};

export const saveAccount: Action = async (_, fd) => {
  const p = accountSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().saveAccount(id(fd), p.data);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};

export const saveTransaction: Action = async (_, fd) => {
  const p = transactionSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  const { repeat, ...v } = p.data;
  try {
    await repo().saveTransaction(id(fd), v, repeat, todayISO());
    return { ok: true, redirect: fd.get("back") === "list" ? "/transakce" : "/" };
  } catch (e) {
    return fail(e);
  }
};

export const saveCategory: Action = async (_, fd) => {
  const p = categorySchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().saveCategory(id(fd), p.data);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};
