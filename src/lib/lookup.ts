import type { Account, Category, Transaction } from "./types";

export interface TxView {
  tx: Transaction;
  icon: string;
  color: string;
  title: string;
  subtitle: string;
}

/** Připraví popisky pro zobrazení transakce (ikona, kategorie, účet). */
export function makeTxViewer(categories: Category[], accounts: Pick<Account, "id" | "name">[]) {
  const cat = new Map(categories.map((c) => [c.id, c]));
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  return (tx: Transaction): TxView => {
    if (tx.type === "transfer") {
      return {
        tx,
        icon: "🔁",
        color: "#64748b",
        title: tx.note || "Převod",
        subtitle: `${acc.get(tx.account_id) ?? "?"} → ${acc.get(tx.transfer_account_id ?? "") ?? "?"}`,
      };
    }
    const c = tx.category_id ? cat.get(tx.category_id) : undefined;
    const parent = c?.parent_id ? cat.get(c.parent_id) : undefined;
    const catName = c ? (parent ? `${parent.name} › ${c.name}` : c.name) : "Bez kategorie";
    return {
      tx,
      icon: c?.icon ?? (tx.type === "income" ? "💰" : "❔"),
      color: c?.color ?? "#64748b",
      title: tx.note || catName,
      subtitle: [tx.note ? catName : null, acc.get(tx.account_id)].filter(Boolean).join(" · "),
    };
  };
}
