"use client";

import { CatIcon } from "@/lib/icons";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { matchRule } from "@/lib/domain/rules";
import type { CategoryRule } from "@/lib/types";
import { Copy, Trash2 } from "lucide-react";
import { saveTransaction, useFormAction } from "@/lib/actions";
import { FieldError, FormError } from "./fields";
import { RulePrompt } from "./rule-prompt";
import { centsToInput, parseAmount } from "@/lib/domain/money";
import { FREQUENCY_LABELS } from "@/lib/domain/recurring";
import type { Account, Category, Transaction, TransactionType } from "@/lib/types";

interface Props {
  accounts: Pick<Account, "id" | "name" | "currency">[];
  categories: Category[];
  today: string;
  initial?: Partial<Transaction>;
  editId?: string;
  back?: "list" | "home";
  /** Režim podnikání – zobrazí přepínač Firemní a štítky. */
  business?: boolean;
  /** Pravidla kategorizace – po naskenování účtenky předvyberou kategorii. */
  rules?: CategoryRule[];
  /** Kurzy pro odhad připsané částky při převodu mezi měnami. */
  convert?: (amount: number, from: string, to: string) => number | null;
}

const TYPES: { v: TransactionType; l: string }[] = [
  { v: "expense", l: "Výdaj" },
  { v: "income", l: "Příjem" },
  { v: "transfer", l: "Převod" },
];

