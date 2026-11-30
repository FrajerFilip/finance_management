import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { toCSV } from "@/lib/domain/csv";
import { centsToInput } from "@/lib/domain/money";
import { todayISO } from "@/lib/domain/dates";
import { ACCOUNT_TYPE_LABELS, TX_TYPE_LABELS, type Account, type Category, type Transaction } from "@/lib/types";

/** Export všech transakcí a účtů do jednoho CSV (oddělovač ;, UTF-8 s BOM – otevře se v Excelu). */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [{ data: profile }, { data: accounts }, { data: categories }] = await Promise.all([
    supabase.from("profiles").select("currency").eq("id", user.id).single(),
    supabase.from("accounts").select("*"),
    supabase.from("categories").select("*"),
  ]);
  const txs: Transaction[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("transactions").select("*").order("date").order("created_at").range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    txs.push(...(data as Transaction[]));
    if (data.length < 1000) break;
  }
  const acc = new Map((accounts as Account[]).map((a) => [a.id, a]));
  const cat = new Map((categories as Category[]).map((c) => [c.id, c]));
  const currency = profile?.currency ?? "CZK";

  const rows: (string | number)[][] = [["Datum", "Typ", "Částka", "Měna", "Účet", "Cílový účet", "Kategorie", "Podkategorie", "Poznámka", "Opakovaná"]];
  for (const t of txs) {
    const c = t.category_id ? cat.get(t.category_id) : undefined;
    const parent = c?.parent_id ? cat.get(c.parent_id) : undefined;
    const signed = t.type === "expense" ? -Number(t.amount) : Number(t.amount);
    rows.push([
      t.date,
      TX_TYPE_LABELS[t.type],
      centsToInput(signed),
      currency,
      acc.get(t.account_id)?.name ?? "",
      t.transfer_account_id ? (acc.get(t.transfer_account_id)?.name ?? "") : "",
      parent ? parent.name : (c?.name ?? ""),
      parent ? (c?.name ?? "") : "",
      t.note,
      t.recurring_id ? "ano" : "",
    ]);
  }
  rows.push([], ["Účet", "Typ", "Počáteční zůstatek", "Měna", "Archivovaný"]);
  for (const a of accounts as Account[]) {
    rows.push([a.name, ACCOUNT_TYPE_LABELS[a.type], centsToInput(Number(a.initial_balance)), a.currency, a.archived ? "ano" : ""]);
  }

  return new NextResponse(toCSV(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="finance-export-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
