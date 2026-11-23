"use client";

import { useRouter } from "next/navigation";
import DocForm from "@/components/DocForm";

export default function Tambah() {
  const router = useRouter();
  return (
    <div className="px-4 pt-5">
      <h1 className="text-2xl font-extrabold text-slate-900">Tambah dokumen</h1>
      <p className="text-sm text-slate-500">
        Foto dokumen, isi tanggal habisnya, dan BerkasKu akan mengingatkan sebelum habis.
      </p>
      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <DocForm onSave={() => router.push("/")} onCancel={() => router.push("/")} />
      </div>
    </div>
  );
}
