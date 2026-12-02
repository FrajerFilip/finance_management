"use client";

import { ArrowDownLeft, ArrowUpRight, Handshake } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { useQuery } from "@/lib/store";
import { debtStatus } from "@/lib/domain/debts";
import { formatDate, todayISO } from "@/lib/domain/dates";
import type { DebtWithPaid } from "@/lib/types";
import { DebtForm } from "./debt-form";

export default function DebtsPage() {
  const today = todayISO();
  const [adding, setAdding] = useState(false);
  const { data } = useQuery(async (r) => ({ profile: await r.getProfile(), debts: await r.listDebts() }), []);
  if (!data) return <Skeleton />;
  const { profile, debts } = data;
  const withStatus = debts.map((d) => ({ d, s: debtStatus(d, [{ amount: d.paid }], today) }));
  const open = withStatus.filter((x) => !x.s.settled);
  const done = withStatus.filter((x) => x.s.settled);
  // Součty jen v hlavní měně (ostatní měny se ukazují u jednotlivých položek).
  const sum = (dir: string) => open.filter((x) => x.d.direction === dir && x.d.currency === profile.currency).reduce((a, x) => a + x.s.remaining, 0);

  const row = ({ d, s }: { d: DebtWithPaid; s: ReturnType<typeof debtStatus> }) => (
    <li key={d.id}>
      <Link href={`/dluhy/detail?id=${d.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
          {d.direction === "owed_to_me" ? <ArrowDownLeft size={18} strokeWidth={1.5} aria-label="Dluží mně" /> : <ArrowUpRight size={18} strokeWidth={1.5} aria-label="Dlužím" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{d.person}</span>
          <span className="block truncate text-sm text-muted">
            {d.title || (d.direction === "owed_to_me" ? "dluží mně" : "dlužím")}
            {s.settled ? " · vyrovnáno" : d.due_date ? ` · splatnost ${formatDate(d.due_date)}` : ""}
            {s.overdue && <strong className="text-over"> · po splatnosti</strong>}
          </span>
        </span>
        <span className="text-right">
          <Money cents={s.settled ? d.amount : s.remaining} currency={d.currency} className={`block font-medium ${s.settled ? "text-muted" : d.direction === "owed_to_me" ? "text-income" : "text-expense"}`} />
          {!s.settled && s.paid > 0 && <span className="text-xs text-muted">splaceno {s.pct} %</span>}
        </span>
      </Link>
    </li>
  );

  return (
    <>
      <PageHeader title="Dluhy a půjčky" back="/vice" />
      <section className="mb-4 grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="text-xs text-muted">Dluží mně</p>
          <Money cents={sum("owed_to_me")} currency={profile.currency} className="text-xl font-medium text-income" />
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Dlužím já</p>
          <Money cents={sum("i_owe")} currency={profile.currency} className="text-xl font-medium text-expense" />
        </div>
      </section>
      {open.length === 0 && !adding && done.length === 0 ? (
        <EmptyState icon={Handshake} title="Nikdo nikomu nic nedluží" text="Zapiš si, komu jsi půjčil/a nebo komu dlužíš – a hlídej splátky" />
      ) : (
        open.length > 0 && <ul className="card mb-4 divide-y divide-line overflow-hidden">{open.map(row)}</ul>
      )}
      {adding ? (
        <section className="card mt-4 p-4">
          <h2 className="mb-3 font-medium">Nový záznam</h2>
          <DebtForm currency={profile.currency} />
        </section>
      ) : (
        <button className="btn-primary mt-4 w-full" onClick={() => setAdding(true)}>
          <Plus size={18} /> Přidat dluh nebo půjčku
        </button>
      )}
      {done.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-muted">Vyrovnané ({done.length})</summary>
          <ul className="card mt-2 divide-y divide-line overflow-hidden opacity-70">{done.map(row)}</ul>
        </details>
      )}
      <p className="mt-6 text-xs text-muted">Evidence dluhů je oddělená od účtů. Pokud peníze skutečně odešly nebo přišly na účet, zapiš i transakci.</p>
    </>
  );
}
