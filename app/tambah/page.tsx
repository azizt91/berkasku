"use client";

import { useRouter } from "next/navigation";
import DocForm from "@/components/DocForm";
import PageHeader from "@/components/PageHeader";

export default function Tambah() {
  const router = useRouter();
  return (
    <div>
      <PageHeader
        title="Tambah dokumen"
        subtitle="Simpan foto atau PDF & atur pengingat"
        action={
          <button
            type="button"
            onClick={() => router.push("/")}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-600"
          >
            Batal
          </button>
        }
      />
      <div className="px-4 pt-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <DocForm onSave={() => router.push("/")} onCancel={() => router.push("/")} />
        </div>
      </div>
    </div>
  );
}
