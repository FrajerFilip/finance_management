"use client";

import { useEffect, useState } from "react";
import { biometricAvailable, enableBiometric, getLockConfig, isPinValid, removeLock, setPin, updateLockConfig, verifyPin, type LockConfig } from "@/lib/lock";

type Mode = "idle" | "set" | "remove";

export function LockSettings() {
  const [config, setConfig] = useState<LockConfig | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [pin1, setPin1] = useState("");
  const [pin2, setPin2] = useState("");
  const [current, setCurrent] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [bioOk, setBioOk] = useState(false);

  const refresh = () => setConfig(getLockConfig());
  useEffect(() => {
    refresh();
    biometricAvailable().then(setBioOk);
  }, []);

  const reset = () => {
    setPin1("");
    setPin2("");
    setCurrent("");
    setMode("idle");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (config && !(await verifyPin(current))) return setMsg({ ok: false, text: "Současný PIN nesouhlasí." });
    if (!isPinValid(pin1)) return setMsg({ ok: false, text: "PIN musí mít 4–8 číslic." });
    if (pin1 !== pin2) return setMsg({ ok: false, text: "PINy se neshodují." });
    await setPin(pin1);
    refresh();
    reset();
    setMsg({ ok: true, text: config ? "PIN změněn." : "Zámek zapnutý." });
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await verifyPin(current))) return setMsg({ ok: false, text: "Nesprávný PIN." });
    removeLock();
    refresh();
    reset();
    setMsg({ ok: true, text: "Zámek vypnutý." });
  };

  const pinInput = (value: string, set: (v: string) => void, label: string, autoFocus = false) => (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="input num tracking-[0.4em]"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        pattern="\d*"
        maxLength={8}
        value={value}
        onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
        autoFocus={autoFocus}
        aria-label={label}
      />
    </label>
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {config ? "Aplikace je chráněná PINem. Zamkne se po návratu z pozadí." : "Chraň aplikaci PINem (a případně otiskem prstu nebo Face ID). Platí jen pro toto zařízení."}
      </p>

      {mode === "set" && (
        <form onSubmit={save} className="space-y-3">
          {config && pinInput(current, setCurrent, "Současný PIN", true)}
          {pinInput(pin1, setPin1, "Nový PIN (4–8 číslic)", !config)}
          {pinInput(pin2, setPin2, "Nový PIN znovu")}
          <div className="flex gap-2">
            <button className="btn-primary flex-1">{config ? "Změnit PIN" : "Zapnout zámek"}</button>
            <button type="button" className="btn-ghost" onClick={reset}>
              Zrušit
            </button>
          </div>
        </form>
      )}

      {mode === "remove" && (
        <form onSubmit={remove} className="space-y-3">
          {pinInput(current, setCurrent, "Současný PIN", true)}
          <div className="flex gap-2">
            <button className="btn flex-1 bg-expense text-white">Vypnout zámek</button>
            <button type="button" className="btn-ghost" onClick={reset}>
              Zrušit
            </button>
          </div>
        </form>
      )}

      {mode === "idle" && (
        <>
          {config ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setMode("set")}>
                Změnit PIN
              </button>
              <button className="btn-ghost text-expense" onClick={() => setMode("remove")}>
                Vypnout zámek
              </button>
            </div>
          ) : (
            <button className="btn-primary w-full" onClick={() => setMode("set")}>
              Nastavit PIN
            </button>
          )}
          {config && (
            <>
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>Zamknout po</span>
                <select
                  className="rounded-lg border border-line bg-surface px-2 py-1"
                  value={config.timeoutMin}
                  onChange={(e) => {
                    updateLockConfig({ timeoutMin: Number(e.target.value) });
                    refresh();
                  }}
                >
                  <option value={0}>okamžitě</option>
                  <option value={1}>1 minutě na pozadí</option>
                  <option value={5}>5 minutách</option>
                  <option value={15}>15 minutách</option>
                </select>
              </label>
              {bioOk && (
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>Odemykat biometrií (otisk, Face ID)</span>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--brand)]"
                    checked={!!config.credentialId}
                    onChange={async (e) => {
                      try {
                        if (e.target.checked) await enableBiometric();
                        else updateLockConfig({ credentialId: undefined });
                        setMsg(null);
                      } catch {
                        setMsg({ ok: false, text: "Biometrii se nepodařilo zapnout." });
                      }
                      refresh();
                    }}
                  />
                </label>
              )}
              <button className="btn-ghost w-full" onClick={() => window.dispatchEvent(new Event("finance:lock"))}>
                Zamknout teď
              </button>
            </>
          )}
        </>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-income" : "text-expense"}`}>{msg.text}</p>}
    </div>
  );
}
