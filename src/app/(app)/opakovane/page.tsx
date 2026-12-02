"use client";

import { Repeat } from "lucide-react";
import { IconBox } from "@/lib/icons";
import { PageHeader } from "@/components/header";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { formatDate } from "@/lib/domain/dates";
import { FREQUENCY_LABELS } from "@/lib/domain/recurring";
import { RecurringActions } from "./recurring-actions";

export default function RecurringPage() {
  const { data } = useQuery(
    async (r) => {
      const [profile, accounts, categories, items] = await Promise.all([r.getProfile(), r.listAccounts({ includeArchived: true }), r.listCategories(), r.listRecurring()]);
      return { profile, accounts, categories, items };
    },
    [],
  );
  if (!data) return <Skeleton />;
  const { profile, accounts, categories, items } = data;
  const cat = new Map(categories.map((c) => [c.id, c]));
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <>
      <PageHeader title="Opakované platby" back="/vice" />
      {items.length === 0 ? (
        <EmptyState icon={Repeat} title="Žádné opakované platby" text="Nájem, výplatu nebo předplatné přidáš tlačítkem + a volbou Opakovat" href="/transakce/nova" cta="Přidat platbu" />
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {items.map((r) => {
            const c = r.category_id ? cat.get(r.category_id) : undefined;
            return (
              <li key={r.id} className={`flex items-center gap-3 px-4 py-3 ${r.active ? "" : "opacity-50"}`}>
                <IconBox icon={r.type === "transfer" ? "repeat" : (c?.icon ?? "?")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.note || c?.name || "Převod"}</span>
                  <span className="block truncate text-sm text-muted">
                    {FREQUENCY_LABELS[r.frequency]} · {acc.get(r.account_id)} · {r.active ? `další ${formatDate(r.next_date)}` : "pozastaveno"}
                  </span>
                </span>
                <Money cents={r.amount} currency={profile.currency} type={r.type} colored className="font-medium" />
                <RecurringActions id={r.id} active={r.active} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
