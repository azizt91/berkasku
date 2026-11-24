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
grant all on table public.settings to authenticated;

-- ============ Row Level Security ============
alter table public.members enable row level security;
alter table public.documents enable row level security;
alter table public.settings enable row level security;

-- members: pemilik hanya bisa CRUD baris dengan user_id miliknya.
drop policy if exists "members_own" on public.members;
create policy "members_own" on public.members
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- documents: sama, plus owner_id harus milik pengguna yang sama
-- (dijaga di lapisan aplikasi; RLS di sini cukup memeriksa user_id).
drop policy if exists "documents_own" on public.documents;
create policy "documents_own" on public.documents
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- settings: satu baris per pengguna.
drop policy if exists "settings_own" on public.settings;
create policy "settings_own" on public.settings
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============ Storage bucket "berkas" ============
insert into storage.buckets (id, name, public) values ('berkas', 'berkas', false)
  on conflict (id) do nothing;

drop policy if exists "berkas_own" on storage.objects;
create policy "berkas_own" on storage.objects
  for all to authenticated
  using (bucket_id = 'berkas' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'berkas' and auth.uid()::text = (storage.foldername(name))[1]);