export function TransactionForm({ accounts, categories, today, initial, editId, back = "home", business = false, rules = [], convert }: Props) {
  const [state, action, pending] = useFormAction(saveTransaction);
  const [type, setType] = useState<TransactionType>(initial?.type ?? "expense");
  const [categoryId, setCategoryId] = useState<string | null>(initial?.category_id ?? null);
  const [accountId, setAccountId] = useState(initial?.account_id ?? accounts[0]?.id ?? "");
  const [isBusiness, setIsBusiness] = useState(!!initial?.business);
  const [targetId, setTargetId] = useState(initial?.transfer_account_id ?? accounts.find((a) => a.id !== (initial?.account_id ?? accounts[0]?.id))?.id ?? "");
  const fromCur = accounts.find((a) => a.id === accountId)?.currency ?? "CZK";
  const toCur = accounts.find((a) => a.id === targetId)?.currency ?? fromCur;
  const crossCurrency = type === "transfer" && fromCur !== toCur;
  const [received, setReceived] = useState(initial?.transfer_amount ? centsToInput(initial.transfer_amount) : "");
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);

  const onScanned = (r: { amount: number | null; date: string | null; merchant: string | null }) => {
    switchType("expense");
    if (r.amount && amountRef.current) amountRef.current.value = centsToInput(r.amount);
    if (r.date && dateRef.current && r.date <= today) dateRef.current.value = r.date;
    if (r.merchant && noteRef.current) {
      noteRef.current.value = r.merchant;
      const typeOf = new Map(categories.map((c) => [c.id, c.type]));
      const rule = matchRule(r.merchant, rules.filter((x) => typeOf.get(x.category_id) === "expense"));
      if (rule) setCategoryId(rule.category_id);
    }
  };

  const active = categories.filter((c) => !c.archived || c.id === categoryId);
  const mains = active.filter((c) => !c.parent_id && c.type === type);
  const selected = active.find((c) => c.id === categoryId);
  const openParent = selected ? (selected.parent_id ?? selected.id) : null;
  const subs = useMemo(() => active.filter((c) => c.parent_id && c.parent_id === openParent), [active, openParent]);

  const switchType = (t: TransactionType) => {
    setType(t);
    if (selected && selected.type !== t) setCategoryId(null);
  };

  if (state?.suggestRule && state.redirect) {
    return <RulePrompt suggestion={state.suggestRule} category={categories.find((c) => c.id === state.suggestRule!.category_id)} redirect={state.redirect} />;
  }

  return (
    <form action={action} className="space-y-5">
      {editId && <input type="hidden" name="id" value={editId} />}
      {editId && <input type="hidden" name="orig_category" value={initial?.category_id ?? ""} />}
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="category_id" value={type === "transfer" ? "" : (categoryId ?? "")} />

      {!editId && <ReceiptScanner onResult={onScanned} />}

      <div className="grid grid-cols-3 rounded-xl bg-surface-2 p-1" role="tablist" aria-label="Typ transakce">
        {TYPES.map((t) => (
          <button
            key={t.v}
            type="button"
            role="tab"
            aria-selected={type === t.v}
            onClick={() => switchType(t.v)}
            className={`rounded-lg py-2 text-sm font-medium transition ${type === t.v ? "bg-surface shadow-sm " + (t.v === "expense" ? "text-expense" : t.v === "income" ? "text-income" : "text-fg") : "text-muted"}`}
          >
            {t.l}
          </button>
        ))}
      </div>

      <div>
        <label className="sr-only" htmlFor="amount">
          Částka
        </label>
        <input
          ref={amountRef}
          id="amount"
          name="amount"
          inputMode="decimal"
          autoFocus={!editId}
          autoComplete="off"
          placeholder="0"
          defaultValue={initial?.amount ? centsToInput(initial.amount) : ""}
          className="num w-full bg-transparent text-center text-5xl font-medium outline-none placeholder:text-muted/40"
          required
        />
        <p className="text-center text-sm text-muted">{fromCur}</p>
        <FieldError state={state} name="amount" />
      </div>

      {type !== "transfer" && (
        <div>
          <p className="label">Kategorie</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {mains.map((c) => {
              const isSel = openParent === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryId(c.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-xs ${isSel ? "border-brand bg-brand/10 font-medium" : "border-line bg-surface"}`}
                  aria-pressed={isSel}
                >
                  <CatIcon icon={c.icon} size={20} className={isSel ? "text-brand" : "text-muted"} />
                  <span className="w-full truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
          {subs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {subs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCategoryId(categoryId === s.id ? s.parent_id : s.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${categoryId === s.id ? "border-brand bg-brand text-brand-fg" : "border-line bg-surface"}`}
                  aria-pressed={categoryId === s.id}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className={type === "transfer" ? "" : "col-span-2 sm:col-span-1"}>
          <span className="label">{type === "transfer" ? "Z účtu" : "Účet"}</span>
          <select
            className="input"
            name="account_id"
            value={accountId}
            onChange={(e) => {
              const v = e.target.value;
              setAccountId(v);
              if (v === targetId) setTargetId(accounts.find((a) => a.id !== v)?.id ?? "");
            }}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {type === "transfer" && (
          <label>
            <span className="label">Na účet</span>
            <select className="input" name="transfer_account_id" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
            <FieldError state={state} name="transfer_account_id" />
          </label>
        )}
        {crossCurrency && (
          <label className="col-span-2">
            <span className="label">Připíše se na cílový účet ({toCur})</span>
            <span className="flex gap-2">
              <input className="input num" name="transfer_amount" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} required />
              {convert && (
                <button
                  type="button"
                  className="btn-ghost shrink-0 text-sm"
                  onClick={() => {
                    const a = parseAmount(amountRef.current?.value ?? "");
                    const v = a ? convert(a, fromCur, toCur) : null;
                    if (v) setReceived(centsToInput(v));
                  }}
                >
                  Podle kurzu
                </button>
              )}
            </span>
            <FieldError state={state} name="transfer_amount" />
          </label>
        )}
        <label className={type === "transfer" ? "col-span-2" : "col-span-2 sm:col-span-1"}>
          <span className="label">Datum</span>
          <input ref={dateRef} className="input" type="date" name="date" defaultValue={initial?.date ?? today} required />
          <FieldError state={state} name="date" />
        </label>
      </div>

      {(business || initial?.business || (initial?.tags?.length ?? 0) > 0) && (
        <div className="space-y-3 rounded-xl border border-line p-3">
          <input type="hidden" name="business" value={isBusiness ? "1" : ""} />
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block font-medium">Firemní transakce</span>
              <span className="block text-xs text-muted">Započítá se do přehledu podnikání (OSVČ)</span>
            </span>
            <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={isBusiness} onChange={(e) => setIsBusiness(e.target.checked)} />
          </label>
          <TagsInput initial={initial?.tags ?? []} />
        </div>
      )}

      <label className="block">
        <span className="label">Poznámka</span>
        <input ref={noteRef} className="input" name="note" defaultValue={initial?.note ?? ""} maxLength={500} placeholder="např. Albert, oběd s kolegy…" />
      </label>

      {!editId && (
        <label className="block">
          <span className="label">Opakovat</span>
          <select className="input" name="repeat" defaultValue="none">
            <option value="none">Neopakovat</option>
            {Object.entries(FREQUENCY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      )}

      {type === "transfer" && accounts.length < 2 && (
        <p className="rounded-xl bg-surface-2 p-3 text-sm">
          Pro převod potřebuješ aspoň dva účty.{" "}
          <Link href="/ucty" className="font-medium text-brand">
            Přidat účet
          </Link>
        </p>
      )}

      <FormError state={state} />
      <button className="btn-primary w-full py-3 text-lg" disabled={pending}>
        {pending ? "Ukládám…" : "Uložit"}
      </button>

      {editId && (
        <div className="flex gap-2">
          <Link href={`/transakce/nova?z=${editId}`} className="btn-ghost flex-1">
            <Copy size={16} /> Duplikovat
          </Link>
          <Link href={`/transakce?smazat=${editId}`} className="btn-ghost flex-1 text-expense">
            <Trash2 size={16} /> Smazat
          </Link>
        </div>
      )}
    </form>
  );
}

const TAG_SUGGESTIONS = ["faktura", "daňově uznatelné", "neuznatelné", "auto", "kancelář", "zálohy"];

function TagsInput({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial.join(", "));
  const current = value.split(",").map((t) => t.trim().toLowerCase());
  return (
    <label className="block">
      <span className="label">Štítky (oddělené čárkou)</span>
      <input className="input" name="tags" value={value} onChange={(e) => setValue(e.target.value)} placeholder="např. faktura, auto" />
      <span className="mt-2 flex flex-wrap gap-1.5">
        {TAG_SUGGESTIONS.filter((t) => !current.includes(t)).map((t) => (
          <button key={t} type="button" className="rounded-full border border-line px-2.5 py-1 text-xs" onClick={() => setValue(value.trim() ? `${value.replace(/,\s*$/, "")}, ${t}` : t)}>
            + {t}
          </button>
        ))}
      </span>
    </label>
  );
}

function ReceiptScanner({ onResult }: { onResult: (r: { amount: number | null; date: string | null; merchant: string | null }) => void }) {
  const [state, setState] = useState<{ pct: number; stage: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (file?: File) => {
    if (!file) return;
    setMsg(null);
    setState({ pct: 0, stage: "Připravuji fotku…" });
    try {
      const { scanReceipt } = await import("@/lib/ocr");
      const r = await scanReceipt(file, (pct, stage) => setState({ pct, stage }));
      onResult(r);
      const found = [r.amount && "částku", r.date && "datum", r.merchant && "obchod"].filter(Boolean);
      setMsg(found.length ? `Rozpoznáno: ${found.join(", ")}. Zkontroluj údaje před uložením.` : "Na fotce se nepodařilo nic rozpoznat. Zkus ostřejší fotku za lepšího světla.");
    } catch {
      setMsg("Rozpoznání se nezdařilo. Údaje zadej ručně.");
    } finally {
      setState(null);
    }
  };
  return (
    <div>
      <label className={`btn-ghost w-full cursor-pointer ${state ? "pointer-events-none opacity-60" : ""}`}>
        <Camera size={18} /> {state ? `${state.stage} ${state.pct ? state.pct + " %" : ""}` : "Naskenovat účtenku"}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Fotka účtenky"
          onChange={(e) => {
            run(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {msg && (
        <p className="mt-2 text-sm text-muted" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
