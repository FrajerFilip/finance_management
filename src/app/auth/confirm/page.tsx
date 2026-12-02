"use client";

import { useEffect } from "react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { CLOUD_ENABLED, supabase } from "@/lib/supabase/client";

/** Cíl odkazu z potvrzovacího e-mailu (PKCE `code` i `token_hash`). */
export default function ConfirmPage() {
  useEffect(() => {
    if (!CLOUD_ENABLED) return void location.replace("/");
    const sp = new URLSearchParams(location.search);
    const code = sp.get("code");
    const tokenHash = sp.get("token_hash");
    const type = sp.get("type") as EmailOtpType | null;
    const sb = supabase();
    const p = code ? sb.auth.exchangeCodeForSession(code) : tokenHash && type ? sb.auth.verifyOtp({ token_hash: tokenHash, type }) : Promise.resolve({ error: new Error("missing") });
    p.then(({ error }) => location.replace(error ? "/prihlaseni?chyba=1" : "/onboarding"));
  }, []);
  return <p className="p-8 text-center text-muted">Ověřuji…</p>;
}
