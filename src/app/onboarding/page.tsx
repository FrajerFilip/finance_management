"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { repo } from "@/lib/store";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";
import { OnboardingForm } from "./onboarding-form";

export default function OnboardingPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      if (CLOUD_ENABLED && !(await supabase().auth.getSession()).data.session) return router.replace("/prihlaseni");
      if ((await repo().getProfile()).onboarded_at) return router.replace("/");
      setReady(true);
    })();
  }, [router]);
  if (!ready) return null;
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-2xl font-medium">Začínáme</h1>
      <p className="mb-8 text-muted">Tři údaje a můžeš začít zapisovat. Všechno půjde později změnit.</p>
      {!CLOUD_ENABLED && (
        <p className="mb-6 rounded-xl bg-surface-2 p-3 text-sm">
          Data se ukládají jen v tomto zařízení a nikam se neposílají. Občas si stáhni zálohu ve Více → Záloha a export.
        </p>
      )}
      <OnboardingForm />
    </main>
  );
}
