// BerkasKu — placeholder Supabase.
// Aplikasi saat ini memakai localStorage (lib/store.tsx) dan TIDAK
// memerlukan Supabase sama sekali. File ini disiapkan supaya migrasi
// ke Supabase multi-tenant tinggal mengisi env dan mengganti lapisan
// penyimpanan — tanpa mengubah model data (lihat supabase/schema.sql).
//
// Cara mengaktifkan (nanti):
//   1. Buat project di https://supabase.com, jalankan supabase/schema.sql
//      di SQL Editor.
//   2. Salin .env.example ke .env.local, isi NEXT_PUBLIC_SUPABASE_URL dan
//      NEXT_PUBLIC_SUPABASE_ANON_KEY dari Project Settings > API.
//   3. Pasang paket:  npm install @supabase/supabase-js
//   4. Ganti pemakaian store di lib/store.tsx dengan pemanggilan
//      supabase di bawah ini (tabel documents / members / settings,
//      selalu filter user_id = user.id, dan andalkan RLS di database).

export const SUPABASE_CONFIGURED =
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Mengembalikan client Supabase bila env sudah diisi, atau null bila
 * belum. Sengaja TIDAK mengimpor @supabase/supabase-js di sini supaya
 * build tetap lolos tanpa paket itu terpasang.
 * Saat migrasi, ganti isi fungsi ini dengan:
 *   import { createClient } from "@supabase/supabase-js";
 *   return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getSupabase(): any | null {
  if (!SUPABASE_CONFIGURED) return null;
  // TODO: aktifkan setelah `npm install @supabase/supabase-js`.
  return null;
}
