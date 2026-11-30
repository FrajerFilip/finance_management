import { PageHeader } from "@/components/header";
import { TransactionForm } from "@/components/tx-form";
import { EmptyState } from "@/components/empty-state";
import { getAccounts, getCategories, getSession, normalizeTx } from "@/lib/data";
import { todayISO } from "@/lib/domain/dates";
import type { Transaction } from "@/lib/types";

export const metadata = { title: "Nová transakce" };

export default async function NewTransactionPage({ searchParams }: { searchParams: Promise<{ z?: string; typ?: string }> }) {
  const { z, typ } = await searchParams;
  const { supabase } = await getSession();
  const [accounts, categories] = await Promise.all([getAccounts(), getCategories()]);
  let initial: Partial<Transaction> | undefined;
  if (z && /^[0-9a-f-]{36}$/i.test(z)) {
    const { data } = await supabase.from("transactions").select("*").eq("id", z).maybeSingle();
    // Duplikace: vše stejné, jen dnešní datum.
    if (data) initial = { ...normalizeTx(data as Transaction), date: todayISO() };
  } else if (typ === "income" || typ === "transfer") {
    initial = { type: typ };
  }
  return (
    <>
      <PageHeader title={z ? "Duplikovat transakci" : "Nová transakce"} back="/" />
      {accounts.length === 0 ? (
        <EmptyState icon="🏦" title="Nejdřív si založ účet" href="/ucty" cta="Přidat účet" />
      ) : (
        <TransactionForm accounts={accounts} categories={categories} today={todayISO()} initial={initial} />
      )}
    </>
  );
}
