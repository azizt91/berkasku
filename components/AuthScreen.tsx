"use client";

// BerkasKu — halaman masuk / daftar (Supabase Auth, email + password).
// Tampil saat belum ada sesi login. Setelah masuk, AuthGate menampilkan
// aplikasi seperti biasa. Daftar memakai email + password; bila proyek
// Supabase meminta konfirmasi email, pengguna diminta cek kotak masuk
// lalu masuk.

import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import { SUPABASE_CONFIGURED } from "@/lib/supabase";

export default function AuthScreen() {
  const { signIn, signUp } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!email.trim() || !password) {
      setError("Isi dulu email dan password Anda.");
      return;
    }
    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err } = await signIn(email.trim(), password);
        if (err) setError(err);
      } else {
        const { error: err, needsConfirmation } = await signUp(email.trim(), password);
        if (err) {
          setError(err);
        } else if (needsConfirmation) {
          setInfo(
            "Pendaftaran berhasil. Cek email Anda untuk konfirmasi, lalu masuk dengan email dan password tadi.",
          );
          setMode("login");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 pt-10">
      <p className="text-center text-sm text-slate-500">Semua berkas keluarga, satu tempat.</p>
      <h1 className="mt-1 text-center text-3xl font-extrabold text-slate-900">BerkasKu</h1>

      <section className="mt-6 rounded-3xl bg-blue-600 p-5 text-white">
        <h2 className="text-xl font-extrabold leading-snug">Dokumen Anda Aman &amp; Tertata</h2>
        <p className="mt-1 text-sm text-blue-100">
          Simpan KTP, SIM, STNK, Paklaring, dan Sertifikat, lalu diingatkan sebelum masa
          berlakunya habis. Data tersimpan di akun Anda dan tersinkron di semua perangkat.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <h2 className="text-base font-extrabold text-slate-900">
          {mode === "login" ? "Masuk ke BerkasKu" : "Daftar akun BerkasKu"}
        </h2>

        {!SUPABASE_CONFIGURED ? (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
            Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan
            NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local (lokal) atau di Environment Variables
            Vercel (deploy).
          </p>
        ) : null}

        <label className="mt-3 block text-xs font-bold text-slate-600" htmlFor="auth-email">
          Email
        </label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="contoh: nama@email.com"
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />

        <label className="mt-3 block text-xs font-bold text-slate-600" htmlFor="auth-password">
          Password
        </label>
        <input
          id="auth-password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimal 6 karakter"
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />

        {error ? (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}
        {info ? (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
            {info}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? "Memproses…" : mode === "login" ? "Masuk" : "Daftar"}
        </button>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
            setInfo("");
          }}
          className="mt-3 w-full text-center text-sm font-bold text-blue-600"
        >
          {mode === "login"
            ? "Belum punya akun? Daftar di sini"
            : "Sudah punya akun? Masuk di sini"}
        </button>
      </form>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        BerkasKu v1.0 · Data Anda hanya bisa dilihat oleh akun Anda sendiri
      </p>
    </div>
  );
}
