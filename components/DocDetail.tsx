"use client";

import { useState } from "react";
import type { BerkasDocument } from "@/lib/types";
import { categoryOf, docDisplayName } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import { formatDate, maskNumber, statusLabel } from "@/lib/utils";
import { guideFor } from "@/lib/guides";
import CountdownRing from "./CountdownRing";

export default function DocDetail({
  doc,
  onClose,
  onEdit,
  onDelete,
}: {
  doc: BerkasDocument;
  onClose: () => void;
  onEdit: (doc: BerkasDocument) => void;
  onDelete: (doc: BerkasDocument) => void;
}) {
  const { members, updateDocument } = useStore();
  const [showNumber, setShowNumber] = useState(false);
  const [renewMode, setRenewMode] = useState(false);
  const [newExpiry, setNewExpiry] = useState("");
  const [renewError, setRenewError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const guide = guideFor(doc.type);
  const cat = categoryOf(doc.category);

  async function handleRenew() {
    if (!newExpiry) return;
    setRenewError("");
    try {
      await updateDocument(doc.id, { expiresAt: newExpiry, lifetime: false });
      setRenewMode(false);
      onClose();
    } catch (err) {
      setRenewError(err instanceof Error ? err.message : "Gagal menyimpan tanggal baru.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{docDisplayName(doc)}</h2>
            <p className="text-xs text-slate-500">
              {memberName(members, doc.ownerId)} · {cat.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-600"
          >
            ×
          </button>
        </div>

        <div className="mb-4 flex items-center gap-4 rounded-2xl bg-slate-50 p-3">
          <CountdownRing doc={doc} size={72} />
          <div className="text-sm">
            <p className="font-bold text-slate-900">{statusLabel(doc)}</p>
            <p className="text-slate-500">
              {doc.lifetime ? "Tanpa tanggal habis" : `Berlaku s.d. ${formatDate(doc.expiresAt)}`}
            </p>
            {doc.issuedAt ? (
              <p className="text-slate-500">Terbit: {formatDate(doc.issuedAt)}</p>
            ) : null}
          </div>
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Nomor dokumen</dt>
            <dd className="font-semibold text-slate-900">
              {showNumber ? doc.number || "—" : maskNumber(doc.number)}
              {doc.number ? (
                <button
                  type="button"
                  onClick={() => setShowNumber((v) => !v)}
                  className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700"
                >
                  {showNumber ? "Sembunyikan" : "Tampilkan nomor penuh"}
                </button>
              ) : null}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Lokasi fisik</dt>
            <dd className="text-right font-semibold text-slate-900">{doc.location || "—"}</dd>
          </div>
          {doc.notes ? (
            <div>
              <dt className="text-slate-500">Catatan</dt>
              <dd className="font-semibold text-slate-900">{doc.notes}</dd>
            </div>
          ) : null}
        </dl>

        {(doc.photoFront || doc.photoBack) && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {doc.photoFront ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.photoFront} alt="Foto depan" className="w-full rounded-xl object-cover" />
            ) : null}
            {doc.photoBack ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.photoBack} alt="Foto belakang" className="w-full rounded-xl object-cover" />
            ) : null}
          </div>
        )}

        {guide ? (
          <section className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-3">
            <h3 className="text-sm font-extrabold text-blue-900">{guide.title}</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
              {guide.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {guide.notes.map((n) => (
              <p key={n} className="mt-2 text-xs font-semibold text-slate-600">
                ⚠ {n}
              </p>
            ))}
            {guide.links.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 block text-sm font-bold text-blue-700 underline"
              >
                {l.label} ↗
              </a>
            ))}
          </section>
        ) : null}

        {renewMode ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <label className="text-xs font-bold text-slate-600" htmlFor="renew-date">
              Tanggal habis yang baru
            </label>
            <input
              id="renew-date"
              type="date"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none"
              value={newExpiry}
              onChange={(e) => setNewExpiry(e.target.value)}
            />
            {renewError ? (
              <p className="mt-2 text-xs font-semibold text-red-700">{renewError}</p>
            ) : null}
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setRenewMode(false)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRenew}
                disabled={!newExpiry}
                className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Simpan tanggal baru
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRenewMode(true)}
            className="mt-4 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white"
          >
            ✓ Tandai sudah diurus
          </button>
        )}

        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => onEdit(doc)}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700"
          >
            Ubah
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirmDelete) onDelete(doc);
              else setConfirmDelete(true);
            }}
            className="flex-1 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700"
          >
            {confirmDelete ? "Ketuk lagi untuk hapus" : "Hapus"}
          </button>
        </div>
      </div>
    </div>
  );
}
