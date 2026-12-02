"use client";

import { SearchX } from "lucide-react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/header";
import { TransactionForm } from "@/components/tx-form";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { todayISO } from "@/lib/domain/dates";
import { makeConverter } from "@/lib/domain/currency";

export default function EditTransactionPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <EditTransaction />
    </Suspense>
  );
}

function EditTransaction() {
  const id = useSearchParams().get("id") ?? "";
  const { data, loading } = useQuery(
    async (r) => {
      const [tx, accounts, categories, profile, rates] = await Promise.all([r.getTransaction(id), r.listAccounts({ includeArchived: true }), r.listCategories(), r.getProfile(), r.listRates()]);
      return { tx, accounts, categories, business: !!profile.settings?.business_mode, conv: makeConverter(rates, profile.currency) };
    },
    [id],
  );
  return (
    <>
      <PageHeader title="Upravit transakci" back="/transakce" />
      {!data ? (
        <Skeleton />
      ) : !data.tx ? (
        !loading && <EmptyState icon={SearchX} title="Transakce nenalezena" text="Možná už byla smazána" href="/transakce" cta="Zpět na transakce" />
      ) : (
        <>
          {data.tx.recurring_id && <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm">Tato transakce vznikla z opakované platby. Změna se týká jen tohoto výskytu.</p>}
          <TransactionForm key={data.tx.id} accounts={data.accounts} categories={data.categories} today={todayISO()} initial={data.tx} editId={data.tx.id} back="list" business={data.business} convert={data.conv.convert} />
        </>
      )}
    </>
  );
}
