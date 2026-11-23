# BerkasKu

Aplikasi web pribadi berbahasa Indonesia untuk menyimpan dokumen keluarga
dan pengingat habis masa berlaku.

> **Semua berkas keluarga, satu tempat.**

- Simpan KTP, KK, SIM A, SIM C, STNK, BPKB, Paspor, BPJS, NPWP, Ijazah,
  Sertifikat Tanah, **Paklaring**, **Sertifikat Pelatihan**, **Sertifikat
  Keahlian**, Kontrak Kerja, Akta Kelahiran, Buku Nikah — plus
  **“Lainnya — tulis sendiri”** untuk dokumen bebas apa pun.
- 7 kategori: Identitas, Kendaraan, Pendidikan, Aset, Keluarga, Karier, Lainnya.
- Beranda (dokumen paling mendesak + ringkasan), Cari (search + filter
  kategori & anggota keluarga), Pengingat (cincin hitung mundur, filter
  Kadaluarsa/Mendatang, jadwal H-90, H-60, H-30, H-14, H-7, H-3, H-1, dan
  Hari H yang bisa diatur), Profil (kelola anggota keluarga, backup JSON).
- Tambah/ubah/hapus dokumen: nama, nomor (tampil tersensor, bisa
  ditampilkan penuh), pemilik, kategori, tanggal terbit, tanggal habis,
  opsi seumur hidup, lokasi fisik, catatan, foto depan/belakang.
- Detail dokumen: hitung mundur, panduan perpanjangan untuk SIM/STNK/
  paspor/KTP/paklaring/sertifikat (tautan Digital Korlantas dan SIGNAL
  untuk SIM/STNK), tombol **“Tandai sudah diurus”** (minta tanggal baru).
- Tidak ada paket berbayar/Pro dan tidak ada kartu ajakan berbagi.
- Mulai kosong, tanpa data contoh.

## Teknologi

- Next.js 14 (App Router, TypeScript) + React 18 + Tailwind CSS 3
- Font: Plus Jakarta Sans (Google Fonts)
- Mobile-first, lebar konten maks. 448px seperti aplikasi HP
- Penyimpanan: **Supabase** (PostgreSQL + Auth + Storage, lihat bagian
  Supabase di bawah). Data ikut akun dan tersinkron di semua perangkat.

## Menjalankan lokal

```bash
npm install
npm run dev
```

Buka http://localhost:3000 di browser (HP atau laptop).

Build produksi:

```bash
npm run build
npm start
```

## Deploy ke Vercel

1. Push repo ini ke GitHub (jangan commit `.env.local` / `node_modules` /
   `.next` — sudah ada di `.gitignore`).
2. Di [vercel.com](https://vercel.com) → **Add New → Project** → pilih
   repo `berkasku` → **Import**.
3. Framework terdeteksi otomatis: **Next.js**. Biarkan Build Command
   `npm run build` dan Output Directory default.
4. Environment Variables (wajib, supaya login dan data jalan):
   `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   dari Supabase Dashboard > Project Settings > API. Klik **Deploy**.
5. Selesai — Vercel memberi URL `https://berkasku.vercel.app` (atau domain
   Anda sendiri). Setiap push ke branch utama akan auto-deploy.

## Supabase

Aplikasi memakai Supabase (proyek `berkasku`, region Singapore, paket Free).
Login memakai email + password (Supabase Auth) — buka aplikasi, bila belum
masuk akan tampil halaman Masuk/Daftar. Bila proyek Supabase meminta
konfirmasi email, cek kotak masuk setelah daftar, lalu masuk.

Env yang dibutuhkan (lokal di `.env.local`, deploy di Vercel > Settings >
Environment Variables):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://agaqnsqumwicuzjokdhz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key dari Dashboard > Settings > API>
```

Jangan pernah memakai service_role key di kode client, dan jangan commit
`.env.local` (sudah ada di `.gitignore`).

## Skema penyimpanan

### Dulu — localStorage (per perangkat, sebelum migrasi Supabase)

- Kunci: `berkasku:documents`, `berkasku:members`, `berkasku:settings`.
- Data hanya ada di browser yang dipakai; ganti browser/HP = data tidak
  ikut. Karena itu ada fitur **Unduh backup (JSON)** dan **Pulihkan backup**
  di tab Profil — unduh backup secara berkala.
- Foto disimpan sebagai data URL JPEG (diperkecil maks. 1200px) di dalam
  dokumen yang sama. Backup JSON lama masih bisa dipulihkan lewat tab
  Profil: foto data URL diunggah ke Storage saat impor.

### Sekarang — Supabase multi-tenant (aktif)

Satu aplikasi, satu database, data dipisah per akun (`user_id`):

| Lapisan | Isi |
| --- | --- |
| Auth | Login email/Google per pengguna (Supabase Auth) |
| Tabel `members` | Anggota keluarga, kolom `user_id` |
| Tabel `documents` | Dokumen, kolom `user_id` + `owner_id` |
| Tabel `settings` | Pengaturan pengingat per pengguna |
| Storage bucket `berkas` | Foto di `<user_id>/<document_id>/depan.jpg` |

Row Level Security (RLS) di `supabase/schema.sql` memastikan tiap pengguna
hanya bisa membaca/mengubah baris dengan `user_id` miliknya sendiri —
pola yang sama seperti OmniKasir.

Setup awal (sudah dilakukan 23 Nov 2026):

```bash
# 1. Buat project di supabase.com, jalankan supabase/schema.sql di SQL Editor.
# 2. Buat bucket Storage "berkas" (private) + jalankan policy storage di schema.sql.
# 3. Salin env:
cp .env.example .env.local
#    isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
#    dari Supabase Dashboard > Project Settings > API.
# 4. Pasang client (sudah terpasang, dipakai lib/store.tsx):
npm install @supabase/supabase-js
```

> Bukan Google Drive per pengguna: tiap orang harus menghubungkan
> Drive-nya sendiri (OAuth + verifikasi Google), file tersebar, dan
> pengingat/pencarian jadi sulit. Drive bisa ditambahkan nanti sebagai
> **cadangan** (ekspor backup JSON ke Drive masing-masing), bukan sebagai
> penyimpanan utama.

## Struktur proyek

```
app/
  layout.tsx            # Layout + BottomNav + StoreProvider
  page.tsx              # Beranda
  cari/page.tsx         # Cari (search + filter)
  pengingat/page.tsx    # Pengingat + pengaturan jadwal
  profil/page.tsx       # Profil (anggota, backup, hapus data)
  tambah/page.tsx       # Formulir tambah dokumen
  globals.css
components/
  BottomNav.tsx  CountdownRing.tsx  DocCard.tsx
  DocForm.tsx     DocDetail.tsx
lib/
  types.ts       # Kategori, jenis dokumen, model data
  utils.ts       # Hitung mundur, status, samarkan nomor, foto
  guides.ts      # Panduan perpanjangan + tautan resmi
  store.tsx      # Supabase (members/documents/settings + Auth + foto Storage)
  supabase.ts    # Client Supabase (baca env, tanpa service_role key)
supabase/
  schema.sql     # Tabel + RLS multi-tenant
```

## Catatan penting

- Biaya PNBP di panduan mengikuti PP 76/2020 (SIM A Rp80.000, SIM C
  Rp75.000). Periksa tarif & syarat terbaru di kanal resmi sebelum mengurus.
- SIM yang sudah lewat 1 hari tidak bisa diperpanjang — harus buat baru.
- Jangan commit kredensial asli. File `.env.local` tidak masuk repo.

<!-- Deploy pertama BerkasKu — 23 Nov 2026 -->
