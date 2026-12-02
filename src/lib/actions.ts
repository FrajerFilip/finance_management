"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { repo } from "./store";
import { todayISO } from "./domain/dates";
import { accountSchema, budgetSchema, debtPaymentSchema, debtSchema, categorySchema, depositSchema, formErrors, goalSchema, onboardingSchema, ruleSchema, transactionSchema, type FormState } from "./validation/schemas";
import { matchRule, normalizeText, suggestRuleText } from "./domain/rules";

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
    // S návrhem pravidla počká formulář na odpověď uživatele a přesměruje sám.
    if (state?.redirect && !state.suggestRule) router.push(state.redirect);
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
    const r = repo();
    if (v.type === "transfer") {
      const accs = await r.listAccounts({ includeArchived: true });
      const from = accs.find((a) => a.id === v.account_id)?.currency;
      const to = accs.find((a) => a.id === v.transfer_account_id)?.currency;
      if (from && to && from !== to) {
        if (!v.transfer_amount) return { error: "Zadej, kolik se připíše na cílový účet", fieldErrors: { transfer_amount: `Zadej částku v ${to}` } };
      } else v.transfer_amount = null;
    }
    const rules = v.type !== "transfer" && v.note ? await r.listRules() : [];
    const categories = rules.length ? await r.listCategories() : [];
    const typeOf = new Map(categories.map((c) => [c.id, c.type]));
    const sameType = rules.filter((x) => typeOf.get(x.category_id) === v.type);
    // Automatická kategorizace: bez vybrané kategorie použijeme pravidlo podle popisu.
    if (!v.category_id && v.note) v.category_id = matchRule(v.note, sameType)?.category_id ?? null;
    await r.saveTransaction(id(fd), v, repeat, todayISO());
    const redirect = fd.get("back") === "list" ? "/transakce" : "/";

    // Ruční přeřazení existující transakce → nabídneme pravidlo (pokud už neplatí).
    const orig = fd.get("orig_category");
    const recategorized = id(fd) && typeof orig === "string" && v.category_id && orig !== v.category_id;
    if (recategorized && v.note && matchRule(v.note, sameType)?.category_id !== v.category_id) {
      const text = suggestRuleText(v.note);
      if (normalizeText(text)) return { ok: true, redirect, suggestRule: { match_text: text, category_id: v.category_id! } };
    }
    return { ok: true, redirect };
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

// ---------- Fáze 2 ----------
export const setBudget: Action = async (_, fd) => {
  const p = budgetSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().setBudget(p.data.category_id, p.data.limit_amount);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};

export const saveGoal: Action = async (_, fd) => {
  const p = goalSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    const goalId = await repo().saveGoal(id(fd), p.data);
    return { ok: true, redirect: id(fd) ? undefined : `/cile/detail?id=${goalId}` };
  } catch (e) {
    return fail(e);
  }
};

export const addDeposit: Action = async (_, fd) => {
  const p = depositSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  const { goal_id, kind, amount, date, note } = p.data;
  try {
    await repo().addGoalDeposit(goal_id, kind === "withdraw" ? -amount : amount, date, note);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};

export const saveRule: Action = async (_, fd) => {
  const p = ruleSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().saveRule(id(fd), p.data);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};

// ---------- Fáze 3 ----------
export const saveDebt: Action = async (_, fd) => {
  const p = debtSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    const debtId = await repo().saveDebt(id(fd), p.data);
    return { ok: true, redirect: id(fd) ? undefined : `/dluhy/detail?id=${debtId}` };
  } catch (e) {
    return fail(e);
  }
};

export const addDebtPayment: Action = async (_, fd) => {
  const p = debtPaymentSchema.safeParse(form(fd));
  if (!p.success) return formErrors(p.error);
  try {
    await repo().addDebtPayment(p.data.debt_id, p.data.amount, p.data.date, p.data.note);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
};
