"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/header";
import { TransactionForm } from "@/components/tx-form";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { todayISO } from "@/lib/domain/dates";
import type { Transaction } from "@/lib/types";

export default function NewTransactionPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <NewTransaction />
    </Suspense>
  );
}

function NewTransaction() {
  const sp = useSearchParams();
  const z = sp.get("z");
  const typ = sp.get("typ");
  const today = todayISO();
  // Bez sledování změn – formulář se nemá přenačítat uprostřed psaní.
  const { data } = useQuery(
    async (r) => {
      const [accounts, categories, src, profile] = await Promise.all([r.listAccounts(), r.listCategories(), z ? r.getTransaction(z) : null, r.getProfile()]);
      let initial: Partial<Transaction> | undefined;
      if (src) initial = { ...src, date: today }; // duplikace: vše stejné, jen dnešní datum
      else if (typ === "income" || typ === "transfer") initial = { type: typ };
      return { accounts, categories, initial, business: !!profile.settings?.business_mode };
    },
    [z, typ],
  );
  return (
    <>
      <PageHeader title={z ? "Duplikovat transakci" : "Nová transakce"} back="/" />
      {!data ? (
        <Skeleton />
      ) : data.accounts.length === 0 ? (
        <EmptyState icon="🏦" title="Nejdřív si založ účet" href="/ucty" cta="Přidat účet" />
      ) : (
        <TransactionForm key={z ?? "new"} accounts={data.accounts} categories={data.categories} today={today} initial={data.initial} business={data.business} />
      )}
    </>
  );
}
