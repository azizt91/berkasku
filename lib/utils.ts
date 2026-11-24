// BerkasKu — utilitas tanggal, status kedaluwarsa, dan penyamaran nomor.

import type { BerkasDocument } from "./types";

export type DocStatus = "lifetime" | "expired" | "urgent" | "soon" | "ok";

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Selisih hari dari hari ini ke tanggal habis. Negatif = sudah lewat. */
export function daysUntil(expiresAt?: string): number | null {
  if (!expiresAt) return null;
  const target = new Date(expiresAt + "T00:00:00");
  if (Number.isNaN(target.getTime())) return null;
  const diff = target.getTime() - startOfToday().getTime();
  return Math.round(diff / 86_400_000);
}

export function docStatus(doc: BerkasDocument): DocStatus {
  if (doc.lifetime || !doc.expiresAt) return "lifetime";
  const d = daysUntil(doc.expiresAt);
  if (d === null) return "lifetime";
  if (d < 0) return "expired";
  if (d <= 30) return "urgent";
  if (d <= 90) return "soon";
  return "ok";
}

export function statusLabel(doc: BerkasDocument): string {
  const s = docStatus(doc);
  if (s === "lifetime") return "Berlaku seumur hidup";
  const d = daysUntil(doc.expiresAt);
  if (d === null) return "Tanpa tanggal habis";
  if (d < 0) return `Kadaluarsa ${Math.abs(d)} hari lalu`;
  if (d === 0) return "Habis hari ini";
  if (d === 1) return "Habis besok";
  return `Habis ${d} hari lagi`;
}

export function countdownText(doc: BerkasDocument): string {
  const s = docStatus(doc);
  if (s === "lifetime") return "—";
  const d = daysUntil(doc.expiresAt);
  if (d === null) return "—";
  if (d < 0) return `${Math.abs(d)} hari lalu`;
  if (d === 0) return "Hari ini";
  if (d < 365) return `${d} hari`;
  const years = Math.floor(d / 365);
  const rest = d % 365;
  const months = Math.floor(rest / 30);
  if (months <= 0) return `${years} tahun`;
  return `${years} thn ${months} bln`;
}

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

/** Samarkan nomor dokumen: tampilkan 4 digit pertama & terakhir saja. */
export function maskNumber(value?: string): string {
  if (!value) return "—";
  const v = value.replace(/\s+/g, "");
  if (v.length <= 8) return "•••• " + v.slice(-2);
  return `${v.slice(0, 4)} •••• ${v.slice(-4)}`;
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Ubah file (gambar atau PDF) menjadi data URL.
 * - Untuk PDF (`application/pdf`): baca apa adanya tanpa kompresi gambar.
 * - Untuk gambar: perkecil menjadi data URL JPEG (maks. 1200px sisi terpanjang)
 *   supaya unggahan ke Storage tidak terlalu besar.
 */
export function fileToDataUrl(file: File, maxSize = 1200): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = () => {
      const original = String(reader.result || "");
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        return resolve(original);
      }
      const img = new Image();
      img.onerror = () => resolve(original);
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        if (scale >= 1) return resolve(original);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(original);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = original;
    };
    reader.readAsDataURL(file);
  });
}

/** Cek apakah URL / data URL merupakan berkas PDF. */
export function isPdfUrl(url?: string | null): boolean {
  if (!url) return false;
  if (url.startsWith("data:application/pdf")) return true;
  try {
    const clean = url.split("?")[0].split("#")[0].toLowerCase();
    return clean.endsWith(".pdf");
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
