"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, docDisplayName, type CategoryId } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import DocCard from "@/components/DocCard";
import DocDetail from "@/components/DocDetail";
import DocForm from "@/components/DocForm";
import PageHeader from "@/components/PageHeader";
import type { BerkasDocument } from "@/lib/types";

export default function Cari() {
  const { documents, members, deleteDocument } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "Semua">("Semua");
  const [owner, setOwner] = useState<string>("Semua");
  const [selected, setSelected] = useState<BerkasDocument | null>(null);
  const [editing, setEditing] = useState<BerkasDocument | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ownerParam = params.get("owner");
    if (ownerParam) setOwner(ownerParam);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (category !== "Semua" && d.category !== category) return false;
      if (owner !== "Semua" && d.ownerId !== owner) return false;
      if (!q) return true;
      const hay = [
        docDisplayName(d),
        d.number ?? "",
        memberName(members, d.ownerId),
        d.location ?? "",
        d.notes ?? "",
        d.category,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [documents, members, query, category, owner]);

  return (
    <div>
      <PageHeader
        title="Cari dokumen"
        subtitle={`Menampilkan ${filtered.length} dari ${documents.length} dokumen`}
        action={
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
            {documents.length} total
          </span>
        }
        stickyExtra={
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, nomor, pemilik, lokasi…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        }
      />

      <div className="px-4 pt-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(["Semua", ...CATEGORIES.map((c) => c.id)] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c as CategoryId | "Semua")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
              category === c ? "bg-blue-600 text-white" : "bg-white text-slate-600 border border-slate-300"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-2">
        <label className="text-xs font-bold text-slate-600" htmlFor="filter-owner">
          Anggota keluarga
        </label>
        <select
          id="filter-owner"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none"
        >
          <option value="Semua">Semua anggota</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
            <p className="text-sm font-bold text-slate-800">Tidak ada dokumen yang cocok</p>
            <p className="mt-1 text-xs text-slate-500">
              Coba kata kunci atau filter lain, atau tambah dokumen baru.
            </p>
          </div>
        ) : (
          filtered.map((d) => <DocCard key={d.id} doc={d} onOpen={setSelected} />)
        )}
      </div>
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
