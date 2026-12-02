"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/domain/money";
import { shortMonthLabel, type MonthTotals } from "@/lib/domain/analytics";
import { monthTitle } from "./month-switcher";
import { usePrivacy } from "./providers";
import { Money } from "./money";

const compact = new Intl.NumberFormat("cs-CZ", { notation: "compact", maximumFractionDigits: 1 });

/** Příjmy vs. výdaje po měsících. Dvě série → legenda; tabulkový pohled pro čtečky a tisk. */
export function TrendChart({ data, currency }: { data: MonthTotals[]; currency: string }) {
  const { hidden } = usePrivacy();
  const [table, setTable] = useState(false);
  const rows = data.map((d) => ({ ...d, label: shortMonthLabel(d.month).split(" ")[0] }));
  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-sm">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--series-income)" }} /> Příjmy
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--series-expense)" }} /> Výdaje
        </span>
        <button className="ml-auto text-xs font-semibold text-brand" onClick={() => setTable((t) => !t)}>
          {table ? "Graf" : "Tabulka"}
        </button>
      </div>
      {table ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-medium">Měsíc</th>
              <th className="py-1 text-right font-medium">Příjmy</th>
              <th className="py-1 text-right font-medium">Výdaje</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.month} className="border-t border-line">
                <td className="py-1.5">{monthTitle(d.month)}</td>
                <td className="py-1.5 text-right">
                  <Money cents={d.income} currency={currency} />
                </td>
                <td className="py-1.5 text-right">
                  <Money cents={d.expense} currency={currency} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className={`h-56 ${hidden ? "money" : ""}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--line)" }} tick={{ fill: "var(--muted)", fontSize: 10 }} interval={0} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(v: number) => compact.format(v / 100)} width={52} />
              <Tooltip
                cursor={{ fill: "var(--surface-2)" }}
                formatter={(v, name) => [formatMoney(Number(v), currency), name === "income" ? "Příjmy" : "Výdaje"]}
                labelFormatter={(_, p) => (p?.[0] ? monthTitle((p[0].payload as MonthTotals).month) : "")}
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)", fontSize: 13 }}
              />
              <Bar dataKey="income" fill="var(--series-income)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="expense" fill="var(--series-expense)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
