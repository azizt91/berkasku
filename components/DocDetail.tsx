"use client";

import { useState } from "react";
import type { BerkasDocument } from "@/lib/types";
import { categoryOf, docDisplayName } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import {
  buildIcsForDocs,
  formatDate,
  googleCalendarUrlForDoc,
  isPdfUrl,
  maskNumber,
  statusLabel,
} from "@/lib/utils";
import { guideFor } from "@/lib/guides";
import CountdownRing from "./CountdownRing";

function sanitizeFileName(text: string): string {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "berkas"
  );
}

async function fetchAsFile(url: string, baseName: string, isPdf: boolean): Promise<File> {
  const res = await fetch(url);
  const blob = await res.blob();
  const ext = isPdf ? "pdf" : "jpg";
  const mime = isPdf ? "application/pdf" : blob.type || "image/jpeg";
  return new File([blob], `${baseName}.${ext}`, { type: mime });
}

function FilePreview({
  url,
  label,
  docTitle,
  onShareFeedback,
}: {
  url: string;
  label: string;
  docTitle: string;
  onShareFeedback?: (msg: string) => void;
}) {
  const [sharing, setSharing] = useState(false);
  const isPdf = isPdfUrl(url);
  const fileBase = `${sanitizeFileName(docTitle)}-${sanitizeFileName(label)}`;

  async function handleShareSingle() {
    setSharing(true);
    onShareFeedback?.("");
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          const file = await fetchAsFile(url, fileBase, isPdf);
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${docTitle} — ${label}`,
              text: `${docTitle} (${label})`,
              files: [file],
            });
            return;
          }
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
        }
        await navigator.share({
          title: `${docTitle} — ${label}`,
          text: `${docTitle} (${label})`,
          url,
        });
        return;
      }
      const waText = encodeURIComponent(`${docTitle} (${label}):\n${url}`);
      window.open(`https://wa.me/?text=${waText}`, "_blank", "noopener,noreferrer");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      onShareFeedback?.("Gagal membagikan berkas.");
    } finally {
      setSharing(false);
    }
  }

  if (isPdf) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-red-100 text-red-700">
              <span className="text-base leading-none">📄</span>
              <span className="text-[9px] font-extrabold">PDF</span>
            </span>
            <div>
              <p className="text-xs font-extrabold text-slate-800">{label} (PDF)</p>
              <p className="text-[11px] text-slate-500">Dokumen PDF terlampir</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleShareSingle}
              disabled={sharing}
              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {sharing ? "Menyiapkan…" : "Bagikan"}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              Buka ↗
            </a>
            <a
              href={url}
              download={`${fileBase}.pdf`}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
            >
              Unduh
            </a>
          </div>
        </div>
        <iframe
          src={url}
          title={label}
          className="mt-2.5 h-64 w-full rounded-xl border border-slate-200 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-bold text-slate-600">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareSingle}
            disabled={sharing}
            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-50"
          >
            {sharing ? "Menyiapkan…" : "Bagikan"}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-blue-600 hover:underline"
          >
            Perbesar ↗
          </a>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={label} className="max-h-72 w-full rounded-xl bg-white object-contain" />
    </div>
  );
}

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
  const { members, settings, updateDocument } = useStore();
  const [showNumber, setShowNumber] = useState(false);
  const [renewMode, setRenewMode] = useState(false);
  const [newExpiry, setNewExpiry] = useState("");
  const [renewError, setRenewError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [sharingAll, setSharingAll] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const guide = guideFor(doc.type);
  const cat = categoryOf(doc.category);
  const docTitle = docDisplayName(doc);
  const ownerName = memberName(members, doc.ownerId);

  function buildShareMessage(includeNumber = false): string {
    const lines: string[] = [`📄 *${docTitle}* (${ownerName})`];
    if (includeNumber && doc.number) {
      lines.push(`Nomor: ${doc.number}`);
    }
    if (!doc.lifetime && doc.expiresAt) {
      lines.push(`Berlaku s.d.: ${formatDate(doc.expiresAt)}`);
    } else if (doc.lifetime) {
      lines.push(`Masa berlaku: Seumur hidup`);
    }
    if (doc.photoFront) {
      lines.push(`\nBerkas Depan:\n${doc.photoFront}`);
    }
    if (doc.photoBack) {
      lines.push(`\nBerkas Belakang:\n${doc.photoBack}`);
    }
    return lines.join("\n");
  }

  async function handleNativeShareDoc() {
    setSharingAll(true);
    setShareNote("");
    try {
      const textSummary = [
        `📄 ${docTitle} (${ownerName})`,
        showNumber && doc.number ? `Nomor: ${doc.number}` : "",
        !doc.lifetime && doc.expiresAt ? `Berlaku s.d. ${formatDate(doc.expiresAt)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      if (typeof navigator !== "undefined" && navigator.share) {
        const files: File[] = [];
        const base = sanitizeFileName(`${docTitle}-${ownerName}`);
        try {
          if (doc.photoFront) {
            files.push(
              await fetchAsFile(doc.photoFront, `${base}-depan`, isPdfUrl(doc.photoFront)),
            );
          }
          if (doc.photoBack) {
            files.push(
              await fetchAsFile(doc.photoBack, `${base}-belakang`, isPdfUrl(doc.photoBack)),
            );
          }
        } catch {
          // Lanjut fallback kirim teks/tautan bila gagal mengunduh blob
        }

        if (files.length > 0 && (!navigator.canShare || navigator.canShare({ files }))) {
          await navigator.share({
            title: `${docTitle} — ${ownerName}`,
            text: textSummary,
            files,
          });
          return;
        }

        await navigator.share({
          title: `${docTitle} — ${ownerName}`,
          text: buildShareMessage(showNumber),
        });
        return;
      }
      setShowSharePanel(true);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setShowSharePanel(true);
    } finally {
      setSharingAll(false);
    }
  }

  function handleShareWhatsApp() {
    const msg = encodeURIComponent(buildShareMessage(showNumber));
    window.open(`https://wa.me/?text=${msg}`, "_blank", "noopener,noreferrer");
  }

  function handleShareTelegram() {
    const primaryUrl = doc.photoFront || doc.photoBack || "";
    const summaryLines = [
      `📄 ${docTitle} (${ownerName})`,
      showNumber && doc.number ? `Nomor: ${doc.number}` : "",
      !doc.lifetime && doc.expiresAt ? `Berlaku s.d.: ${formatDate(doc.expiresAt)}` : "",
      doc.photoFront && doc.photoBack ? `\nBerkas Belakang:\n${doc.photoBack}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const urlParam = primaryUrl ? `url=${encodeURIComponent(primaryUrl)}&` : "";
    const textParam = `text=${encodeURIComponent(summaryLines)}`;
    window.open(
      `https://t.me/share/url?${urlParam}${textParam}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  async function handleCopyInfo() {
    try {
      await navigator.clipboard.writeText(buildShareMessage(showNumber));
      setShareNote("Info & tautan berkas berhasil disalin!");
      window.setTimeout(() => setShareNote(""), 2500);
    } catch {
      setShareNote("Gagal menyalin ke clipboard.");
    }
  }

  function handleDownloadIcs() {
    const ics = buildIcsForDocs([doc], () => ownerName, settings.reminderDays);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pengingat-${sanitizeFileName(docTitle)}-${sanitizeFileName(ownerName)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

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

        <div className="mb-4 rounded-2xl bg-slate-50 p-3">
          <div className="flex items-center gap-4">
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

          {!doc.lifetime && doc.expiresAt ? (
            <div className="mt-3 flex gap-2 border-t border-slate-200/80 pt-2.5">
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="flex-1 rounded-xl border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
              >
                📅 Pasang Alarm Kalender HP
              </button>
              <a
                href={googleCalendarUrlForDoc(doc, ownerName)}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Google Cal ↗
              </a>
            </div>
          ) : null}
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
          <div className="mt-4 space-y-2.5">
            {doc.photoFront ? (
              <FilePreview
                url={doc.photoFront}
                label="Berkas Depan"
                docTitle={docTitle}
                onShareFeedback={setShareNote}
              />
            ) : null}
            {doc.photoBack ? (
              <FilePreview
                url={doc.photoBack}
                label="Berkas Belakang"
                docTitle={docTitle}
                onShareFeedback={setShareNote}
              />
            ) : null}
          </div>
        )}

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-slate-800">Kirim / Bagikan Berkas</p>
              <p className="text-[11px] text-slate-500">
                Kirim file atau tautan berkas via WhatsApp, Telegram, dll.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSharePanel((v) => !v)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
            >
              {showSharePanel ? "Tutup opsi" : "Opsi lain ▾"}
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleNativeShareDoc}
              disabled={sharingAll}
              className="rounded-xl bg-blue-600 px-2.5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {sharingAll ? "Menyiapkan…" : "📤 Kirim File"}
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="rounded-xl bg-[#25D366] px-2.5 py-2.5 text-xs font-bold text-white"
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleShareTelegram}
              className="rounded-xl bg-[#0088cc] px-2.5 py-2.5 text-xs font-bold text-white"
            >
              Telegram
            </button>
          </div>

          {showSharePanel ? (
            <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5">
              <button
                type="button"
                onClick={handleCopyInfo}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                📋 Salin info &amp; tautan berkas
              </button>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Tips: Tombol <strong>📤 Kirim File</strong> di HP akan langsung melampirkan file
                foto/PDF asli ke WhatsApp atau Telegram. Tombol <strong>WhatsApp</strong> &amp;{" "}
                <strong>Telegram</strong> akan mengirimkan pesan berisi info &amp; tautan berkas
                (berlaku 7 hari).
                {doc.number && !showNumber
                  ? " (Buka ”Tampilkan nomor penuh” di atas jika ingin menyertakan nomor dokumen)."
                  : ""}
              </p>
            </div>
          ) : null}

          {shareNote ? (
            <p className="mt-2 text-xs font-semibold text-emerald-700">{shareNote}</p>
          ) : null}
        </div>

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
