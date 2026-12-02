"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { repo } from "@/lib/store";
import { CURRENCIES } from "@/components/fields";
import type { SplitGroup, SplitMember } from "@/lib/types";

const newId = () => "m_" + crypto.randomUUID().slice(0, 8);

export function GroupForm({ group, currency, onDone }: { group?: SplitGroup; currency: string; onDone?: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(group?.name ?? "");
  const [cur, setCur] = useState(group?.currency ?? currency);
  const [members, setMembers] = useState<SplitMember[]>(group?.members.length ? group.members : [{ id: newId(), name: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = members.map((m) => ({ ...m, name: m.name.trim() })).filter((m) => m.name);
    if (!name.trim()) return setError("Zadej název skupiny.");
    if (clean.length === 0) return setError("Přidej aspoň jednoho dalšího člena.");
    if (new Set(clean.map((m) => m.name.toLowerCase())).size !== clean.length) return setError("Jména členů se nesmí opakovat.");
    setBusy(true);
    try {
      const id = await repo().saveSplitGroup(group?.id ?? null, { name: name.trim(), members: clean, currency: cur, archived: group?.archived ?? false });
      if (group) onDone?.();
      else router.push(`/deleni/skupina?id=${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uložení se nezdařilo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-2">
          <span className="label">Název skupiny</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="např. Chata, Spolubydlení" autoFocus={!group} />
        </label>
        <label>
          <span className="label">Měna</span>
          <select className="input" value={cur} onChange={(e) => setCur(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <span className="label">Členové (kromě tebe)</span>
        <div className="space-y-2">
          {members.map((m, i) => (
            <div key={m.id} className="flex gap-2">
              <input
                className="input"
                value={m.name}
                onChange={(e) => setMembers(members.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)))}
                maxLength={40}
                placeholder={`Jméno ${i + 1}`}
                aria-label={`Člen ${i + 1}`}
              />
              <button type="button" className="rounded-full p-2 text-muted hover:text-expense" onClick={() => setMembers(members.filter((x) => x.id !== m.id))} aria-label={`Odebrat člena ${m.name || i + 1}`}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="mt-2 flex items-center gap-1 text-sm font-semibold text-brand" onClick={() => setMembers([...members, { id: newId(), name: "" }])}>
          <Plus size={16} /> Přidat člena
        </button>
      </div>
      {error && <p className="text-sm text-expense">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {group ? "Uložit skupinu" : "Vytvořit skupinu"}
      </button>
    </form>
  );
}
