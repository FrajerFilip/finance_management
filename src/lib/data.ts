import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { todayISO } from "./domain/dates";
import { dueOccurrences } from "./domain/recurring";
import type { Account, AccountWithBalance, Category, Profile, Recurring, Transaction } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/prihlaseni");
  return { supabase, user };
});

export const getProfile = cache(async (): Promise<Profile> => {
  const { supabase, user } = await getSession();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (data) return data as Profile;
  // Profil chybí (např. migrace spuštěna až po registraci) → vytvoříme ho.
  const { data: created, error } = await supabase.from("profiles").insert({ id: user.id }).select("*").single();
  if (error) throw error;
  return created as Profile;
});

export const getAccounts = cache(async (opts: { includeArchived?: boolean } = {}): Promise<AccountWithBalance[]> => {
  const { supabase } = await getSession();
  let q = supabase.from("accounts").select("*").order("sort_order").order("created_at");
  if (!opts.includeArchived) q = q.eq("archived", false);
  const [{ data: accounts, error }, { data: balances }] = await Promise.all([q, supabase.from("account_balances").select("account_id, balance")]);
  if (error) throw error;
  const map = new Map((balances ?? []).map((b) => [b.account_id as string, Number(b.balance)]));
  return (accounts as Account[]).map((a) => ({ ...a, initial_balance: Number(a.initial_balance), balance: map.get(a.id) ?? Number(a.initial_balance) }));
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const { supabase } = await getSession();
  const { data, error } = await supabase.from("categories").select("*").order("name");
  if (error) throw error;
  return data as Category[];
});

export function normalizeTx(t: Transaction): Transaction {
  return { ...t, amount: Number(t.amount) };
}

export async function getTransactionsBetween(start: string, end: string): Promise<Transaction[]> {
  const { supabase } = await getSession();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .gte("date", start)
    .lte("date", end)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return (data as Transaction[]).map(normalizeTx);
}

/**
 * Zapíše všechny splatné výskyty opakovaných transakcí (do dneška včetně).
 * Volá se při načtení aplikace – nepotřebuje placený cron.
 * Unikátní index (recurring_id, date) brání duplicitám i při souběhu.
 */
export async function materializeRecurring(): Promise<number> {
  const { supabase, user } = await getSession();
  const today = todayISO();
  const { data, error } = await supabase.from("recurring").select("*").eq("active", true).lte("next_date", today);
  if (error || !data?.length) return 0;
  let created = 0;
  for (const r of data as Recurring[]) {
    const { dates, nextDate, finished } = dueOccurrences(r.next_date, r, today);
    if (dates.length) {
      const rows = dates.map((date) => ({
        user_id: user.id,
        account_id: r.account_id,
        transfer_account_id: r.transfer_account_id,
        category_id: r.type === "transfer" ? null : r.category_id,
        type: r.type,
        amount: r.amount,
        date,
        note: r.note,
        recurring_id: r.id,
      }));
      const { error: insErr } = await supabase.from("transactions").upsert(rows, { onConflict: "recurring_id,date", ignoreDuplicates: true });
      if (insErr) continue;
      created += rows.length;
    }
    await supabase.from("recurring").update({ next_date: nextDate, active: !finished }).eq("id", r.id).eq("next_date", r.next_date);
  }
  return created;
}
