import { PageHeader } from "@/components/header";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { getAccounts, getCategories, getProfile, getSession } from "@/lib/data";
import { formatDate } from "@/lib/domain/dates";
import { FREQUENCY_LABELS } from "@/lib/domain/recurring";
import type { Recurring } from "@/lib/types";
import { RecurringActions } from "./recurring-actions";

export const metadata = { title: "Opakované platby" };

export default async function RecurringPage() {
  const { supabase } = await getSession();
  const [profile, accounts, categories, { data }] = await Promise.all([
    getProfile(),
    getAccounts({ includeArchived: true }),
    getCategories(),
    supabase.from("recurring").select("*").order("active", { ascending: false }).order("next_date"),
  ]);
  const items = ((data ?? []) as Recurring[]).map((r) => ({ ...r, amount: Number(r.amount) }));
  const cat = new Map(categories.map((c) => [c.id, c]));
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <>
      <PageHeader title="Opakované platby" back="/vice" />
      {items.length === 0 ? (
        <EmptyState icon="🔁" title="Žádné opakované platby" text="Nájem, výplatu nebo předplatné přidáš přes ➕ a volbu „Opakovat“." href="/transakce/nova" cta="Přidat platbu" />
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {items.map((r) => {
            const c = r.category_id ? cat.get(r.category_id) : undefined;
            return (
              <li key={r.id} className={`flex items-center gap-3 px-4 py-3 ${r.active ? "" : "opacity-50"}`}>
                <span className="text-xl" aria-hidden>
                  {r.type === "transfer" ? "🔁" : (c?.icon ?? "❔")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.note || c?.name || "Převod"}</span>
                  <span className="block truncate text-sm text-muted">
                    {FREQUENCY_LABELS[r.frequency]} · {acc.get(r.account_id)} · {r.active ? `další ${formatDate(r.next_date)}` : "pozastaveno"}
                  </span>
                </span>
                <Money cents={r.amount} currency={profile.currency} type={r.type} colored className="font-semibold" />
                <RecurringActions id={r.id} active={r.active} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
