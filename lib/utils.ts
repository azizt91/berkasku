// BerkasKu — utilitas tanggal, status kedaluwarsa, dan penyamaran nomor.

import { docDisplayName, type BerkasDocument } from "./types";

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

/**
 * Tampilkan notifikasi perangkat yang kompatibel dengan HP Android/iOS (via Service Worker)
 * maupun browser Desktop (fallback ke `new Notification`).
 */
export async function showAppNotification(
  title: string,
  options?: NotificationOptions,
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;

  const fullOptions: NotificationOptions = {
    icon: "/icon",
    badge: "/icon",
    ...options,
  };

  // 1. Utamakan ServiceWorkerRegistration.showNotification (wajib untuk Chrome Android / Mobile)
  if ("serviceWorker" in navigator) {
    try {
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register("/sw.js");
      }
      const readyReg = await navigator.serviceWorker.ready;
      await (readyReg || reg).showNotification(title, fullOptions);
      return true;
    } catch {
      // Lanjut ke fallback konstruktor Notification jika Service Worker gagal
    }
  }

  // 2. Fallback untuk browser Desktop
  try {
    new Notification(title, fullOptions);
    return true;
  } catch {
    return false;
  }
}

/**
 * Cek apakah dokumen jatuh pada daftar hari pengingat (atau sudah kadaluarsa).
 */
export function isDocDueForReminder(doc: BerkasDocument, reminderDays: number[]): boolean {
  if (doc.lifetime || !doc.expiresAt) return false;
  const d = daysUntil(doc.expiresAt);
  if (d === null) return false;
  if (d < 0) return true; // Sudah kadaluarsa tetap diingatkan
  const maxTrigger = reminderDays.length > 0 ? Math.max(...reminderDays) : 30;
  return reminderDays.includes(d) || d <= Math.min(7, maxTrigger);
}

/**
 * Buat tautan Google Calendar untuk pengingat masa berlaku dokumen.
 */
export function googleCalendarUrlForDoc(doc: BerkasDocument, ownerName: string): string {
  if (!doc.expiresAt || doc.lifetime) return "";
  const dateCompact = doc.expiresAt.replace(/-/g, "");
  const title = encodeURIComponent(`Masa Berlaku Habis: ${docDisplayName(doc)} (${ownerName})`);
  const details = encodeURIComponent(
    [
      `Pengingat BerkasKu: Dokumen ${docDisplayName(doc)} milik ${ownerName} habis masa berlakunya pada ${formatDate(doc.expiresAt)}.`,
      doc.location ? `Lokasi fisik: ${doc.location}` : "",
      doc.notes ? `Catatan: ${doc.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dateCompact}/${dateCompact}&details=${details}`;
}

/**
 * Buat konten file iCalendar (.ics) lengkap dengan alarm H-30, H-7, H-1, dan Hari H
 * untuk satu atau banyak dokumen.
 */
export function buildIcsForDocs(
  docs: BerkasDocument[],
  getOwnerName: (ownerId: string) => string,
  reminderDays: number[] = [30, 7, 1, 0],
): string {
  const validDocs = docs.filter((d) => !d.lifetime && Boolean(d.expiresAt));
  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const events = validDocs.map((doc) => {
    const dateCompact = doc.expiresAt!.replace(/-/g, "");
    const owner = getOwnerName(doc.ownerId);
    const title = `Perpanjang ${docDisplayName(doc)} (${owner})`;
    const desc = [
      `Dokumen ${docDisplayName(doc)} milik ${owner} habis pada ${formatDate(doc.expiresAt)}.`,
      doc.location ? `Lokasi fisik: ${doc.location}` : "",
      doc.notes ? `Catatan: ${doc.notes}` : "",
    ]
      .filter(Boolean)
      .join("\\n");

    const alarms = reminderDays.map((day) => {
      const trigger = day === 0 ? "PT7H" : `-P${day}DT17H`; // Jam 07:00 pagi
      const label = day === 0 ? "hari ini" : `${day} hari lagi`;
      return [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:Pengingat BerkasKu: ${title} habis ${label}`,
        `TRIGGER:${trigger}`,
        "END:VALARM",
      ].join("\r\n");
    });

    return [
      "BEGIN:VEVENT",
      `UID:berkasku-${doc.id}@berkasku.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateCompact}`,
      `DTEND;VALUE=DATE:${dateCompact}`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${desc}`,
      ...alarms,
      "END:VEVENT",
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BerkasKu//Pengingat Dokumen Keluarga//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}
