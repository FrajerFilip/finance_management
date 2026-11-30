import { PageHeader } from "@/components/header";
import { Money } from "@/components/money";
import { getAccounts, getProfile } from "@/lib/data";
import { ACCOUNT_TYPE_LABELS } from "@/lib/types";
import { AccountEditor } from "./account-editor";

export const metadata = { title: "Účty" };

export default async function AccountsPage() {
  const [profile, accounts] = await Promise.all([getProfile(), getAccounts({ includeArchived: true })]);
  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);
  const total = active.reduce((s, a) => s + a.balance, 0);
  return (
    <>
      <PageHeader title="Účty" back="/vice" />
      <section className="card mb-4 p-5">
        <p className="text-sm text-muted">Celkový zůstatek</p>
        <Money cents={total} currency={profile.currency} className={`text-3xl font-bold ${total < 0 ? "text-expense" : ""}`} />
      </section>
      <ul className="card mb-4 divide-y divide-line overflow-hidden">
        {active.map((a) => (
          <li key={a.id}>
            <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} currency={profile.currency} balance={<Money cents={a.balance} currency={profile.currency} colored={a.balance < 0} className="font-semibold" />} />
          </li>
        ))}
      </ul>
      <AccountEditor currency={profile.currency} />
      {archived.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold text-muted">Archivované účty ({archived.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">
            {archived.map((a) => (
              <li key={a.id}>
                <AccountEditor account={a} label={ACCOUNT_TYPE_LABELS[a.type]} currency={profile.currency} balance={<Money cents={a.balance} currency={profile.currency} />} />
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-6 text-sm text-muted">Peníze mezi svými účty přesuneš přes ➕ → Převod. Převody se nepočítají do příjmů ani výdajů.</p>
    </>
  );
}
