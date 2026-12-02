"use client";

import { repo } from "@/lib/store";
import type { Profile } from "@/lib/types";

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
