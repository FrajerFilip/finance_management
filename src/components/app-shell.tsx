"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "./bottom-nav";
import { LockGate } from "./lock-screen";
import { repo } from "@/lib/store";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";
import { todayISO } from "@/lib/domain/dates";

/** Hlídá přihlášení (cloud), onboarding a dopíše opakované platby. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (CLOUD_ENABLED) {
        const { data } = await supabase().auth.getSession();
        if (!data.session) return router.replace("/prihlaseni");
      } else {
        // Požádáme prohlížeč, aby lokální data nemazal při nedostatku místa.
        navigator.storage?.persist?.().catch(() => {});
      }
      const profile = await repo().getProfile();
      if (!profile.onboarded_at) return router.replace("/onboarding");
      await repo()
        .materializeRecurring(todayISO())
        .catch(() => {});
      if (alive) setReady(true);
    })().catch((e: Error) => alive && setError(e.message));
    const sub = CLOUD_ENABLED ? supabase().auth.onAuthStateChange((ev) => ev === "SIGNED_OUT" && router.replace("/prihlaseni")) : null;
    return () => {
      alive = false;
      sub?.data.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <LockGate>
      <main className="mx-auto max-w-xl px-4 pb-28 pt-[env(safe-area-inset-top)]">
        {error ? (
          <div className="card mt-16 p-6 text-center">
            <p className="font-semibold">Data se nepodařilo načíst</p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <button className="btn-primary mt-4" onClick={() => location.reload()}>
              Zkusit znovu
            </button>
          </div>
        ) : ready ? (
          children
        ) : (
          <Skeleton />
        )}
      </main>
      <BottomNav />
    </LockGate>
  );
}

export function Skeleton() {
  return (
    <div className="animate-pulse space-y-4 pt-16" aria-label="Načítání">
      <div className="h-36 rounded-2xl bg-surface-2" />
      <div className="h-16 rounded-2xl bg-surface-2" />
      <div className="h-48 rounded-2xl bg-surface-2" />
    </div>
  );
}
