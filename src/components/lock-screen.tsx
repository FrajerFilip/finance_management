"use client";

import { useCallback, useEffect, useState } from "react";
import { Delete, Fingerprint, Lock } from "lucide-react";
import { cooldownLeft, getLockConfig, lockNow, markHidden, removeLock, shouldLock, unlockWithBiometric, verifyPin } from "@/lib/lock";
import { repo } from "@/lib/store";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";

/** Pokud je nastavený PIN, nepustí obsah aplikace do DOM, dokud se uživatel neodemkne. */
export function LockGate({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState<boolean | null>(null);

  useEffect(() => {
    setLocked(shouldLock());
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        if (getLockConfig()?.timeoutMin === 0) lockNow();
        markHidden();
      } else if (shouldLock()) setLocked(true);
    };
    const onLock = () => {
      lockNow();
      setLocked(true);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("finance:lock", onLock);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("finance:lock", onLock);
    };
  }, []);

  if (locked === null) return null;
  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />;
  return <>{children}</>;
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const config = getLockConfig();
  const length = config?.length ?? 4;
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(cooldownLeft());
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setWait(cooldownLeft()), 500);
    return () => clearInterval(t);
  }, [wait]);

  const bio = useCallback(async () => {
    if (await unlockWithBiometric()) onUnlock();
  }, [onUnlock]);

  useEffect(() => {
    if (config?.credentialId) bio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (value: string) => {
    setBusy(true);
    const ok = await verifyPin(value);
    setBusy(false);
    if (ok) return onUnlock();
    setPin("");
    const w = cooldownLeft();
    setWait(w);
    setError(w > 0 ? null : "Nesprávný PIN");
  };

  const press = (d: string) => {
    if (busy || wait > 0 || pin.length >= length) return;
    setError(null);
    const next = pin + d;
    setPin(next);
    if (next.length === length) submit(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (forgot) return <ForgotPin onBack={() => setForgot(false)} />;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg px-6" role="dialog" aria-label="Aplikace je zamčená">
      <Lock size={28} className="mb-3 text-brand" />
      <h1 className="text-xl font-medium">Zadej PIN</h1>
      <div className="my-6 flex gap-3" aria-label={`Zadáno ${pin.length} z ${length} číslic`}>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 border-fg ${i < pin.length ? "bg-fg" : ""}`} />
        ))}
      </div>
      <p className="mb-4 h-5 text-sm text-expense" role="alert">
        {wait > 0 ? `Příliš mnoho pokusů. Zkus to za ${Math.ceil(wait / 1000)} s.` : error}
      </p>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Key key={d} onClick={() => press(d)} label={d} />
        ))}
        {config?.credentialId ? (
          <button className="flex h-16 items-center justify-center rounded-2xl text-brand" onClick={bio} aria-label="Odemknout biometrií">
            <Fingerprint size={28} />
          </button>
        ) : (
          <span />
        )}
        <Key onClick={() => press("0")} label="0" />
        <button className="flex h-16 items-center justify-center rounded-2xl text-muted" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Smazat číslici">
          <Delete size={24} />
        </button>
      </div>
      <button className="mt-8 text-sm text-muted underline" onClick={() => setForgot(true)}>
        Zapomenutý PIN
      </button>
    </div>
  );
}

function Key({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="num h-16 rounded-2xl bg-surface text-2xl font-medium shadow-sm active:bg-surface-2" onClick={onClick}>
      {label}
    </button>
  );
}

function ForgotPin({ onBack }: { onBack: () => void }) {
  const [confirm, setConfirm] = useState("");
  const reset = async () => {
    if (CLOUD_ENABLED) {
      // Data jsou v cloudu – stačí se odhlásit a přihlásit znovu.
      removeLock();
      await supabase().auth.signOut();
      location.replace("/prihlaseni/");
    } else {
      await repo().deleteAll();
      removeLock();
      location.replace("/onboarding/");
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-bg px-6 text-center" role="dialog" aria-label="Zapomenutý PIN">
      <h1 className="text-xl font-medium">Zapomenutý PIN</h1>
      {CLOUD_ENABLED ? (
        <p className="max-w-sm text-sm text-muted">Odhlásíme tě a zámek se zruší. Data zůstanou v cloudu – po přihlášení si můžeš nastavit nový PIN.</p>
      ) : (
        <p className="max-w-sm text-sm text-muted">
          PIN chrání data uložená jen v tomto zařízení, takže ho nejde obejít. Zámek zrušíš jen <strong className="text-fg">smazáním všech dat v tomto zařízení</strong>. Pokud máš zálohu, obnovíš je potom v Nastavení. Pro potvrzení napiš <strong className="text-fg">SMAZAT</strong>.
        </p>
      )}
      {!CLOUD_ENABLED && <input className="input max-w-xs" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Potvrzení" />}
      <div className="flex gap-2">
        <button className="btn bg-expense text-white" disabled={!CLOUD_ENABLED && confirm !== "SMAZAT"} onClick={reset}>
          {CLOUD_ENABLED ? "Odhlásit a zrušit zámek" : "Smazat data a zámek"}
        </button>
        <button className="btn-ghost" onClick={onBack}>
          Zpět
        </button>
      </div>
    </div>
  );
}
