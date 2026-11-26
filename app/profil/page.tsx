"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { memberName, useStore } from "@/lib/store";
import { docDisplayName } from "@/lib/types";
import { docStatus, formatDate, statusLabel } from "@/lib/utils";

export default function Profil() {
  const {
    user,
    signOut,
    updatePassword,
    members,
    documents,
    addMember,
    updateMember,
    deleteMember,
    clearAll,
  } = useStore();

  // Tambah anggota keluarga
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [note, setNote] = useState("");

  // Edit & hapus anggota keluarga
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRelation, setEditRelation] = useState("");
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);

  // Ubah password & konfirmasi keluar
  const [showPassForm, setShowPassForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");
  const [passBusy, setPassBusy] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  // Hapus semua data
  const [confirmClear, setConfirmClear] = useState(false);

  // Statistik dokumen
  const activeCount = documents.filter((d) => {
    const s = docStatus(d);
    return s === "ok" || s === "lifetime";
  }).length;
  const attentionCount = documents.filter((d) => {
    const s = docStatus(d);
    return s === "expired" || s === "urgent" || s === "soon";
  }).length;
  const withFileCount = documents.filter((d) => Boolean(d.photoFront || d.photoBack)).length;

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

  async function handleSaveEditMember(id: string) {
    if (!editName.trim()) {
      setNote("Nama anggota keluarga tidak boleh kosong.");
      return;
    }
    try {
      await updateMember(id, editName, editRelation);
      setEditingMemberId(null);
      setNote("Data anggota keluarga diperbarui.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Gagal mengubah anggota.");
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPassErr("");
    setPassMsg("");
    if (newPassword.length < 6) {
      setPassErr("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr("Konfirmasi password tidak cocok.");
      return;
    }
    setPassBusy(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        setPassErr(error);
      } else {
        setPassMsg("Password berhasil diperbarui.");
        setNewPassword("");
        setConfirmPassword("");
        window.setTimeout(() => setShowPassForm(false), 1500);
      }
    } finally {
      setPassBusy(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      "Nama Dokumen",
      "Kategori",
      "Pemilik",
      "Nomor Dokumen",
      "Tanggal Terbit",
      "Tanggal Habis",
      "Status",
      "Lokasi Fisik",
      "Lampiran Berkas",
      "Catatan",
    ];
    const esc = (val: string) => `"${(val || "").replace(/"/g, '""')}"`;
    const rows = documents.map((d) => [
      esc(docDisplayName(d)),
      esc(d.category),
      esc(memberName(members, d.ownerId)),
      esc(d.number ?? ""),
      esc(d.issuedAt ? formatDate(d.issuedAt) : ""),
      esc(d.lifetime ? "Seumur hidup" : d.expiresAt ? formatDate(d.expiresAt) : ""),
      esc(statusLabel(d)),
      esc(d.location ?? ""),
      esc(d.photoFront || d.photoBack ? "Ada" : "Belum ada"),
      esc(d.notes ?? ""),
    ]);
    const csvContent = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-berkasku-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNote("Rekap daftar dokumen (CSV/Excel) berhasil diunduh.");
  }

  return (
    <div>
      <PageHeader
        title="Profil"
        subtitle="Kelola akun, keluarga & rekap dokumen"
        action={
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            ● Cloud
          </span>
        }
      />

      <div className="px-4 pt-4">
        {/* 1. KARTU AKUN & KEAMANAN */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Akun &amp; Keamanan</h2>
            <p className="mt-0.5 text-sm font-semibold text-blue-700">{user?.email ?? "—"}</p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            ● Tersinkron Cloud
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
          Seluruh dokumen dan berkas PDF/Foto tersimpan otomatis di akun Supabase Anda dan aman
          diakses dari perangkat mana saja.
        </p>

        {showPassForm ? (
          <form
            onSubmit={handleChangePassword}
            className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <p className="text-xs font-extrabold text-slate-800">Ubah Password Akun</p>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (min. 6 karakter)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
            />
            {passErr ? <p className="text-xs font-semibold text-red-600">{passErr}</p> : null}
            {passMsg ? <p className="text-xs font-semibold text-emerald-600">{passMsg}</p> : null}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowPassForm(false);
                  setPassErr("");
                  setPassMsg("");
                }}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={passBusy}
                className="flex-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {passBusy ? "Menyimpan…" : "Simpan Password"}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setShowPassForm((v) => !v);
              setPassErr("");
              setPassMsg("");
            }}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700"
          >
            🔒 Ubah Password
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirmSignOut) {
                void signOut();
              } else {
                setConfirmSignOut(true);
                window.setTimeout(() => setConfirmSignOut(false), 3500);
              }
            }}
            className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold ${
              confirmSignOut
                ? "bg-red-600 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {confirmSignOut ? "Ketuk lagi utk Keluar" : "Keluar Akun"}
          </button>
        </div>
      </section>

      {/* 2. RINGKASAN RUANG SIMPAN PRIBADI */}
      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">Ringkasan Dokumen</h2>
          {documents.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              📥 Unduh Rekap (Excel/CSV)
            </button>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 p-2.5">
            <p className="text-xl font-extrabold text-emerald-700">{activeCount}</p>
            <p className="text-[11px] font-bold text-emerald-800">Aktif / Aman</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-2.5">
            <p className="text-xl font-extrabold text-amber-700">{attentionCount}</p>
            <p className="text-[11px] font-bold text-amber-800">Perlu Diurus</p>
          </div>
          <div className="rounded-xl bg-blue-50 p-2.5">
            <p className="text-xl font-extrabold text-blue-700">
              {withFileCount}/{documents.length}
            </p>
            <p className="text-[11px] font-bold text-blue-800">Ada Berkas</p>
          </div>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
          Total <strong>{documents.length} dokumen</strong> untuk{" "}
          <strong>{members.length} anggota keluarga</strong>. Berkas tersimpan di Storage private
          yang hanya dapat diakses oleh akun Anda.
        </p>
      </section>

      {/* 3. ANGGOTA KELUARGA */}
      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-900">Anggota Keluarga</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Ketuk nama anggota untuk melihat semua dokumen miliknya.
        </p>

        {members.length === 0 ? (
          <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            Belum ada anggota keluarga. Tambahkan di bawah supaya setiap dokumen memiliki pemilik.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {members.map((m) => {
              const count = documents.filter((d) => d.ownerId === m.id).length;
              const isEditing = editingMemberId === m.id;
              const isConfirmDelete = confirmDeleteMemberId === m.id;

              if (isEditing) {
                return (
                  <li key={m.id} className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama anggota"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-blue-600"
                    />
                    <input
                      value={editRelation}
                      onChange={(e) => setEditRelation(e.target.value)}
                      placeholder="Hubungan (misal: Kepala Keluarga / Istri / Anak)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-blue-600"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMemberId(null)}
                        className="flex-1 rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEditMember(m.id)}
                        className="flex-1 rounded-lg bg-blue-600 py-1.5 text-xs font-bold text-white"
                      >
                        Simpan
                      </button>
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5"
                >
                  <Link
                    href={`/cari?owner=${encodeURIComponent(m.id)}`}
                    className="min-w-0 flex-1 hover:opacity-80"
                  >
                    <span className="block truncate text-sm font-bold text-slate-800">
                      {m.name}
                      {m.relation ? (
                        <span className="font-normal text-slate-500"> · {m.relation}</span>
                      ) : null}
                    </span>
                    <span className="block text-xs font-semibold text-blue-600">
                      Lihat {count} dokumen →
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMemberId(m.id);
                        setEditName(m.name);
                        setEditRelation(m.relation ?? "");
                        setConfirmDeleteMemberId(null);
                      }}
                      className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isConfirmDelete) {
                          void deleteMember(m.id);
                          setConfirmDeleteMemberId(null);
                        } else {
                          setConfirmDeleteMemberId(m.id);
                          window.setTimeout(
                            () =>
                              setConfirmDeleteMemberId((curr) => (curr === m.id ? null : curr)),
                            3500,
                          );
                        }
                      }}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        isConfirmDelete ? "bg-red-600 text-white" : "bg-red-50 text-red-700"
                      }`}
                    >
                      {isConfirmDelete ? "Yakin hapus?" : "Hapus"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama anggota baru"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
          />
          <input
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Hubungan (opsional), misal: Ayah / Ibu / Anak"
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
        {note ? <p className="mt-2 text-xs font-semibold text-emerald-600">{note}</p> : null}
      </section>

      {/* 4. ZONA BERBAHAYA */}
      <section className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4">
        <h2 className="text-sm font-extrabold text-red-800">Reset Akun</h2>
        <p className="mt-1 text-xs text-red-700">
          Menghapus seluruh dokumen, berkas foto/PDF di Storage, dan daftar anggota keluarga pada
          akun ini hingga bersih dari awal.
        </p>
        <button
          type="button"
          onClick={() => {
            if (confirmClear) {
              void clearAll().then(() => {
                setConfirmClear(false);
                setNote("Semua data berhasil dibersihkan.");
              });
            } else {
              setConfirmClear(true);
              window.setTimeout(() => setConfirmClear(false), 4000);
            }
          }}
          className="mt-3 w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white"
        >
          {confirmClear ? "Ketuk sekali lagi untuk mereset semua data" : "Hapus semua data"}
        </button>
      </section>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        BerkasKu v1.0 · Penyimpanan Dokumen Keluarga &amp; Pengingat Masa Berlaku
      </p>
      </div>
    </div>
  );
}
