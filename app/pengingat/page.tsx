"use client";

import { useMemo, useState } from "react";
import { DEFAULT_REMINDER_DAYS, type BerkasDocument } from "@/lib/types";
import { useStore } from "@/lib/store";
import { docStatus } from "@/lib/utils";
import DocCard from "@/components/DocCard";
import DocDetail from "@/components/DocDetail";
import DocForm from "@/components/DocForm";
import { docDisplayName } from "@/lib/types";

type Filter = "Semua" | "Kadaluarsa" | "Mendatang";

export default function Pengingat() {
  const { documents, settings, updateSettings, deleteDocument } = useStore();
  const [filter, setFilter] = useState<Filter>("Semua");
  const [selected, setSelected] = useState<BerkasDocument | null>(null);
  const [editing, setEditing] = useState<BerkasDocument | null>(null);
  const [savedNote, setSavedNote] = useState("");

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

  function toggleDay(day: number) {
    const next = settings.reminderDays.includes(day)
      ? settings.reminderDays.filter((x) => x !== day)
      : [...settings.reminderDays, day].sort((a, b) => b - a);
    updateSettings({ reminderDays: next });
    setSavedNote("Jadwal pengingat disimpan.");
    window.setTimeout(() => setSavedNote(""), 2000);
  }

  function dayLabel(day: number): string {
    return day === 0 ? "Hari H" : `H-${day}`;
  }

  return (
    <div className="px-4 pt-5">
      <h1 className="text-2xl font-extrabold text-slate-900">Pengingat</h1>
      <p className="text-sm text-slate-500">
        {expiredCount > 0 ? `${expiredCount} dokumen sudah kadaluarsa.` : "Belum ada yang kadaluarsa."}{" "}
        Diingatkan sebelum dokumen habis masa berlaku.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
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
          <label className="text-xs font-bold text-slate-600" htmlFor="reminder-time">
            Jam pengingat
          </label>
          <input
            id="reminder-time"
            type="time"
            value={settings.reminderTime}
            onChange={(e) => updateSettings({ reminderTime: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none"
          />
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
        {savedNote ? <p className="mt-2 text-xs font-semibold text-emerald-600">{savedNote}</p> : null}
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          Catatan: pengingat di versi web ini tampil saat aplikasi dibuka. Notifikasi sistem di
          luar browser memerlukan layanan push (Supabase / layanan notifikasi) — lihat README.
        </p>
      </section>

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
