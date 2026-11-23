// BerkasKu — tipe data utama.
// Penyimpanan: Supabase (lihat lib/store.tsx). Struktur ini dibuat 1:1
// dengan supabase/schema.sql; photoFront/photoBack di model ini berisi
// alamat tampil foto (signed URL Storage atau data URL lama).

export type CategoryId =
  | "Identitas"
  | "Kendaraan"
  | "Pendidikan"
  | "Aset"
  | "Keluarga"
  | "Karier"
  | "Lainnya";

export interface Category {
  id: CategoryId;
  label: string;
  hint: string;
  color: string; // warna aksen (hex) untuk chip & ikon kategori
}

export const CATEGORIES: Category[] = [
  { id: "Identitas", label: "Identitas", hint: "KTP, KK, SIM, Paspor", color: "#2563eb" },
  { id: "Kendaraan", label: "Kendaraan", hint: "STNK, BPKB, pajak", color: "#ea580c" },
  { id: "Pendidikan", label: "Pendidikan", hint: "Ijazah, rapor", color: "#7c3aed" },
  { id: "Aset", label: "Aset", hint: "Sertifikat tanah, rumah", color: "#059669" },
  { id: "Keluarga", label: "Keluarga", hint: "Akta lahir, buku nikah", color: "#db2777" },
  { id: "Karier", label: "Karier", hint: "Paklaring, sertifikat kerja", color: "#0891b2" },
  { id: "Lainnya", label: "Lainnya", hint: "Dokumen bebas apa pun", color: "#64748b" },
];

export interface DocType {
  id: string;
  label: string;
  category: CategoryId;
  /** Apakah jenis ini umumnya punya tanggal habis. */
  hasExpiry: boolean;
}

/** Jenis dokumen yang tersedia di formulir tambah dokumen. */
export const DOC_TYPES: DocType[] = [
  { id: "KTP", label: "KTP", category: "Identitas", hasExpiry: false },
  { id: "KK", label: "Kartu Keluarga (KK)", category: "Identitas", hasExpiry: false },
  { id: "SIM A", label: "SIM A", category: "Identitas", hasExpiry: true },
  { id: "SIM C", label: "SIM C", category: "Identitas", hasExpiry: true },
  { id: "STNK", label: "STNK", category: "Kendaraan", hasExpiry: true },
  { id: "BPKB", label: "BPKB", category: "Kendaraan", hasExpiry: false },
  { id: "Paspor", label: "Paspor", category: "Identitas", hasExpiry: true },
  { id: "BPJS", label: "BPJS", category: "Identitas", hasExpiry: false },
  { id: "NPWP", label: "NPWP", category: "Identitas", hasExpiry: false },
  { id: "Ijazah", label: "Ijazah", category: "Pendidikan", hasExpiry: false },
  { id: "Sertifikat Tanah", label: "Sertifikat Tanah", category: "Aset", hasExpiry: false },
  { id: "Paklaring", label: "Paklaring", category: "Karier", hasExpiry: false },
  { id: "Sertifikat Pelatihan", label: "Sertifikat Pelatihan", category: "Karier", hasExpiry: true },
  { id: "Sertifikat Keahlian", label: "Sertifikat Keahlian", category: "Karier", hasExpiry: true },
  { id: "Kontrak Kerja", label: "Kontrak Kerja", category: "Karier", hasExpiry: true },
  { id: "Akta Lahir", label: "Akta Kelahiran", category: "Keluarga", hasExpiry: false },
  { id: "Buku Nikah", label: "Buku Nikah", category: "Keluarga", hasExpiry: false },
  { id: "Lainnya", label: "Lainnya — tulis sendiri", category: "Lainnya", hasExpiry: true },
];

export interface Member {
  id: string;
  name: string;
  relation?: string;
}

export interface BerkasDocument {
  id: string;
  /** id dari DOC_TYPES, atau "Lainnya" */
  type: string;
  /** Wajib diisi saat type === "Lainnya", kosong untuk jenis baku. */
  customName?: string;
  /** Nomor dokumen (KTP/SIM/STNK/dll). Boleh kosong. */
  number?: string;
  /** id anggota keluarga pemilik dokumen */
  ownerId: string;
  category: CategoryId;
  /** Format ISO yyyy-mm-dd, opsional. */
  issuedAt?: string;
  /** Format ISO yyyy-mm-dd. Kosong bila seumur hidup / tanpa masa berlaku. */
  expiresAt?: string;
  /** true = berlaku seumur hidup (KTP) atau tanpa tanggal habis. */
  lifetime: boolean;
  /** Lokasi fisik dokumen, misal "Lemari kamar, map hijau". */
  location?: string;
  notes?: string;
  /** Foto depan sebagai data URL (image/jpeg), diperkecil maks. 1200px. */
  photoFront?: string;
  /** Foto belakang sebagai data URL. */
  photoBack?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  /** Pengingat otomatis (notifikasi di dalam aplikasi). */
  autoReminder: boolean;
  /** Jam pengingat, format "07:00". */
  reminderTime: string;
  /** Daftar H- berapa hari sebelum habis, misal [90, 60, 30, 14, 7, 3, 1, 0]. */
  reminderDays: number[];
}

export const DEFAULT_REMINDER_DAYS = [90, 60, 30, 14, 7, 3, 1, 0];

export const DEFAULT_SETTINGS: Settings = {
  autoReminder: true,
  reminderTime: "07:00",
  reminderDays: DEFAULT_REMINDER_DAYS,
};

export function docDisplayName(doc: BerkasDocument): string {
  if (doc.type === "Lainnya") return doc.customName?.trim() || "Dokumen Lainnya";
  return doc.type;
}

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
