import Link from "next/link";
import { Briefcase, Repeat } from "lucide-react";
import type { TxView } from "@/lib/lookup";
import { IconBox } from "@/lib/icons";
import { Money } from "./money";

export function TxRow({ view, currency }: { view: TxView; currency: string }) {
  const { tx } = view;
  return (
    <Link href={`/transakce/upravit?id=${tx.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-surface-2">
      <IconBox icon={view.icon} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{view.title}</span>
        <span className="flex items-center gap-1.5 truncate text-sm text-muted">
          {tx.recurring_id && <Repeat size={12} strokeWidth={1.5} aria-label="Opakovaná" className="shrink-0" />}
          {tx.business && <Briefcase size={12} strokeWidth={1.5} aria-label="Firemní" className="shrink-0" />}
          <span className="truncate">
            {view.subtitle}
            {(tx.tags?.length ?? 0) > 0 && <span className="text-faint"> · {tx.tags!.map((t) => "#" + t).join(" ")}</span>}
          </span>
        </span>
      </span>
      <Money cents={tx.amount} currency={view.currency ?? currency} type={tx.type} colored />
    </Link>
  );
}
