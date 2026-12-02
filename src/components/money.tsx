import { formatMoney } from "@/lib/domain/money";
import type { TransactionType } from "@/lib/types";

/** Částka v haléřích. Třída .money se rozmaže v režimu „skrýt částky“. */
export function Money({
  cents,
  currency = "CZK",
  type,
  className = "",
  colored = false,
}: {
  cents: number;
  currency?: string;
  type?: TransactionType;
  className?: string;
  colored?: boolean;
}) {
  const signed = type === "expense" ? -cents : cents;
  const text = type === "transfer" ? formatMoney(cents, currency) : formatMoney(signed, currency, { sign: type === "income" });
  const color = colored ? (type === "income" ? "text-income" : type === "expense" ? "text-expense" : signed < 0 ? "text-expense" : "") : "";
  return <span className={`money num whitespace-nowrap ${color} ${className}`}>{text}</span>;
}
