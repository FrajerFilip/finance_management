import Link from "next/link";
import { Download, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/header";
import { EmptyState } from "@/components/empty-state";
import { TxList, type DayGroup } from "@/components/tx-list";
import { Money } from "@/components/money";
import { getAccounts, getCategories, getProfile, getSession, normalizeTx } from "@/lib/data";
import { dayLabel, isValidISODate, monthRange, todayISO } from "@/lib/domain/dates";
import { parseAmount } from "@/lib/domain/money";
import { periodTotals } from "@/lib/domain/balances";
import { makeTxViewer } from "@/lib/lookup";
import { TX_TYPE_LABELS, type Transaction } from "@/lib/types";

export const metadata = { title: "Transakce" };

type SP = Record<string, string | undefined>;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = todayISO();
  const month = monthRange(today);
  const od = sp.od && isValidISODate(sp.od) ? sp.od : month.start;
  const doDate = sp.do && isValidISODate(sp.do) ? sp.do : month.end;
  const min = sp.min ? parseAmount(sp.min) : null;
  const max = sp.max ? parseAmount(sp.max) : null;
  const q = (sp.q ?? "").trim().slice(0, 100);

  const { supabase } = await getSession();
  const [profile, accounts, categories] = await Promise.all([getProfile(), getAccounts({ includeArchived: true }), getCategories()]);

  let query = supabase.from("transactions").select("*").gte("date", od).lte("date", doDate);
  if (sp.typ === "expense" || sp.typ === "income" || sp.typ === "transfer") query = query.eq("type", sp.typ);
  if (sp.ucet && accounts.some((a) => a.id === sp.ucet)) query = query.or(`account_id.eq.${sp.ucet},transfer_account_id.eq.${sp.ucet}`);
  if (sp.kategorie && categories.some((c) => c.id === sp.kategorie)) {
    const ids = [sp.kategorie, ...categories.filter((c) => c.parent_id === sp.kategorie).map((c) => c.id)];
    query = query.in("category_id", ids);
  }
  if (min !== null) query = query.gte("amount", Math.abs(min));
  if (max !== null) query = query.lte("amount", Math.abs(max));
  if (q) query = query.ilike("note", `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
  const { data, error } = await query.order("date", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  const txs = (data as Transaction[]).map(normalizeTx);

  const view = makeTxViewer(categories, accounts);
  const groups: DayGroup[] = [];
  for (const t of txs) {
    let g = groups[groups.length - 1];
    if (!g || g.date !== t.date) groups.push((g = { date: t.date, label: dayLabel(t.date, today), items: [] }));
    g.items.push(view(t));
  }
  const totals = periodTotals(txs, od, doDate);
  const filtersActive = ["typ", "ucet", "kategorie", "min", "max", "q", "od", "do"].some((k) => sp[k]);
  const mainCats = categories.filter((c) => !c.parent_id && !c.archived);

  return (
    <>
      <PageHeader
        title="Transakce"
        action={
          <Link href="/api/export" className="rounded-full p-2 text-muted hover:bg-surface-2" aria-label="Export CSV" title="Export CSV" prefetch={false}>
            <Download size={20} />
          </Link>
        }
      />

      <form className="mb-4 space-y-2" method="get">
        <input className="input" type="search" name="q" defaultValue={q} placeholder="Hledat v poznámkách…" aria-label="Hledat v poznámkách" />
        <details className="card" open={filtersActive && !q ? true : undefined}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold">
            <SlidersHorizontal size={16} /> Filtry {filtersActive && <span className="rounded-full bg-brand px-2 text-xs text-brand-fg">aktivní</span>}
          </summary>
          <div className="grid grid-cols-2 gap-3 border-t border-line p-4">
            <label>
              <span className="label">Od</span>
              <input className="input" type="date" name="od" defaultValue={od} />
            </label>
            <label>
              <span className="label">Do</span>
              <input className="input" type="date" name="do" defaultValue={doDate} />
            </label>
            <label>
              <span className="label">Typ</span>
              <select className="input" name="typ" defaultValue={sp.typ ?? ""}>
                <option value="">Vše</option>
                {Object.entries(TX_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Účet</span>
              <select className="input" name="ucet" defaultValue={sp.ucet ?? ""}>
                <option value="">Všechny</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="col-span-2">
              <span className="label">Kategorie</span>
              <select className="input" name="kategorie" defaultValue={sp.kategorie ?? ""}>
                <option value="">Všechny</option>
                {mainCats.map((c) => (
                  <optgroup key={c.id} label={`${c.icon} ${c.name}${c.type === "income" ? " (příjem)" : ""}`}>
                    <option value={c.id}>
                      {c.icon} {c.name}
                      {c.type === "income" ? " (příjem)" : ""} – vše
                    </option>
                    {categories
                      .filter((s) => s.parent_id === c.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.icon} {s.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Částka od</span>
              <input className="input num" name="min" inputMode="decimal" defaultValue={sp.min ?? ""} />
            </label>
            <label>
              <span className="label">Částka do</span>
              <input className="input num" name="max" inputMode="decimal" defaultValue={sp.max ?? ""} />
            </label>
            <div className="col-span-2 flex gap-2">
              <button className="btn-primary flex-1">Použít</button>
              <Link href="/transakce" className="btn-ghost">
                Zrušit
              </Link>
            </div>
          </div>
        </details>
      </form>

      {txs.length > 0 && (
        <div className="mb-4 flex justify-between px-1 text-sm">
          <span>
            Příjmy <Money cents={totals.income} currency={profile.currency} className="font-semibold text-income" />
          </span>
          <span>
            Výdaje <Money cents={totals.expense} currency={profile.currency} className="font-semibold text-expense" />
          </span>
        </div>
      )}

      {txs.length === 0 ? (
        filtersActive ? (
          <EmptyState icon="🔍" title="Nic jsme nenašli" text="Zkus upravit filtry nebo období." href="/transakce" cta="Zrušit filtry" />
        ) : (
          <EmptyState icon="🧾" title="Tento měsíc zatím žádné transakce" text="Přidej svůj první výdaj – zabere to pár vteřin." href="/transakce/nova" cta="Přidat výdaj" />
        )
      ) : (
        <TxList groups={groups} currency={profile.currency} initialDelete={sp.smazat} />
      )}
      {txs.length === 1000 && <p className="mt-4 text-center text-sm text-muted">Zobrazeno prvních 1000 transakcí – zúž filtr.</p>}
    </>
  );
}
