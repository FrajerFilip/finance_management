"use client";

import Link from "next/link";
import { useState } from "react";
import type { CalendarDay } from "@/lib/domain/analytics";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { usePrivacy } from "./providers";
import { Money } from "./money";

const WEEK = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

/** Kalendář s intenzitou útrat (jednobarevná sekvenční škála, světlá = málo). */
export function SpendingCalendar({ days, leading, currency, today }: { days: CalendarDay[]; leading: number; currency: string; today: string }) {
  const { hidden } = usePrivacy();
  const [selected, setSelected] = useState<CalendarDay | null>(null);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {WEEK.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: leading }, (_, i) => (
          <span key={"e" + i} />
        ))}
        {days.map((d) => {
          const future = d.date > today;
          return (
            <button
              key={d.date}
              onClick={() => setSelected(d)}
              disabled={future}
              title={hidden ? formatDate(d.date) : `${formatDate(d.date)}: ${formatMoney(d.expense, currency)}`}
              aria-label={`${formatDate(d.date)}: výdaje ${hidden ? "skryto" : formatMoney(d.expense, currency)}`}
              className={`flex aspect-square items-center justify-center rounded-md text-xs font-medium outline-offset-1 ${selected?.date === d.date ? "ring-2 ring-fg" : ""} ${future ? "opacity-30" : ""}`}
              style={{ background: `var(--heat-${hidden ? 0 : d.level})`, color: !hidden && d.level >= 3 ? "var(--surface)" : "var(--fg)" }}
            >
              {d.day}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-muted" aria-hidden>
        méně
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="h-3 w-3 rounded-sm" style={{ background: `var(--heat-${l})` }} />
        ))}
        více
      </div>
      {selected && (
        <p className="mt-2 rounded-xl bg-surface-2 p-3 text-sm" role="status">
          {formatDate(selected.date)}: výdaje <Money cents={selected.expense} currency={currency} className="font-semibold" />{" "}
          {selected.expense > 0 && (
            <Link href={`/transakce?od=${selected.date}&do=${selected.date}&typ=expense`} className="font-semibold text-brand">
              Zobrazit
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
