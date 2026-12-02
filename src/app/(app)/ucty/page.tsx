"use client";

import { PageHeader } from "@/components/header";
import { Money } from "@/components/money";
import { Skeleton } from "@/components/app-shell";
import { useQuery } from "@/lib/store";
import { ACCOUNT_TYPE_LABELS } from "@/lib/types";
import { AccountEditor } from "./account-editor";
import { MissingRates } from "@/components/missing-rates";
import { moneyContext, totalInBase } from "@/lib/money-view";

export default function AccountsPage() {
  const { data } = useQuery(async (r) => ({ profile: await r.getProfile(), accounts: await r.listAccounts({ includeArchived: true }), rates: await r.listRates() }), []);
  if (!data) return <Skeleton />;
  const { profile, accounts, rates } = data;
  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);
  const { total, missing } = totalInBase(active, moneyContext(profile.currency, accounts, rates).conv);
  return (
    <>
      <PageHeader title="Účty" back="/vice" />
      <MissingRates currencies={missing} />
      <section className="card mb-4 p-5">
        <p className="text-sm text-muted">Celkový zůstatek{accounts.some((a) => a.currency !== profile.currency) && ` (přepočteno na ${profile.currency})`}</p>
        <Money cents={total} currency={profile.currency} className={`text-3xl font-bold ${total < 0 ? "text-expense" : ""}`} />
      </section>
      <ul className="card mb-4 divide-y divide-line overflow-hidden">
        {active.map((a) => (
          <li key={a.id}>
            <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} balance={<Money cents={a.balance} currency={a.currency} colored={a.balance < 0} className="font-semibold" />} baseCurrency={profile.currency} />
          </li>
        ))}
      </ul>
      <AccountEditor baseCurrency={profile.currency} />
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-muted">Archivované účty ({archived.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">
            {archived.map((a) => (
              <li key={a.id}>
                <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} balance={<Money cents={a.balance} currency={a.currency} />} baseCurrency={profile.currency} />
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-6 text-sm text-muted">Peníze mezi svými účty přesuneš přes ➕ → Převod. Převody se nepočítají do příjmů ani výdajů.</p>
    </>
  );
}
