import { CircleAlert, CircleCheck, OctagonAlert } from "lucide-react";
import type { BudgetLevel } from "@/lib/domain/budgets";

const COLOR: Record<BudgetLevel, string> = { ok: "bg-ok", warn: "bg-warn", over: "bg-over" };

/** Progress bar čerpání; barvu vždy doplňuje text s procenty (ne jen barva). */
export function ProgressBar({ pct, level, label }: { pct: number; level: BudgetLevel; label: string }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`h-full rounded-full ${COLOR[level]}`} style={{ width: `${Math.min(100, Math.max(pct, pct > 0 ? 2 : 0))}%` }} />
    </div>
  );
}

export function LevelIcon({ level, size = 16 }: { level: BudgetLevel; size?: number }) {
  if (level === "over") return <OctagonAlert size={size} className="shrink-0 text-over" aria-label="Překročeno" />;
  if (level === "warn") return <CircleAlert size={size} className="shrink-0 text-warn" aria-label="Blízko limitu" />;
  return <CircleCheck size={size} className="shrink-0 text-ok" aria-label="V pořádku" />;
}
