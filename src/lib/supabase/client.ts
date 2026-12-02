import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Cloudový režim je zapnutý, jen když jsou vyplněné oba klíče. */
export const CLOUD_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!CLOUD_ENABLED) throw new Error("Supabase není nastavený.");
  return (client ??= createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY));
}
