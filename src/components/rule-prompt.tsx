"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wand2 } from "lucide-react";
import { repo } from "@/lib/store";
import type { Category } from "@/lib/types";

/** Po ručním přeřazení transakce nabídne pravidlo pro automatickou kategorizaci. */
export function RulePrompt({ suggestion, category, redirect }: { suggestion: { match_text: string; category_id: string }; category?: Category; redirect: string }) {
  const router = useRouter();
  const [text, setText] = useState(suggestion.match_text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    if (text.trim().length < 2) return setError("Zadej aspoň 2 znaky.");
    setBusy(true);
    try {
      await repo().saveRule(null, { match_text: text.trim(), category_id: suggestion.category_id });
      await repo().applyRules();
      router.push(redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pravidlo se nepodařilo uložit.");
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-3 border-brand p-4" role="dialog" aria-label="Vytvořit pravidlo">
      <p className="flex items-center gap-2 font-semibold">
        <Wand2 size={18} className="text-brand" /> Uloženo. Zařazovat to příště automaticky?
      </p>
      <p className="text-sm text-muted">
        Transakce, jejichž popis obsahuje tento text, dostanou kategorii{" "}
        <strong className="text-fg">
          {category?.icon} {category?.name}
        </strong>
        . Platí i pro import z banky a pro dosud nezařazené transakce.
      </p>
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} aria-label="Text pravidla" maxLength={60} />
      {error && <p className="text-sm text-expense">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-primary flex-1" disabled={busy} onClick={create}>
          Vytvořit pravidlo
        </button>
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => router.push(redirect)}>
          Ne, díky
        </button>
      </div>
    </div>
  );
}
