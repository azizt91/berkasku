"use client";

// BerkasKu — halaman masuk / daftar / lupa password (Supabase Auth).

import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import { SUPABASE_CONFIGURED } from "@/lib/supabase";

type AuthMode = "login" | "register" | "forgot";

export default function AuthScreen() {
  const { signIn, signUp, resetPasswordForEmail } = useStore();
  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!email.trim()) {
      setError("Isi dulu alamat email Anda.");
      return;
    }

    if (mode === "forgot") {
      setBusy(true);
      try {
        const { error: err } = await resetPasswordForEmail(email.trim());
        if (err) {
          setError(err);
        } else {
          setInfo(
            "Tautan reset password telah dikirim ke email Anda. Silakan cek kotak masuk (atau folder Spam), lalu klik tautannya.",
          );
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!password) {
      setError("Isi dulu password Anda.");
      return;
    }
    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (mode === "register" && password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok. Periksa kembali.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err } = await signIn(email.trim(), password);
        if (err) setError(err);
      } else {
        const { error: err, needsConfirmation } = await signUp(
          email.trim(),
          password,
          fullName.trim(),
        );
        if (err) {
          setError(err);
        } else if (needsConfirmation) {
          setInfo(
            "Pendaftaran berhasil! Cek email Anda untuk konfirmasi, lalu masuk dengan email dan password tadi.",
          );
          setMode("login");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

  return (
    <div className="px-4 pb-10 pt-7">
      {/* 1. BRANDING & HERO */}
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon"
          alt="BerkasKu"
          className="mx-auto h-16 w-16 rounded-2xl shadow-md shadow-blue-600/25"
        />
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">BerkasKu</h1>
        <p className="mt-1 text-sm text-slate-500">
          Brankas digital dokumen keluarga &amp; pengingat masa berlaku
        </p>
      </div>

      {/* 2. FITUR PILLS / TRUST BADGES */}
      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
          <span className="text-lg">📄</span>
          <p className="mt-1 text-[11px] font-extrabold text-slate-800">Foto &amp; PDF</p>
          <p className="text-[10px] text-slate-500">Simpan &amp; bagikan</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
          <span className="text-lg">⏰</span>
          <p className="mt-1 text-[11px] font-extrabold text-slate-800">Pengingat</p>
          <p className="text-[10px] text-slate-500">SIM, STNK, Paspor</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
          <span className="text-lg">🔒</span>
          <p className="mt-1 text-[11px] font-extrabold text-slate-800">Privasi Aman</p>
          <p className="text-[10px] text-slate-500">Khusus akun Anda</p>
        </div>
      </div>

      {/* 3. KARTU FORM AUTH */}
      <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        {/* Tab Switcher Masuk | Daftar */}
        {mode !== "forgot" ? (
          <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-xl py-2 text-xs font-extrabold transition ${
                mode === "login"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`rounded-xl py-2 text-xs font-extrabold transition ${
                mode === "register"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Daftar Akun Baru
            </button>
          </div>
        ) : (
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Lupa Password</h2>
              <p className="text-xs text-slate-500">
                Masukkan email akun Anda untuk menerima link reset password.
              </p>
            </div>
          </div>
        )}

        {!SUPABASE_CONFIGURED ? (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
            Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan
            NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" ? (
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="auth-name">
                Nama Anda <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Otomatis jadi anggota keluarga pertama"
                className={inputCls}
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="auth-email">
              Alamat Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className={inputCls}
            />
          </div>

          {mode !== "forgot" ? (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold text-slate-600" htmlFor="auth-password">
                  Password
                </label>
                {mode === "login" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-bold text-blue-600 hover:underline"
                  >
                    Lupa password?
                  </button>
                ) : null}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className={`${inputCls} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
                >
                  {showPassword ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>
          ) : null}

          {mode === "register" ? (
            <div>
              <label
                className="mb-1 block text-xs font-bold text-slate-600"
                htmlFor="auth-confirm-password"
              >
                Ulangi Password
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password di atas"
                  className={`${inputCls} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
                >
                  {showConfirmPassword ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              ⚠️ {error}
            </div>
          ) : null}

          {info ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700">
              ✓ {info}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {busy
              ? "Memproses…"
              : mode === "login"
                ? "Masuk ke BerkasKu"
                : mode === "register"
                  ? "Buat Akun Sekarang"
                  : "Kirim Link Reset Password"}
          </button>

          {mode === "forgot" ? (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700"
            >
              ← Kembali ke halaman Masuk
            </button>
          ) : null}
        </form>
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-400">
        BerkasKu v1.0 · Dilindungi Row-Level Security (RLS) · Hanya akun Anda yang dapat mengakses
        dokumen &amp; berkas Anda.
      </p>
    </div>
  );
}
