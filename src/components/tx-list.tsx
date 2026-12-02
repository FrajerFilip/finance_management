"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { repo } from "@/lib/store";
import type { TxView } from "@/lib/lookup";
import { Money } from "./money";
import { TxRow } from "./tx-row";

export interface DayGroup {
  date: string;
  label: string;
  items: TxView[];
}

const UNDO_MS = 5000;

/** Seznam seskupený po dnech; mazání bez potvrzení, ale s možností „Zpět“. */
export function TxList({ groups, currency, initialDelete }: { groups: DayGroup[]; currency: string; initialDelete?: string }) {
  const [removed, removeOptimistic] = useOptimistic<string[], string>([], (s, id) => [...s, id]);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const commit = (id: string) => {
    startTransition(async () => {
      removeOptimistic(id);
      try {
        await repo().deleteTransaction(id);
      } catch {
        setHiddenIds((h) => h.filter((x) => x !== id));
        setError("Smazání se nezdařilo.");
      }
    });
  };

  const requestDelete = (v: TxView) => {
    if (pendingDelete && timer.current) {
      clearTimeout(timer.current);
      commit(pendingDelete.id);
    }
    setHiddenIds((h) => [...h, v.tx.id]);
    setPendingDelete({ id: v.tx.id, title: v.title });
    timer.current = setTimeout(() => {
      commit(v.tx.id);
      setPendingDelete(null);
    }, UNDO_MS);
  };

  const undo = () => {
    if (timer.current) clearTimeout(timer.current);
    if (pendingDelete) setHiddenIds((h) => h.filter((x) => x !== pendingDelete.id));
    setPendingDelete(null);
  };

  // Při odchodu ze stránky smazání dokončíme.
  const pendingRef = useRef(pendingDelete);
  pendingRef.current = pendingDelete;
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (pendingRef.current) repo().deleteTransaction(pendingRef.current.id).catch(() => {});
    },
    [],
  );

  // Smazání vyvolané z detailu transakce (?smazat=id) – zobrazí se i tady „Zpět“.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialDelete) return;
    started.current = true;
    const v = groups.flatMap((g) => g.items).find((x) => x.tx.id === initialDelete);
    const url = new URL(window.location.href);
    url.searchParams.delete("smazat");
    window.history.replaceState(null, "", url);
    // Transakce nemusí být v aktuálně zobrazeném období – smažeme ji i tak (s možností Zpět).
    requestDelete(v ?? ({ tx: { id: initialDelete }, title: "transakce" } as TxView));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gone = new Set([...removed, ...hiddenIds]);
  const visible = groups.map((g) => ({ ...g, items: g.items.filter((v) => !gone.has(v.tx.id)) })).filter((g) => g.items.length);

  return (
    <>
      {error && <p className="mb-3 rounded-xl bg-expense/10 p-3 text-sm text-expense">{error}</p>}
      <div className="space-y-4">
        {visible.map((g) => {
          const dayNet = g.items.reduce((s, v) => s + ((v.currency ?? currency) !== currency ? 0 : v.tx.type === "income" ? v.tx.amount : v.tx.type === "expense" ? -v.tx.amount : 0), 0);
          return (
            <section key={g.date}>
              <div className="mb-1.5 flex items-baseline justify-between px-1 text-sm">
                <h3 className="font-medium first-letter:uppercase">{g.label}</h3>
                {dayNet !== 0 && <Money cents={dayNet} currency={currency} className="text-muted" />}
              </div>
              <ul className="card divide-y divide-line overflow-hidden">
                {g.items.map((v) => (
                  <li key={v.tx.id} className="group relative">
                    <TxRow view={v} currency={currency} />
                    <button
                      onClick={() => requestDelete(v)}
                      className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded-full bg-surface p-2 text-muted shadow hover:text-expense group-hover:block group-focus-within:block"
                      aria-label={`Smazat ${v.title}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {pendingDelete && (
        <div className="fixed inset-x-0 bottom-24 z-40 mx-auto flex max-w-sm items-center gap-3 rounded-xl bg-fg px-4 py-3 text-bg shadow-xl" role="status">
          <span className="flex-1 truncate text-sm">Smazáno: {pendingDelete.title}</span>
          <button onClick={undo} className="font-medium text-brand">
            Zpět
          </button>
        </div>
      )}
    </>
  );
}
