"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { shiftMonth } from "@/lib/domain/analytics";
import { monthName } from "@/lib/domain/dates";

/** Vybraný měsíc z URL (?mesic=YYYY-MM), výchozí aktuální. */
export function useMonthParam(today: string, key = "mesic"): string {
  const v = useSearchParams().get(key);
  return v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : today.slice(0, 7);
}

export function monthTitle(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const n = monthName(m);
  return `${n[0].toUpperCase()}${n.slice(1)} ${y}`;
}

export function MonthSwitcher({ month, today, path, keyName = "mesic" }: { month: string; today: string; path: string; keyName?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const go = (m: string) => {
    const p = new URLSearchParams(sp);
    if (m === today.slice(0, 7)) p.delete(keyName);
    else p.set(keyName, m);
    router.replace(`${path}${p.size ? "?" + p : ""}`, { scroll: false });
  };
  const isCurrent = month >= today.slice(0, 7);
  return (
    <div className="flex items-center justify-between gap-2">
      <button className="rounded-full p-2 hover:bg-surface-2" onClick={() => go(shiftMonth(month, -1))} aria-label="Předchozí měsíc">
        <ChevronLeft size={20} />
      </button>
      <span className="font-semibold">{monthTitle(month)}</span>
      <button className="rounded-full p-2 hover:bg-surface-2 disabled:opacity-30" onClick={() => go(shiftMonth(month, 1))} disabled={isCurrent} aria-label="Další měsíc">
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
