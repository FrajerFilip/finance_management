"use client";

import { Handshake, ReceiptText, SearchX } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Pencil, X } from "lucide-react";
import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { Money } from "@/components/money";
import { repo, useQuery } from "@/lib/store";
import { balances, ME, settleUp, splitEqually, validShares } from "@/lib/domain/split";
import { parseAmount } from "@/lib/domain/money";
import { formatDate, todayISO } from "@/lib/domain/dates";
import type { SplitGroup } from "@/lib/types";
import { GroupForm } from "../group-form";

export default function SplitGroupPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <SplitGroupDetail />
    </Suspense>
  );
}

function SplitGroupDetail() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data, loading } = useQuery(
    async (r) => {
      const [profile, groups, entries] = await Promise.all([r.getProfile(), r.listSplitGroups(), r.listSplitEntries(id)]);
      return { profile, group: groups.find((g) => g.id === id) ?? null, entries };
    },
    [id],
  );
  if (!data) return <Skeleton />;
  const { profile, group, entries } = data;
  if (!group)
    return (
      <>
        <PageHeader title="Skupina" back="/deleni" />
        {!loading && <EmptyState icon={SearchX} title="Skupina nenalezena" href="/deleni" cta="Zpět" />}
      </>
    );
  const cur = group.currency;
  const names = new Map([[ME, "Ty"], ...group.members.map((m) => [m.id, m.name] as [string, string])]);
  const ids = [ME, ...group.members.map((m) => m.id)];
  const bal = balances(entries, ids);
  const transfers = settleUp(bal);
  const total = entries.filter((e) => e.kind === "expense").reduce((s, e) => s + e.amount, 0);

  return (
    <>
      <PageHeader
        title={group.name}
        back="/deleni"
        action={
          <button className="rounded-full p-2 text-muted hover:bg-surface-2" onClick={() => setEditing((e) => !e)} aria-label="Upravit skupinu">
            <Pencil size={18} />
          </button>
        }
      />
      {editing && (
        <section className="card mb-4 space-y-4 p-4">
          <GroupForm group={group} currency={profile.currency} onDone={() => setEditing(false)} />
          <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
            <button className="btn-ghost" onClick={() => repo().saveSplitGroup(group.id, { name: group.name, members: group.members, currency: group.currency, archived: !group.archived })}>
              {group.archived ? "Obnovit" : "Archivovat"}
            </button>
            {confirmDelete ? (
              <button
                className="btn bg-expense text-white"
                onClick={async () => {
                  await repo().deleteSplitGroup(group.id);
                  router.replace("/deleni");
                }}
              >
                Opravdu smazat
              </button>
            ) : (
              <button className="btn-ghost text-expense" onClick={() => setConfirmDelete(true)}>
                Smazat skupinu
              </button>
            )}
          </div>
        </section>
      )}

      <section className="card mb-4 p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-medium">Kdo komu dluží</h2>
          <span className="text-xs text-muted">
            útraty celkem <Money cents={total} currency={cur} />
          </span>
        </div>
        {transfers.length === 0 ? (
          <p className="text-sm text-muted">{entries.length ? "Všichni jsou vyrovnaní" : "Zatím žádné útraty"}</p>
        ) : (
          <ul className="space-y-2">
            {transfers.map((t) => (
              <li key={t.from + t.to} className="flex items-center gap-2 rounded-xl bg-surface-2 p-3 text-sm">
                <span className="font-medium">{names.get(t.from)}</span>
                <ArrowRight size={14} className="text-muted" aria-label="platí" />
                <span className="flex-1 font-medium">{names.get(t.to)}</span>
                <Money cents={t.amount} currency={cur} className="font-medium" />
                <button
                  className="ml-1 rounded-lg border border-line bg-surface px-2 py-1 text-xs font-medium"
                  onClick={() => repo().addSplitEntry({ group_id: group.id, kind: "settlement", title: "Vyrovnání", amount: t.amount, date: todayISO(), paid_by: t.from, shares: [{ member_id: t.to, amount: t.amount }] })}
                >
                  Vyrovnáno
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          {ids.map((m) => (
            <li key={m} className="flex justify-between gap-2">
              <span className="truncate text-muted">{names.get(m)}</span>
              <Money cents={bal.get(m) ?? 0} currency={cur} className={(bal.get(m) ?? 0) < 0 ? "text-expense" : (bal.get(m) ?? 0) > 0 ? "text-income" : ""} />
            </li>
          ))}
        </ul>
      </section>

      <section className="card mb-4 p-4">
        <h2 className="mb-3 font-medium">Nová společná útrata</h2>
        <ExpenseForm group={group} />
      </section>

      <section>
        <h2 className="mb-2 px-1 font-medium">Historie</h2>
        {entries.length === 0 ? (
          <p className="px-1 text-sm text-muted">Zatím nic</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">{e.kind === "settlement" ? <Handshake size={18} strokeWidth={1.5} aria-hidden /> : <ReceiptText size={18} strokeWidth={1.5} aria-hidden />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.kind === "settlement" ? `${names.get(e.paid_by)} → ${names.get(e.shares[0]?.member_id)}` : e.title || "Útrata"}</span>
                  <span className="block text-sm text-muted">
                    {formatDate(e.date)}
                    {e.kind === "expense" && ` · platil/a ${names.get(e.paid_by)} · pro ${e.shares.filter((s) => s.amount > 0).map((s) => names.get(s.member_id)).join(", ")}`}
                  </span>
                </span>
                <Money cents={e.amount} currency={cur} className="font-medium" />
                <button className="rounded-full p-2 text-muted hover:text-expense" onClick={() => repo().deleteSplitEntry(e.id)} aria-label="Smazat záznam">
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

function ExpenseForm({ group }: { group: SplitGroup }) {
  const all = useMemo(() => [{ id: ME, name: "Ty" }, ...group.members], [group.members]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [paidBy, setPaidBy] = useState(ME);
  const [mode, setMode] = useState<"equal" | "exact">("equal");
  const [selected, setSelected] = useState<string[]>(all.map((m) => m.id));
  const [exact, setExact] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const cents = parseAmount(amount);
  const shares =
    cents && cents > 0
      ? mode === "equal"
        ? splitEqually(cents, all.filter((m) => selected.includes(m.id)).map((m) => m.id))
        : all.map((m) => ({ member_id: m.id, amount: parseAmount(exact[m.id] ?? "") ?? 0 }))
      : [];
  const exactSum = mode === "exact" ? shares.reduce((s, x) => s + x.amount, 0) : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!cents || cents <= 0) return setError("Zadej kladnou částku.");
    if (mode === "equal" && selected.length === 0) return setError("Vyber, za koho se platilo.");
    if (!validShares(cents, shares)) return setError("Podíly musí dát dohromady celou částku.");
    try {
      await repo().addSplitEntry({ group_id: group.id, kind: "expense", title: title.trim(), amount: cents, date, paid_by: paidBy, shares });
      setTitle("");
      setAmount("");
      setExact({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uložení se nezdařilo.");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2">
          <span className="label">Za co</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="např. nákup na chatu" />
        </label>
        <label>
          <span className="label">Částka</span>
          <input className="input num" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Částka" />
        </label>
        <label>
          <span className="label">Datum</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="col-span-2">
          <span className="label">Platil/a</span>
          <select className="input" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {all.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
        {(["equal", "exact"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-lg py-2 text-sm font-medium ${mode === m ? "bg-surface shadow-sm" : "text-muted"}`} aria-pressed={mode === m}>
            {m === "equal" ? "Rovným dílem" : "Přesné částky"}
          </button>
        ))}
      </div>
      <ul className="space-y-2">
        {all.map((m) => (
          <li key={m.id} className="flex items-center gap-3 text-sm">
            {mode === "equal" ? (
              <label className="flex flex-1 items-center gap-2">
                <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={selected.includes(m.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, m.id] : selected.filter((x) => x !== m.id))} />
                {m.name}
              </label>
            ) : (
              <span className="flex-1">{m.name}</span>
            )}
            {mode === "equal" ? (
              <Money cents={shares.find((s) => s.member_id === m.id)?.amount ?? 0} currency={group.currency} className="text-muted" />
            ) : (
              <input className="input num w-32 py-1.5" inputMode="decimal" value={exact[m.id] ?? ""} onChange={(e) => setExact({ ...exact, [m.id]: e.target.value })} aria-label={`Podíl ${m.name}`} />
            )}
          </li>
        ))}
      </ul>
      {mode === "exact" && cents ? (
        <p className={`text-sm ${exactSum === cents ? "text-muted" : "text-expense"}`}>
          Rozděleno <Money cents={exactSum} currency={group.currency} /> z <Money cents={cents} currency={group.currency} />
        </p>
      ) : null}
      {error && <p className="text-sm text-expense">{error}</p>}
      <button className="btn-primary w-full">Přidat útratu</button>
    </form>
  );
}
