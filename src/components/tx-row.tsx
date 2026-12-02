import Link from "next/link";
import { Repeat } from "lucide-react";
import type { TxView } from "@/lib/lookup";
import { Money } from "./money";

export function TxRow({ view, currency }: { view: TxView; currency: string }) {
  const { tx } = view;
  return (
    <Link href={`/transakce/upravit?id=${tx.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg" style={{ background: view.color + "22" }} aria-hidden>
        {view.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{view.title}</span>
        <span className="flex items-center gap-1 truncate text-sm text-muted">
          {tx.recurring_id && <Repeat size={12} aria-label="Opakovaná" />}
          {tx.business && <span aria-label="Firemní">💼</span>}
          {view.subtitle}
          {(tx.tags?.length ?? 0) > 0 && <span className="truncate"> · {tx.tags!.map((t) => "#" + t).join(" ")}</span>}
        </span>
      </span>
      <Money cents={tx.amount} currency={view.currency ?? currency} type={tx.type} colored className="font-semibold" />
    </Link>
  );
}
