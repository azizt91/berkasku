"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/store";

export default function Profil() {
  const { user, signOut, members, documents, settings, addMember, deleteMember, exportData, importData, clearAll } =
    useStore();
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [note, setNote] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleAddMember() {
    if (!name.trim()) {
      setNote("Isi dulu nama anggota keluarga.");
      return;
    }
    try {
      await addMember(name, relation);
      setName("");
      setRelation("");
      setNote(`Anggota “${name.trim()}” ditambahkan.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Gagal menambah anggota.");
    }
  }

  async function handleSignOut() {
    await signOut();
  }

  function handleExport() {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `berkasku-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNote("Backup (JSON) sudah diunduh.");
  }

  async function handleImport(file: File) {
    const text = await file.text();
    setNote((await importData(text)) ? "Data berhasil dipulihkan dari backup." : "File backup tidak valid.");
  }

  return (
    <div className="px-4 pt-5">
      <h1 className="text-2xl font-extrabold text-slate-900">Profil</h1>
      <p className="text-sm text-slate-500">Kelola anggota keluarga dan data BerkasKu Anda.</p>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-900">Akun</h2>
        <p className="mt-1 text-sm text-slate-600">Masuk sebagai {user?.email ?? "—"}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Data hanya bisa dilihat oleh akun ini, dan tersinkron di semua perangkat tempat Anda
          masuk.
        </p>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"
        >
          Keluar
        </button>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-900">Ruang simpan pribadi</h2>
        <p className="mt-1 text-sm text-slate-600">
          {documents.length} dokumen · {members.length} anggota keluarga
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Data tersimpan di akun Supabase Anda (bukan lagi di browser ini saja), dan foto
          tersimpan di Storage bucket &ldquo;berkas&rdquo; yang private. Setiap pengguna hanya
          bisa melihat datanya sendiri.
        </p>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-900">Anggota keluarga</h2>
        {members.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">
            Belum ada anggota. Tambah dulu supaya dokumen bisa diberi pemilik.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {members.map((m) => {
              const count = documents.filter((d) => d.ownerId === m.id).length;
              return (
                <li key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-sm font-bold text-slate-800">
                    {m.name}
                    {m.relation ? <span className="font-normal text-slate-500"> · {m.relation}</span> : null}
                    <span className="block text-xs font-normal text-slate-500">{count} dokumen</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteMember(m.id)}
                    className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"
                  >
                    Hapus
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3 space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama anggota, contoh: Taufiq Aziz"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
          />
          <input
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Hubungan (opsional), contoh: Ayah / Ibu / Anak"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={handleAddMember}
            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"
          >
            + Tambah anggota keluarga
          </button>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-900">Cadangan data</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Unduh backup JSON secara berkala dan simpan di tempat aman. Backup berisi semua dokumen
          (termasuk foto) dan anggota keluarga di akun Anda.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"
          >
            Unduh backup (JSON)
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"
          >
            Pulihkan backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = "";
            }}
          />
        </div>
        {note ? <p className="mt-2 text-xs font-semibold text-emerald-600">{note}</p> : null}
      </section>

      <section className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4">
        <h2 className="text-sm font-extrabold text-red-800">Zona berbahaya</h2>
        <p className="mt-1 text-xs text-red-700">
          Menghapus semua data akan menghilangkan seluruh dokumen, anggota, dan pengaturan di
          akun ini, termasuk foto di Storage. Pastikan sudah mengunduh backup dulu.
        </p>
        <button
          type="button"
          onClick={() => {
            if (confirmClear) {
              void clearAll().then(() => {
                setConfirmClear(false);
                setNote("Semua data sudah dihapus.");
              });
            } else {
              setConfirmClear(true);
            }
          }}
          className="mt-3 w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white"
        >
          {confirmClear ? "Ketuk lagi untuk hapus semua data" : "Hapus semua data"}
        </button>
      </section>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        BerkasKu v1.0 · Dibuat untuk pemakaian pribadi · Pengingat H-90, H-60, H-30, H-14, H-7,
        H-3, H-1, dan Hari H dapat diatur di tab Pengingat
      </p>
    </div>
  );
}
