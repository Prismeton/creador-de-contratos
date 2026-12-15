import { createBrowserClient } from "@supabase/ssr";

/**
 * Cliente Supabase para componentes Client ('use client').
 * Solo usa la clave pública (anon key), sujeta a RLS.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
