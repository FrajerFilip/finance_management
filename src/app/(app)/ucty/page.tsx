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
      <section
        className="relative mb-6 aspect-[1.586] w-full max-w-sm overflow-hidden rounded-[20px] p-6 text-white shadow-[0_8px_24px_rgb(0_0_0/0.12)]"
        style={{ background: "linear-gradient(135deg, #24644f 0%, #1a4a3b 100%)" }}
        aria-label="Celkový zůstatek"
      >
        <span className="absolute inset-0 rounded-[20px] ring-1 ring-white/10 ring-inset" aria-hidden />
        <span className="block h-7 w-10 rounded-md" style={{ background: "linear-gradient(135deg, #d9c38a 0%, #b89a58 100%)" }} aria-hidden />
        <p className="mt-6 text-sm text-white/70">Celkem na účtech{accounts.some((a) => a.currency !== profile.currency) && ` · přepočteno na ${profile.currency}`}</p>
        <Money cents={total} currency={profile.currency} className="mt-1 block text-[32px] leading-tight font-medium" />
        <p className="absolute bottom-6 left-6 text-sm text-white/70">
          <span className="num">{active.length}</span> {active.length === 1 ? "účet" : active.length < 5 ? "účty" : "účtů"}
        </p>
      </section>
      <ul className="card mb-4 divide-y divide-line overflow-hidden">
        {active.map((a) => (
          <li key={a.id}>
            <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} balance={<Money cents={a.balance} currency={a.currency} colored={a.balance < 0} className="font-medium" />} baseCurrency={profile.currency} />
          </li>
        ))}
      </ul>
      <AccountEditor baseCurrency={profile.currency} />
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-muted">Archivované účty ({archived.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">
            {archived.map((a) => (
              <li key={a.id}>
                <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} balance={<Money cents={a.balance} currency={a.currency} />} baseCurrency={profile.currency} />
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-6 text-sm text-muted">Peníze mezi účty přesuneš tlačítkem + jako převod. Převody se nepočítají do příjmů ani výdajů.</p>
    </>
  );
}
