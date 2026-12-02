"use client";

import { SearchX } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { FieldError, FormError } from "@/components/fields";
import { Money } from "@/components/money";
import { addDebtPayment, useFormAction } from "@/lib/actions";
import { repo, useQuery } from "@/lib/store";
import { debtStatus } from "@/lib/domain/debts";
import { formatDate, todayISO } from "@/lib/domain/dates";
import { DEBT_DIRECTION_LABELS } from "@/lib/types";
import { DebtForm } from "../debt-form";

export default function DebtDetailPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <DebtDetail />
    </Suspense>
  );
}

function DebtDetail() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const today = todayISO();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data, loading } = useQuery(
    async (r) => {
      const [profile, debts, payments] = await Promise.all([r.getProfile(), r.listDebts(), r.listDebtPayments(id)]);
      return { profile, debt: debts.find((d) => d.id === id) ?? null, payments };
    },
    [id],
  );
  if (!data) return <Skeleton />;
  const { profile, debt, payments } = data;
  if (!debt)
    return (
      <>
        <PageHeader title="Dluh" back="/dluhy" />
        {!loading && <EmptyState icon={SearchX} title="Záznam nenalezen" href="/dluhy" cta="Zpět" />}
      </>
    );
  const s = debtStatus(debt, payments, today);
  const cur = debt.currency;

  return (
    <>
      <PageHeader
        title={debt.person}
        back="/dluhy"
        action={
          <button className="rounded-full p-2 text-muted hover:bg-surface-2" onClick={() => setEditing((e) => !e)} aria-label="Upravit">
            <Pencil size={18} />
          </button>
        }
      />
      {editing ? (
        <section className="card mb-4 space-y-4 p-4">
          <DebtForm debt={debt} currency={profile.currency} onDone={() => setEditing(false)} />
          <div className="border-t border-line pt-4">
            {confirmDelete ? (
              <button
                className="btn w-full bg-expense text-white"
                onClick={async () => {
                  await repo().deleteDebt(debt.id);
                  router.replace("/dluhy");
                }}
              >
                Opravdu smazat i se splátkami
              </button>
            ) : (
              <button className="btn-ghost w-full text-expense" onClick={() => setConfirmDelete(true)}>
                Smazat záznam
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="card mb-4 space-y-2 p-4">
          <p className="text-sm text-muted">
            {DEBT_DIRECTION_LABELS[debt.direction]}
            {debt.title && ` · ${debt.title}`} · od {formatDate(debt.date)}
          </p>
          <p>
            {s.settled ? "Vyrovnáno" : "Zbývá"}{" "}
            <Money cents={s.settled ? debt.amount : s.remaining} currency={cur} className={`text-2xl font-medium ${debt.direction === "owed_to_me" ? "text-income" : "text-expense"}`} />
          </p>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Splaceno">
            <div className="h-full rounded-full bg-brand" style={{ width: `${s.pct}%` }} />
          </div>
          <p className="text-sm text-muted">
            Splaceno <Money cents={s.paid} currency={cur} /> z <Money cents={debt.amount} currency={cur} /> ({s.pct} %)
            {debt.due_date && ` · splatnost ${formatDate(debt.due_date)}`}
            {s.overdue && <strong className="text-over"> · po splatnosti</strong>}
          </p>
          <button className="btn-ghost w-full" onClick={() => repo().setDebtClosed(debt.id, !debt.closed)}>
            {debt.closed ? "Znovu otevřít" : "Označit jako vyrovnané"}
          </button>
        </section>
      )}

      {!s.settled && (
        <section className="card mb-4 p-4">
          <h2 className="mb-3 font-medium">{debt.direction === "owed_to_me" ? "Přijatá splátka" : "Moje splátka"}</h2>
          <PaymentForm debtId={debt.id} today={today} remaining={s.remaining} />
        </section>
      )}

      <section>
        <h2 className="mb-2 px-1 font-medium">Splátky</h2>
        {payments.length === 0 ? (
          <p className="px-1 text-sm text-muted">Zatím žádné splátky</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{formatDate(p.date)}</span>
                  {p.note && <span className="block truncate text-sm text-muted">{p.note}</span>}
                </span>
                <Money cents={p.amount} currency={cur} className="font-medium" />
                <button className="rounded-full p-2 text-muted hover:text-expense" onClick={() => repo().deleteDebtPayment(p.id)} aria-label="Smazat splátku">
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function PaymentForm({ debtId, today, remaining }: { debtId: string; today: string; remaining: number }) {
  const [state, action, pending] = useFormAction(addDebtPayment);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="debt_id" value={debtId} />
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">Částka</span>
          <input className="input num" name="amount" inputMode="decimal" placeholder={String(remaining / 100).replace(".", ",")} required />
          <FieldError state={state} name="amount" />
        </label>
        <label>
          <span className="label">Datum</span>
          <input className="input" type="date" name="date" defaultValue={today} required />
        </label>
      </div>
      <input className="input" name="note" placeholder="Poznámka (volitelně)" maxLength={200} aria-label="Poznámka" />
      <FormError state={state} />
      <button className="btn-primary w-full" disabled={pending}>
        Zapsat splátku
      </button>
    </form>
  );
}
