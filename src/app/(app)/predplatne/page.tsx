"use client";

import { Tv } from "lucide-react";
import { IconBox } from "@/lib/icons";
import Link from "next/link";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { useQuery } from "@/lib/store";
import { formatDate } from "@/lib/domain/dates";
import { FREQUENCY_LABELS, monthlyEquivalent } from "@/lib/domain/recurring";
import { moneyContext } from "@/lib/money-view";
import { MissingRates } from "@/components/missing-rates";

export default function SubscriptionsPage() {
  const { data } = useQuery(async (r) => {
    const [profile, categories, recurring, accounts, rates] = await Promise.all([r.getProfile(), r.listCategories(), r.listRecurring(), r.listAccounts({ includeArchived: true }), r.listRates()]);
    return { profile, categories, recurring, mc: moneyContext(profile.currency, accounts, rates) };
  }, []);
  if (!data) return <Skeleton />;
  const { profile, categories, recurring, mc } = data;
  const cur = profile.currency;
  const cat = new Map(categories.map((c) => [c.id, c]));
  const items = recurring
    .filter((r) => r.type === "expense")
    .map((r) => {
      const own = mc.accCur.get(r.account_id) ?? cur;
      return { r, own, monthly: monthlyEquivalent(mc.conv.toBase(r.amount, own) ?? 0, r), missing: !mc.conv.has(own), c: r.category_id ? cat.get(r.category_id) : undefined };
    })
    .sort((a, b) => Number(b.r.active) - Number(a.r.active) || b.monthly - a.monthly);
  const active = items.filter((i) => i.r.active);
  const monthly = active.reduce((s, i) => s + i.monthly, 0);

  return (
    <>
      <PageHeader title="Předplatné a pravidelné platby" back="/vice" />
      <MissingRates currencies={[...new Set(items.filter((i) => i.missing).map((i) => i.own))]} />
      {items.length === 0 ? (
        <EmptyState icon={Tv} title="Žádné pravidelné výdaje" text="Přidej výdaj s volbou „Opakovat“ – třeba nájem, Netflix nebo telefon" href="/transakce/nova" cta="Přidat platbu" />
      ) : (
        <>
          <section className="card mb-4 grid grid-cols-2 gap-3 p-4">
            <div>
              <p className="text-sm text-muted">Měsíčně</p>
              <Money cents={monthly} currency={cur} className="text-2xl font-medium" />
            </div>
            <div>
              <p className="text-sm text-muted">Ročně</p>
              <Money cents={monthly * 12} currency={cur} className="text-2xl font-medium" />
            </div>
            <p className="col-span-2 text-xs text-muted">
              {active.length} aktivních plateb. Týdenní a denní platby jsou přepočtené na průměrný měsíc, roční na 1/12.
            </p>
          </section>
          <ul className="card divide-y divide-line overflow-hidden">
            {items.map(({ r, monthly: m, c, own }) => (
              <li key={r.id} className={`flex items-center gap-3 px-4 py-3 ${r.active ? "" : "opacity-50"}`}>
                <IconBox icon={c?.icon ?? "?"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.note || c?.name || "Platba"}</span>
                  <span className="block truncate text-sm text-muted">
                    <Money cents={r.amount} currency={own} /> {FREQUENCY_LABELS[r.frequency].toLowerCase()}
                    {r.active ? ` · další ${formatDate(r.next_date)}` : " · pozastaveno"}
                  </span>
                </span>
                <span className="text-right">
                  <Money cents={m} currency={cur} className="block font-medium" />
                  <span className="text-xs text-muted">/ měsíc</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/opakovane" className="btn-ghost mt-4 w-full">
            Spravovat opakované platby
          </Link>
        </>
      )}
    </>
  );
}
