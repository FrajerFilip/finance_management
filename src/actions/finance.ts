"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/data";
import { todayISO } from "@/lib/domain/dates";
import { nextOccurrence } from "@/lib/domain/recurring";
import { importHashes } from "@/lib/domain/csv";
import {
  accountSchema,
  categorySchema,
  formErrors,
  importSchema,
  onboardingSchema,
  transactionSchema,
  type FormState,
} from "@/lib/validation/schemas";

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function assertUuid(id: unknown): asserts id is string {
  if (typeof id !== "string" || !uuidRe.test(id)) throw new Error("Neplatné ID");
}

const form = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));

function revalidateAll() {
  revalidatePath("/", "layout");
}

// ---------- Onboarding ----------
export async function completeOnboarding(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = onboardingSchema.safeParse(form(fd));
  if (!parsed.success) return formErrors(parsed.error);
  const { supabase, user } = await getSession();
  const v = parsed.data;
  const { count } = await supabase.from("accounts").select("id", { count: "exact", head: true });
  if (!count) {
    const { error } = await supabase.from("accounts").insert({
      user_id: user.id,
      name: v.account_name,
      type: v.account_type,
      initial_balance: v.initial_balance,
      currency: v.currency,
    });
    if (error) return { error: "Účet se nepodařilo vytvořit." };
  }
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, currency: v.currency, monthly_income: v.monthly_income, monthly_budget: v.monthly_budget, onboarded_at: new Date().toISOString() });
  if (error) return { error: "Nastavení se nepodařilo uložit." };
  revalidateAll();
  redirect("/");
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = onboardingSchema.pick({ currency: true, monthly_income: true, monthly_budget: true }).safeParse(form(fd));
  if (!parsed.success) return formErrors(parsed.error);
  const { supabase, user } = await getSession();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { error: "Uložení se nezdařilo." };
  revalidateAll();
  return { ok: true };
}

// ---------- Účty ----------
export async function saveAccount(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = accountSchema.safeParse(form(fd));
  if (!parsed.success) return formErrors(parsed.error);
  const { supabase, user } = await getSession();
  const id = fd.get("id");
  const { error } =
    typeof id === "string" && id
      ? await supabase.from("accounts").update(parsed.data).eq("id", id)
      : await supabase.from("accounts").insert({ ...parsed.data, user_id: user.id });
  if (error) return { error: "Účet se nepodařilo uložit." };
  revalidateAll();
  return { ok: true };
}

export async function setAccountArchived(id: string, archived: boolean) {
  assertUuid(id);
  const { supabase } = await getSession();
  await supabase.from("accounts").update({ archived }).eq("id", id);
  revalidateAll();
}

// ---------- Transakce ----------
export async function saveTransaction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = transactionSchema.safeParse(form(fd));
  if (!parsed.success) return formErrors(parsed.error);
  const { supabase, user } = await getSession();
  const { repeat, ...v } = parsed.data;
  const id = fd.get("id");
  const isEdit = typeof id === "string" && id;

  if (isEdit) {
    const { error } = await supabase.from("transactions").update(v).eq("id", id);
    if (error) return { error: "Transakci se nepodařilo uložit." };
  } else if (repeat !== "none") {
    // Opakovaná: vytvoříme pravidlo a první výskyt, další dopíše materializeRecurring().
    const rule = { frequency: repeat, interval_count: 1, start_date: v.date };
    const today = todayISO();
    const { date, ...template } = v;
    const { data: rec, error } = await supabase
      .from("recurring")
      .insert({ ...template, user_id: user.id, frequency: repeat, interval_count: 1, start_date: date, next_date: date })
      .select("id")
      .single();
    if (error) return { error: "Opakovanou transakci se nepodařilo uložit." };
    if (v.date <= today) {
      await supabase.from("transactions").insert({ ...v, user_id: user.id, recurring_id: rec.id });
      await supabase.from("recurring").update({ next_date: nextOccurrence(v.date, rule) }).eq("id", rec.id);
    }
  } else {
    const { error } = await supabase.from("transactions").insert({ ...v, user_id: user.id });
    if (error) return { error: "Transakci se nepodařilo uložit." };
  }
  revalidateAll();
  redirect(fd.get("back") === "list" ? "/transakce" : "/");
}

export async function deleteTransaction(id: string) {
  assertUuid(id);
  const { supabase } = await getSession();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error("Smazání se nezdařilo.");
  revalidateAll();
}

// ---------- Opakované ----------
export async function setRecurringActive(id: string, active: boolean) {
  assertUuid(id);
  const { supabase } = await getSession();
  const patch: { active: boolean; next_date?: string } = { active };
  if (active) {
    // Po obnovení nedopisujeme zmeškané výskyty – pokračujeme od dneška.
    const { data } = await supabase.from("recurring").select("*").eq("id", id).single();
    if (data) {
      let d = data.next_date as string;
      const today = todayISO();
      while (d < today) d = nextOccurrence(d, data);
      patch.next_date = d;
    }
  }
  await supabase.from("recurring").update(patch).eq("id", id);
  revalidateAll();
}

export async function deleteRecurring(id: string) {
  assertUuid(id);
  const { supabase } = await getSession();
  await supabase.from("recurring").delete().eq("id", id);
  revalidateAll();
}

// ---------- Kategorie ----------
export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = categorySchema.safeParse(form(fd));
  if (!parsed.success) return formErrors(parsed.error);
  const { supabase, user } = await getSession();
  const id = fd.get("id");
  const v = parsed.data;
  if (v.parent_id) {
    const { data: parent } = await supabase.from("categories").select("type, parent_id").eq("id", v.parent_id).single();
    if (!parent || parent.parent_id) return { error: "Podkategorie může být jen pod hlavní kategorií." };
    v.type = parent.type;
  }
  const { error } =
    typeof id === "string" && id
      ? await supabase.from("categories").update(v).eq("id", id)
      : await supabase.from("categories").insert({ ...v, user_id: user.id });
  if (error) return { error: "Kategorii se nepodařilo uložit." };
  revalidateAll();
  return { ok: true };
}

export async function setCategoryArchived(id: string, archived: boolean) {
  assertUuid(id);
  const { supabase } = await getSession();
  await supabase.from("categories").update({ archived }).or(`id.eq.${id},parent_id.eq.${id}`);
  revalidateAll();
}

// ---------- Import ----------
export async function importTransactions(input: unknown): Promise<{ inserted: number; skipped: number } | { error: string }> {
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { error: "Neplatná data importu." };
  const { supabase, user } = await getSession();
  const { account_id, rows } = parsed.data;
  const hashes = importHashes(account_id, rows);
  const records = rows.map((r, i) => ({ ...r, user_id: user.id, account_id, import_hash: hashes[i] }));
  const { data, error } = await supabase
    .from("transactions")
    .upsert(records, { onConflict: "user_id,import_hash", ignoreDuplicates: true })
    .select("id");
  if (error) return { error: "Import se nezdařil: " + error.message };
  revalidateAll();
  const inserted = data?.length ?? 0;
  return { inserted, skipped: rows.length - inserted };
}
