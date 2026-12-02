"use client";

import { useTransition } from "react";
import { Pause, Play, X } from "lucide-react";
import { repo } from "@/lib/store";
import { todayISO } from "@/lib/domain/dates";

export function RecurringActions({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <span className="flex">
      <button disabled={pending} onClick={() => start(() => repo().setRecurringActive(id, !active, todayISO()))} className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label={active ? "Pozastavit" : "Obnovit"} title={active ? "Pozastavit" : "Obnovit"}>
        {active ? <Pause size={16} /> : <Play size={16} />}
      </button>
      {!active && (
        <button disabled={pending} onClick={() => start(() => repo().deleteRecurring(id))} className="rounded-full p-2 text-muted hover:text-expense" aria-label="Smazat pravidlo" title="Smazat pravidlo (zapsané transakce zůstanou)">
          <X size={16} />
        </button>
      )}
    </span>
  );
}
