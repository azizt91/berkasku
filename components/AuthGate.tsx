"use client";

// BerkasKu — gerbang auth: selama sesi dicek tampilkan "Memuat…",
// bila belum login tampilkan AuthScreen, bila sudah login tampilkan
// aplikasi + navigasi bawah seperti biasa.

import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import AuthScreen from "./AuthScreen";
import BottomNav from "./BottomNav";

export default function AuthGate({ children }: { children: ReactNode }) {
  const { user, authReady } = useStore();

  if (!authReady) {
    return (
      <main className="flex min-h-[70vh] flex-1 items-center justify-center pb-32">
        <p className="text-sm font-semibold text-slate-500">Memuat BerkasKu…</p>
      </main>
    );
  }

  if (!user) return <AuthScreen />;

  return (
    <>
      <main className="flex-1 pb-32">{children}</main>
      <BottomNav />
    </>
  );
}
