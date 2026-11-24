"use client";

// BerkasKu — gerbang auth: selama sesi dicek tampilkan "Memuat…",
// bila belum login tampilkan AuthScreen, bila sudah login tampilkan
// aplikasi + navigasi bawah seperti biasa (plus modal Buat Password Baru
// apabila pengguna baru saja mengklik link Reset Password dari email).

import { useState, type FormEvent, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import AuthScreen from "./AuthScreen";
import BottomNav from "./BottomNav";

export default function AuthGate({ children }: { children: ReactNode }) {
  const { user, authReady, passwordRecoveryMode, clearPasswordRecoveryMode, updatePassword } =
    useStore();
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  if (!authReady) {
    return (
      <main className="flex min-h-[70vh] flex-1 items-center justify-center pb-32">
        <p className="text-sm font-semibold text-slate-500">Memuat BerkasKu…</p>
      </main>
    );
  }

  if (!user) return <AuthScreen />;

  async function handleSaveRecoveryPassword(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (newPass.length < 6) {
      setErr("Password baru minimal 6 karakter.");
      return;
    }
    if (newPass !== confirmPass) {
      setErr("Konfirmasi password tidak cocok.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await updatePassword(newPass);
      if (error) {
        setErr(error);
      } else {
        setMsg("Password baru berhasil disimpan!");
        setNewPass("");
        setConfirmPass("");
        window.setTimeout(() => {
          clearPasswordRecoveryMode();
          setMsg("");
        }, 1200);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <main className="flex-1 pb-32">{children}</main>
      <BottomNav />

      {passwordRecoveryMode ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveRecoveryPassword}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl"
          >
            <h2 className="text-lg font-extrabold text-slate-900">Buat Password Baru</h2>
            <p className="mt-1 text-xs text-slate-500">
              Silakan masukkan password baru untuk akun <strong>{user.email}</strong>.
            </p>
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Password baru (min. 6 karakter)"
              className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            />
            <input
              type="password"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Ulangi password baru"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
            />
            {err ? (
              <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {err}
              </p>
            ) : null}
            {msg ? (
              <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                {msg}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={clearPasswordRecoveryMode}
                className="flex-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                {busy ? "Menyimpan…" : "Simpan Password"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
