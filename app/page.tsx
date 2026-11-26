"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, docDisplayName } from "@/lib/types";
import { useStore } from "@/lib/store";
import { docStatus } from "@/lib/utils";
import DocCard from "@/components/DocCard";
import DocDetail from "@/components/DocDetail";
import DocForm from "@/components/DocForm";
import PageHeader from "@/components/PageHeader";
import type { BerkasDocument } from "@/lib/types";

const CATEGORY_ICONS: Record<string, string> = {
  Identitas: "🪪",
  Kendaraan: "🚗",
  Pendidikan: "🎓",
  Aset: "🏠",
  Keluarga: "👨‍👩‍👧",
  Karier: "💼",
  Lainnya: "📁",
};

export default function Beranda() {
  const { ready, documents, members, deleteDocument } = useStore();
  const [selected, setSelected] = useState<BerkasDocument | null>(null);
  const [editing, setEditing] = useState<BerkasDocument | null>(null);
  const [showForm, setShowForm] = useState(false);

  const sorted = useMemo(() => {
    const rank = (d: BerkasDocument) => {
      const s = docStatus(d);
      return s === "expired" ? 0 : s === "urgent" ? 1 : s === "soon" ? 2 : s === "ok" ? 3 : 4;
    };
    return [...documents].sort((a, b) => {
      const r = rank(a) - rank(b);
      if (r !== 0) return r;
      return (a.expiresAt || "9999") < (b.expiresAt || "9999") ? -1 : 1;
    });
  }, [documents]);

  const needAttention = documents.filter((d) => {
    const s = docStatus(d);
    return s === "expired" || s === "urgent" || s === "soon";
  });
  const expiredCount = documents.filter((d) => docStatus(d) === "expired").length;

  return (
    <div>
      <PageHeader
        title="BerkasKu"
        subtitle="Semua dokumen keluarga ada di sini"
        leading={
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-sm font-extrabold text-white shadow-sm">
            B
          </span>
        }
        action={
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm active:scale-95"
          >
            + Tambah
          </button>
        }
      />

      <div className="px-4 pt-4">
        <section className="rounded-3xl bg-blue-600 p-4 text-white">
        <p className="text-xs font-semibold text-blue-100">
          ● Tersimpan di akun Anda · Supabase
        </p>
        <h2 className="mt-2 text-xl font-extrabold leading-snug">
          Dokumen Anda Aman &amp; Tertata
        </h2>
        <p className="mt-1 text-sm text-blue-100">
          Foto dan berkas PDF dokumen tersimpan aman di akun Anda.
        </p>
        <Link
          href="/pengingat"
          className="mt-3 inline-block rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-blue-700"
        >
          Lihat pengingat →
        </Link>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3">
        <Link href="/pengingat" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-3xl font-extrabold text-red-600">{needAttention.length}</p>
          <p className="mt-1 text-sm font-bold text-slate-800">Perlu diurus</p>
          <p className="text-xs text-slate-500">
            {expiredCount > 0
              ? `${expiredCount} sudah kadaluarsa`
              : "SIM, STNK, dan lainnya yang mendekati habis"}
          </p>
        </Link>
        <Link href="/cari" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-3xl font-extrabold text-slate-900">{documents.length}</p>
          <p className="mt-1 text-sm font-bold text-slate-800">Total dokumen</p>
          <p className="text-xs text-slate-500">{members.length} anggota keluarga</p>
        </Link>
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-base font-extrabold text-slate-900">Kategori</h2>
          <Link href="/cari" className="text-xs font-bold text-blue-600">
            Semua dokumen →
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => {
            const count = documents.filter((d) => d.category === c.id).length;
            return (
              <Link
                key={c.id}
                href="/cari"
                className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm transition active:scale-[0.97]"
              >
                <span
                  className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl text-2xl"
                  style={{ backgroundColor: `${c.color}1a` }}
                >
                  {CATEGORY_ICONS[c.id]}
                </span>
                <span className="mt-1.5 block text-xs font-bold text-slate-800">{c.label}</span>
                <span className="block text-[11px] text-slate-500">{count} dokumen</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-base font-extrabold text-slate-900">Paling mendesak</h2>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="text-xs font-bold text-blue-600"
          >
            + Tambah dokumen
          </button>
        </div>
        {!ready ? (
          <p className="text-sm text-slate-500">Memuat…</p>
        ) : sorted.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
            <p className="text-sm font-bold text-slate-800">Belum ada dokumen</p>
            <p className="mt-1 text-xs text-slate-500">
              Tambah dokumen pertama Anda — KTP, SIM, STNK, Paklaring, atau Sertifikat.
            </p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="mt-3 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"
            >
              + Tambah dokumen pertama
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {sorted.slice(0, 6).map((d) => (
              <DocCard key={d.id} doc={d} onOpen={setSelected} />
            ))}
            {sorted.length > 6 ? (
              <Link
                href="/cari"
                className="block rounded-2xl border border-slate-200 bg-white p-3 text-center text-sm font-bold text-blue-600"
              >
                Lihat semua {sorted.length} dokumen →
              </Link>
            ) : null}
          </div>
        )}
        <p className="mt-4 text-center text-[11px] text-slate-400">
          BerkasKu v1.0 · data tersimpan di akun Supabase Anda
        </p>
      </section>
      </div>

      {showForm ? (
        <Modal onClose={() => setShowForm(false)} title="Tambah dokumen">
          <DocForm
            onSave={(doc) => {
              setShowForm(false);
              setSelected(doc);
            }}
            onCancel={() => setShowForm(false)}
          />
        </Modal>
      ) : null}

      {editing ? (
        <Modal onClose={() => setEditing(null)} title={`Ubah — ${docDisplayName(editing)}`}>
          <DocForm
            initial={editing}
            onSave={() => {
              setEditing(null);
              setSelected(null);
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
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

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-600"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
