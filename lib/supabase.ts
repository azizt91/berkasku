// BerkasKu — client Supabase (multi-tenant).
// Data (members, documents, settings) tersimpan di tabel Supabase dan
// dipisah per akun lewat user_id + Row Level Security (lihat
// supabase/schema.sql). Foto dokumen tersimpan di Storage bucket
// "berkas" (private), path <user_id>/<document_id>/depan.jpg atau
// belakang.jpg. Kunci TIDAK pernah di-hardcode di sini: client hanya
// membaca NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
// dari environment. Jangan pernah memakai service_role key di kode
// client — kunci itu hanya untuk server dan tidak boleh bocor.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_CONFIGURED =
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

let client: SupabaseClient | null | undefined;

/** Client Supabase (browser), atau null bila env belum diisi. */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_CONFIGURED) return null;
  if (client === undefined) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}
