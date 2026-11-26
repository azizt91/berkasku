-- BerkasKu — skema Supabase (PostgreSQL) untuk migrasi multi-tenant.
-- Jalankan file ini di Supabase Dashboard > SQL Editor.
-- Prinsip: SATU aplikasi, SATU database, data dipisah per akun (user_id).
-- Row Level Security (RLS) memastikan tiap pengguna hanya bisa melihat
-- dan mengubah datanya sendiri — sama seperti pola OmniKasir.
-- Foto dokumen disimpan di Storage bucket "berkas" dengan path
--   <user_id>/<document_id>/depan.jpg  dan  <user_id>/<document_id>/belakang.jpg
-- dan hanya kolom URL-nya yang disimpan di tabel documents.


-- Aktifkan ekstensi untuk UUID.
create extension if not exists "pgcrypto";


-- ============ tabel members (anggota keluarga) ============
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  relation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ============ tabel documents (dokumen) ============
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  custom_name text,
  number text,
  owner_id uuid references public.members (id) on delete set null,
  category text not null,
  issued_at date,
  expires_at date,
  lifetime boolean not null default false,
  location text,
  notes text,
  photo_front_url text,
  photo_back_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ============ tabel settings (pengaturan pengingat) ============
create table if not exists public.settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  auto_reminder boolean not null default true,
  reminder_time text not null default '07:00',
  reminder_days int[] not null default '{90,60,30,14,7,3,1,0}',
  updated_at timestamptz not null default now()
);

-- ============ tabel device_tokens (token FCM Android untuk push notification) ============
create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  fcm_token text not null,
  platform text not null default 'android',
  updated_at timestamptz not null default now(),
  unique (user_id, fcm_token)
);


-- Indeks untuk query umum (dokumen paling mendesak per pengguna).
create index if not exists idx_documents_user_expires
  on public.documents (user_id, expires_at);
create index if not exists idx_documents_user_category
  on public.documents (user_id, category);
create index if not exists idx_members_user
  on public.members (user_id);


-- ============ Hak Akses Role Supabase (GRANT) ============
-- Pastikan role authenticated memiliki izin akses ke schema public dan ketiga tabel.
grant usage on schema public to anon, authenticated;
grant all on table public.members to authenticated;
grant all on table public.documents to authenticated;

-- ============ Hak akses (GRANT) — WAJIB, jangan dilewati ============
-- RLS saja tidak cukup: tanpa GRANT, PostgREST menolak semua query
-- dengan error 401 "permission denied for table ..." (kode 42501),
-- dan aplikasi hanya menampilkan data kosong tanpa pesan error yang jelas.
-- RLS tetap yang membatasi baris per pengguna: role anon tidak akan pernah
-- melihat satu baris pun karena auth.uid() bernilai NULL untuknya, jadi
-- memberi SELECT ke anon tetap aman. Role authenticated (pengguna login)
-- butuh CRUD penuh supaya aplikasi bisa simpan/baca data.
grant usage on schema public to anon, authenticated;
grant select on public.members to anon;
grant select, insert, update, delete on public.members to authenticated;
grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, update, delete on public.settings to authenticated;
grant select, insert, update, delete on public.device_tokens to authenticated;

create index if not exists idx_device_tokens_user
  on public.device_tokens (user_id);

alter table public.members enable row level security;
alter table public.documents enable row level security;
alter table public.settings enable row level security;
alter table public.device_tokens enable row level security;

drop policy if exists "members_own" on public.members;
create policy "members_own" on public.members
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "documents_own" on public.documents;
create policy "documents_own" on public.documents
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "settings_own" on public.settings;
create policy "settings_own" on public.settings
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "device_tokens_own" on public.device_tokens;
create policy "device_tokens_own" on public.device_tokens
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
