import { notFound } from "next/navigation";
import { PageHeader } from "@/components/header";
import { TransactionForm } from "@/components/tx-form";
import { getAccounts, getCategories, getSession, normalizeTx } from "@/lib/data";
import { todayISO } from "@/lib/domain/dates";
import type { Transaction } from "@/lib/types";

export const metadata = { title: "Upravit transakci" };

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await getSession();
  const [{ data }, accounts, categories] = await Promise.all([
    supabase.from("transactions").select("*").eq("id", id).maybeSingle(),
    getAccounts({ includeArchived: true }),
    getCategories(),
  ]);
  if (!data) notFound();
  const tx = normalizeTx(data as Transaction);
  return (
    <>
      <PageHeader title="Upravit transakci" back="/transakce" />
      {tx.recurring_id && <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm">Tato transakce vznikla z opakované platby. Změna se týká jen tohoto výskytu.</p>}
      <TransactionForm accounts={accounts} categories={categories} today={todayISO()} initial={tx} editId={tx.id} back="list" />
    </>
  );
}
