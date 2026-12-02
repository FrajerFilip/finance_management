"use client";

import { repo } from "@/lib/store";
import type { Category, Profile } from "@/lib/types";
import { wastefulIds } from "@/lib/gamification-view";

export function BusinessToggle({ profile }: { profile: Profile }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        <span className="block font-medium">Režim podnikání (OSVČ)</span>
        <span className="block text-sm text-muted">Firemní transakce, štítky a roční přehled pro daňové přiznání (Více → Podnikání).</span>
      </span>
      <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={!!profile.settings?.business_mode} onChange={(e) => repo().updateSettings({ business_mode: e.target.checked })} />
    </label>
  );
}

export function WastefulPicker({ profile, categories }: { profile: Profile; categories: Category[] }) {
  const selected = new Set(wastefulIds(profile, categories));
  const exp = categories.filter((c) => c.type === "expense" && !c.archived);
  const mains = exp.filter((c) => !c.parent_id);
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    repo().updateSettings({ wasteful_category_ids: [...next] });
  };
  return (
    <details>
      <summary className="cursor-pointer">
        <span className="font-medium">Zbytečné útraty</span>{" "}
        <span className="text-sm text-muted">({selected.size} vybráno) – pro série dní a odznaky</span>
      </summary>
      <ul className="mt-3 space-y-1.5 text-sm">
        {mains.flatMap((m) => [m, ...exp.filter((c) => c.parent_id === m.id)]).map((c) => (
          <li key={c.id} className={c.parent_id ? "pl-6" : ""}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--brand)]"
                checked={selected.has(c.id) || (!!c.parent_id && selected.has(c.parent_id))}
                disabled={!!c.parent_id && selected.has(c.parent_id)}
                onChange={(e) => toggle(c.id, e.target.checked)}
              />
              {c.icon} {c.name}
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
