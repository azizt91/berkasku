"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_REMINDER_DAYS, docDisplayName, type BerkasDocument } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import {
  buildIcsForDocs,
  docStatus,
  isDocDueForReminder,
  showAppNotification,
  statusLabel,
} from "@/lib/utils";
import DocCard from "@/components/DocCard";
import DocDetail from "@/components/DocDetail";
import DocForm from "@/components/DocForm";
import PageHeader from "@/components/PageHeader";

type Filter = "Semua" | "Kadaluarsa" | "Mendatang";

export default function Pengingat() {
  const { documents, members, settings, updateSettings, deleteDocument } = useStore();
  const [filter, setFilter] = useState<Filter>("Semua");
  const [selected, setSelected] = useState<BerkasDocument | null>(null);
  const [editing, setEditing] = useState<BerkasDocument | null>(null);
  const [savedNote, setSavedNote] = useState("");
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifPerm("unsupported");
    } else {
      setNotifPerm(Notification.permission);
    }
  }, []);

  const sorted = useMemo(() => {
    const withExpiry = documents.filter((d) => !d.lifetime && d.expiresAt);
    return [...withExpiry].sort((a, b) => (a.expiresAt! < b.expiresAt! ? -1 : 1));
  }, [documents]);

  const filtered = sorted.filter((d) => {
    if (filter === "Kadaluarsa") return docStatus(d) === "expired";
    if (filter === "Mendatang") return docStatus(d) !== "expired";
    return true;
  });

  const expiredCount = sorted.filter((d) => docStatus(d) === "expired").length;
  const dueTodayDocs = useMemo(
    () => sorted.filter((d) => isDocDueForReminder(d, settings.reminderDays)),
    [sorted, settings.reminderDays],
  );

  function toggleDay(day: number) {
    const next = settings.reminderDays.includes(day)
      ? settings.reminderDays.filter((x) => x !== day)
      : [...settings.reminderDays, day].sort((a, b) => b - a);
    void updateSettings({ reminderDays: next });
    setSavedNote("Jadwal pengingat disimpan.");
    window.setTimeout(() => setSavedNote(""), 2000);
  }

  function dayLabel(day: number): string {
    return day === 0 ? "Hari H" : `H-${day}`;
  }

  async function handleEnableNotification() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setSavedNote("Browser ini tidak mendukung notifikasi perangkat.");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === "granted") {
        await showAppNotification("🔔 Notifikasi BerkasKu Aktif!", {
          body: "Anda akan menerima pengingat saat dokumen mendekati tanggal habis.",
        });
        setSavedNote("Notifikasi perangkat berhasil diaktifkan!");
      } else {
        setSavedNote("Izin notifikasi ditolak di pengaturan browser.");
      }
    } catch {
      setSavedNote("Gagal meminta izin notifikasi.");
    }
  }

  async function handleTestNotification() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") {
      await handleEnableNotification();
      return;
    }
    const sample = dueTodayDocs[0] ?? sorted[0];
    const body = sample
      ? `${docDisplayName(sample)} (${memberName(members, sample.ownerId)}) — ${statusLabel(sample)}`
      : "Notifikasi BerkasKu berfungsi dengan baik di perangkat ini.";
    const ok = await showAppNotification("⏰ Tes Pengingat BerkasKu", { body });
    if (ok) {
      setSavedNote("Notifikasi percobaan dikirim ke perangkat Anda.");
      window.setTimeout(() => setSavedNote(""), 2500);
    } else {
      setSavedNote("Gagal menampilkan notifikasi percobaan.");
    }
  }

  function handleExportAllCalendar() {
    if (sorted.length === 0) {
      setSavedNote("Belum ada dokumen dengan tanggal habis untuk dimasukkan ke kalender.");
      return;
    }
    const ics = buildIcsForDocs(
      sorted,
      (ownerId) => memberName(members, ownerId),
      settings.reminderDays,
    );
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jadwal-pengingat-berkasku.ics`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNote("File Kalender (.ics) diunduh. Buka file tersebut untuk memasang alarm di HP.");
  }

  return (
    <div>
      <PageHeader
        title="Pengingat"
        subtitle={
          expiredCount > 0
            ? `${expiredCount} dokumen sudah kadaluarsa`
            : "Diingatkan sebelum dokumen habis"
        }
        action={
          expiredCount > 0 ? (
            <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
              {expiredCount} kadaluarsa
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
              Aman
            </span>
          )
        }
      />

      <div className="px-4 pt-4">
        <div className="grid grid-cols-3 gap-2">
        {(["Semua", "Kadaluarsa", "Mendatang"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-xl px-3 py-2.5 text-sm font-bold ${
              filter === f ? "bg-blue-600 text-white" : "border border-slate-300 bg-white text-slate-600"
            }`}
          >
            {f}
            {f === "Kadaluarsa" ? ` (${expiredCount})` : ""}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
            <p className="text-sm font-bold text-slate-800">Belum ada pengingat</p>
            <p className="mt-1 text-xs text-slate-500">
              Tambah dokumen dengan tanggal habis, dan pengingat akan muncul di sini.
            </p>
          </div>
        ) : (
          filtered.map((d) => <DocCard key={d.id} doc={d} onOpen={setSelected} />)
        )}
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Pengingat otomatis</h2>
            <p className="text-xs text-slate-500">
              Muncul sebelum dokumen habis, sesuai jadwal di bawah.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoReminder}
            onClick={() => updateSettings({ autoReminder: !settings.autoReminder })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${
              settings.autoReminder ? "bg-emerald-500" : "bg-slate-300"
            }`}
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                settings.autoReminder ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <div className="mt-3">
          <p className="text-xs font-bold text-slate-600">Jam pengingat (WIB)</p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {[
              { time: "07:00", label: "🌅 Pagi", sub: "07:00" },
              { time: "12:00", label: "☀️ Siang", sub: "12:00" },
              { time: "19:00", label: "🌙 Malam", sub: "19:00" },
            ].map((slot) => {
              const active = settings.reminderTime === slot.time;
              return (
                <button
                  key={slot.time}
                  type="button"
                  onClick={() => {
                    void updateSettings({ reminderTime: slot.time });
                    setSavedNote(`Jam pengingat diubah ke ${slot.sub} WIB.`);
                    window.setTimeout(() => setSavedNote(""), 2000);
                  }}
                  className={`rounded-xl px-2.5 py-2 text-center transition ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "border border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  <span className="block text-xs font-bold">{slot.label}</span>
                  <span
                    className={`block text-[11px] font-semibold ${
                      active ? "text-blue-100" : "text-slate-500"
                    }`}
                  >
                    {slot.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-3 text-xs font-bold text-slate-600">Ingatkan saya pada:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEFAULT_REMINDER_DAYS.map((day) => {
            const active = settings.reminderDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  active ? "bg-blue-600 text-white" : "border border-slate-300 bg-white text-slate-600"
                }`}
              >
                {dayLabel(day)}
              </button>
            );
          })}
        </div>
        {savedNote ? (
          <p className="mt-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
            ✓ {savedNote}
          </p>
        ) : null}

        {/* Notifikasi Perangkat (Web Notification API) & Sinkron Kalender HP */}
        <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-slate-800">Notifikasi Layar Perangkat</p>
              <p className="text-[11px] text-slate-500">
                {notifPerm === "granted"
                  ? "● Aktif — Notifikasi pop-up diizinkan di perangkat ini"
                  : notifPerm === "denied"
                    ? "⚠️ Diblokir browser — Aktifkan izin notifikasi di pengaturan situs"
                    : "Izinkan pop-up notifikasi sistem di HP / Laptop Anda"}
              </p>
            </div>
            {notifPerm === "granted" ? (
              <button
                type="button"
                onClick={handleTestNotification}
                className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                🔔 Tes Notif
              </button>
            ) : notifPerm !== "unsupported" ? (
              <button
                type="button"
                onClick={() => void handleEnableNotification()}
                className="shrink-0 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                🔔 Aktifkan
              </button>
            ) : null}
          </div>

          {sorted.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-extrabold text-slate-800">
                📅 Alarm Kalender HP ({sorted.length} dokumen)
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                Simpan seluruh jadwal habis masa berlaku dokumen ke Kalender HP / Google Calendar
                supaya alarm HP tetap berbunyi walau browser sedang ditutup.
              </p>
              <button
                type="button"
                onClick={handleExportAllCalendar}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                📅 Pasang Semua Pengingat ke Kalender HP (.ics)
              </button>
            </div>
          ) : null}
        </div>
      </section>
      </div>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <h2 className="mb-3 text-lg font-extrabold text-slate-900">
              Ubah — {docDisplayName(editing)}
            </h2>
            <DocForm
              initial={editing}
              onSave={() => {
                setEditing(null);
                setSelected(null);
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      ) : null}

      {selected && !editing ? (
        <DocDetail
          doc={selected}
          onClose={() => setSelected(null)}
          onEdit={(d) => setEditing(d)}
          onDelete={(d) => {
            void deleteDocument(d.id);
            setSelected(null);
          }}
        />
      ) : null}
    </div>
  );
}
