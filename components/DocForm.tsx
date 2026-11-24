"use client";

import { useMemo, useState, type FormEvent } from "react";
import { CATEGORIES, DOC_TYPES, type BerkasDocument, type CategoryId } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import { fileToDataUrl, isPdfUrl } from "@/lib/utils";

type Draft = Omit<BerkasDocument, "id" | "createdAt" | "updatedAt">;

const EMPTY: Draft = {
  type: "KTP",
  customName: "",
  number: "",
  ownerId: "",
  category: "Identitas",
  issuedAt: "",
  expiresAt: "",
  lifetime: false,
  location: "",
  notes: "",
  photoFront: "",
  photoBack: "",
};

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

function PhotoField({
  label,
  value,
  onChange,
  onError,
}: {
  label: string;
  value?: string;
  onChange: (dataUrl: string) => void;
  onError?: (msg: string) => void;
}) {
  const [fileName, setFileName] = useState("");
  const isPdf = isPdfUrl(value);

  return (
    <div className="block">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-600">{label}</span>
        {value ? (
          <button
            type="button"
            onClick={() => {
              setFileName("");
              onChange("");
            }}
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            Hapus berkas
          </button>
        ) : null}
      </div>
      <label className="mt-1 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2 hover:bg-slate-100">
        {value ? (
          isPdf ? (
            <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-red-100 text-red-700">
              <span className="text-lg leading-none">📄</span>
              <span className="mt-0.5 text-[10px] font-extrabold">PDF</span>
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={label} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
          )
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xl text-slate-400">
            ▣
          </span>
        )}
        <span className="min-w-0 flex-1 text-xs text-slate-500">
          {value ? (
            <>
              <span className="block truncate font-semibold text-slate-700">
                {fileName || (isPdf ? "Berkas PDF terlampir" : "Foto terlampir")}
              </span>
              <span>Ketuk untuk ganti foto atau PDF</span>
            </>
          ) : (
            "Ketuk untuk pilih foto atau berkas PDF (maks. 10 MB)"
          )}
        </span>
        <input
          type="file"
          accept="image/*,application/pdf,.pdf"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const pdfSelected =
              f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
            if (pdfSelected && f.size > MAX_PDF_BYTES) {
              onError?.("Ukuran berkas PDF maksimal 10 MB.");
              e.target.value = "";
              return;
            }
            onError?.("");
            setFileName(f.name);
            onChange(await fileToDataUrl(f));
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

export default function DocForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: BerkasDocument;
  onSave: (doc: BerkasDocument) => void;
  onCancel: () => void;
}) {
  const { members, addMember, addDocument, updateDocument } = useStore();
  const [draft, setDraft] = useState<Draft>(
    initial
      ? {
          type: initial.type,
          customName: initial.customName ?? "",
          number: initial.number ?? "",
          ownerId: initial.ownerId,
          category: initial.category,
          issuedAt: initial.issuedAt ?? "",
          expiresAt: initial.expiresAt ?? "",
          lifetime: initial.lifetime,
          location: initial.location ?? "",
          notes: initial.notes ?? "",
          photoFront: initial.photoFront ?? "",
          photoBack: initial.photoBack ?? "",
        }
      : EMPTY,
  );
  const [newMemberName, setNewMemberName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const typesForCategory = useMemo(
    () => DOC_TYPES.filter((t) => t.category === draft.category),
    [draft.category],
  );

  function handleTypeChange(typeId: string) {
    const t = DOC_TYPES.find((x) => x.id === typeId);
    if (!t) return;
    setDraft((d) => ({
      ...d,
      type: typeId,
      category: t.category,
      lifetime: !t.hasExpiry ? d.lifetime : d.lifetime,
    }));
  }

  function handleCategoryChange(cat: CategoryId) {
    const first = DOC_TYPES.find((t) => t.category === cat);
    setDraft((d) => ({ ...d, category: cat, type: first ? first.id : "Lainnya" }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    let ownerId = draft.ownerId;
    if (ownerId === "__new__") {
      if (!newMemberName.trim()) {
        setError("Isi dulu nama anggota keluarga yang baru.");
        return;
      }
      try {
        ownerId = (await addMember(newMemberName)).id;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal menambah anggota keluarga.");
        return;
      }
    }
    if (!ownerId) {
      setError("Pilih dulu pemilik dokumen (anggota keluarga).");
      return;
    }
    if (draft.type === "Lainnya" && !draft.customName?.trim()) {
      setError("Isi dulu nama dokumennya (misal: Sertifikat Kursus Bahasa Inggris).");
      return;
    }
    if (!draft.lifetime && !draft.expiresAt) {
      setError("Isi tanggal habis, atau centang “Berlaku seumur hidup / tanpa tanggal habis”.");
      return;
    }
    const clean: Draft = {
      ...draft,
      ownerId,
      customName: draft.type === "Lainnya" ? draft.customName?.trim() : "",
      expiresAt: draft.lifetime ? "" : draft.expiresAt,
    };
    setSaving(true);
    try {
      if (initial) {
        await updateDocument(initial.id, clean);
        onSave({ ...initial, ...clean });
      } else {
        const saved = await addDocument(clean);
        onSave(saved);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan dokumen. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const inputCls =
    "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-category">
          Kategori
        </label>
        <select
          id="doc-category"
          className={inputCls}
          value={draft.category}
          onChange={(e) => handleCategoryChange(e.target.value as CategoryId)}
        >
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} — {c.hint}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-type">
          Jenis dokumen
        </label>
        <select
          id="doc-type"
          className={inputCls}
          value={draft.type}
          onChange={(e) => handleTypeChange(e.target.value)}
        >
          {typesForCategory.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
          {draft.type === "Lainnya" && !typesForCategory.some((t) => t.id === "Lainnya") ? (
            <option value="Lainnya">Lainnya — tulis sendiri</option>
          ) : null}
        </select>
      </div>

      {draft.type === "Lainnya" ? (
        <div>
          <label className="text-xs font-bold text-slate-600" htmlFor="doc-custom">
            Nama dokumen (tulis sendiri)
          </label>
          <input
            id="doc-custom"
            className={inputCls}
            value={draft.customName}
            onChange={(e) => set("customName", e.target.value)}
            placeholder="Contoh: Sertifikat Kursus Bahasa Inggris"
          />
        </div>
      ) : null}

      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-owner">
          Pemilik dokumen
        </label>
        <select
          id="doc-owner"
          className={inputCls}
          value={draft.ownerId}
          onChange={(e) => set("ownerId", e.target.value)}
        >
          <option value="">— Pilih anggota keluarga —</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {memberName(members, m.id)}
              {m.relation ? ` (${m.relation})` : ""}
            </option>
          ))}
          <option value="__new__">+ Anggota baru…</option>
        </select>
        {draft.ownerId === "__new__" ? (
          <input
            className={inputCls}
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Nama anggota baru, contoh: Taufiq Aziz"
          />
        ) : null}
        {members.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500">
            Belum ada anggota keluarga. Pilih “+ Anggota baru…” di atas, atau tambah dulu di tab
            Profil.
          </p>
        ) : null}
      </div>

      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-number">
          Nomor dokumen (opsional)
        </label>
        <input
          id="doc-number"
          className={inputCls}
          value={draft.number}
          onChange={(e) => set("number", e.target.value)}
          placeholder="Contoh: 3310xxxxxxxx4821"
          autoComplete="off"
        />
        <p className="mt-1 text-xs text-slate-500">
          Nomor hanya tampil tersensor di daftar, bisa ditampilkan penuh di detail.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-bold text-slate-600" htmlFor="doc-issued">
            Tanggal terbit
          </label>
          <input
            id="doc-issued"
            type="date"
            className={inputCls}
            value={draft.issuedAt}
            onChange={(e) => set("issuedAt", e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-600" htmlFor="doc-expires">
            Tanggal habis
          </label>
          <input
            id="doc-expires"
            type="date"
            className={inputCls}
            value={draft.expiresAt}
            disabled={draft.lifetime}
            onChange={(e) => set("expiresAt", e.target.value)}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={draft.lifetime}
          onChange={(e) => set("lifetime", e.target.checked)}
          className="h-4 w-4 accent-blue-600"
        />
        Berlaku seumur hidup / tanpa tanggal habis
      </label>

      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-location">
          Lokasi fisik dokumen
        </label>
        <input
          id="doc-location"
          className={inputCls}
          value={draft.location}
          onChange={(e) => set("location", e.target.value)}
          placeholder="Contoh: Lemari kamar, map hijau"
        />
      </div>

      <div>
        <label className="text-xs font-bold text-slate-600" htmlFor="doc-notes">
          Catatan (opsional)
        </label>
        <textarea
          id="doc-notes"
          className={inputCls}
          rows={2}
          value={draft.notes}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Contoh: Perpanjang di Satpas terdekat"
        />
      </div>

      <PhotoField
        label="Berkas / Foto depan (Gambar atau PDF)"
        value={draft.photoFront}
        onChange={(v) => set("photoFront", v)}
        onError={(msg) => setError(msg)}
      />
      <PhotoField
        label="Berkas / Foto belakang (Gambar atau PDF, opsional)"
        value={draft.photoBack}
        onChange={(v) => set("photoBack", v)}
        onError={(msg) => setError(msg)}
      />

      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>
      ) : null}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving ? "Menyimpan…" : initial ? "Simpan perubahan" : "Simpan dokumen"}
        </button>
      </div>
    </form>
  );
}
