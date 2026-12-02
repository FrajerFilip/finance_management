"use client";

import { formatMoney } from "@/lib/domain/money";
import { usePrivacy } from "./providers";
import { Money } from "./money";

export interface Slice {
  id: string;
  name: string;
  icon: string;
  color: string;
  value: number;
}

/**
 * Podíl výdajů: jeden skládaný pruh (barvy kategorií jen tady, kde rozlišují části)
 * a pod ním seřazený seznam s tečkovaným vodítkem k částce.
 */
export function CategoryChart({ data, currency }: { data: Slice[]; currency: string }) {
  const { hidden } = usePrivacy();
  const total = data.reduce((s, d) => s + d.value, 0);
  const top = data.slice(0, 5);
  const rest = data.slice(5).reduce((s, d) => s + d.value, 0);
  const rows = rest ? [...top, { id: "rest", name: "Ostatní kategorie", icon: "package", color: "var(--chart-quiet)", value: rest }] : top;
  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Podíl kategorií na výdajích">
        {rows.map((d) => (
          <span key={d.id} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(d.value / total) * 100}%`, background: d.color, minWidth: 3 }} title={hidden ? d.name : `${d.name}: ${formatMoney(d.value, currency)}`} />
        ))}
      </div>
      <ul className="mt-4 space-y-2.5 text-sm">
        {rows.map((d) => (
          <li key={d.id} className="flex items-baseline gap-2">
            <span className="h-2 w-2 shrink-0 translate-y-[-1px] rounded-full" style={{ background: d.color }} aria-hidden />
            <span className="truncate">{d.name}</span>
            <span className="leader" aria-hidden />
            <span className="num w-10 shrink-0 text-right text-faint">{Math.round((d.value / total) * 100)} %</span>
            <Money cents={d.value} currency={currency} className="w-28 shrink-0 text-right" />
          </li>
        ))}
      </ul>
    </div>
  );
}
