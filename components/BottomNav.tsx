"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { docStatus } from "@/lib/utils";

function HomeIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9 21v-6h6v6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function BellIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
      <path d="M13.7 20a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

function UserIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { documents } = useStore();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href);

  const urgentCount = documents.filter((d) => {
    const s = docStatus(d);
    return s === "expired" || s === "urgent";
  }).length;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"
      style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center justify-between rounded-full border border-slate-200 bg-white px-3 py-2 shadow-xl shadow-slate-900/10">
        <Link
          href="/"
          aria-label="Beranda"
          className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
            isActive("/") ? "bg-blue-50 text-blue-600" : "text-slate-400"
          }`}
        >
          <HomeIcon filled={!!isActive("/")} />
        </Link>
        <Link
          href="/cari"
          aria-label="Cari"
          className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
            isActive("/cari") ? "bg-blue-50 text-blue-600" : "text-slate-400"
          }`}
        >
          <SearchIcon />
        </Link>
        <Link
          href="/tambah"
          aria-label="Tambah dokumen"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40 transition active:scale-95"
        >
          <PlusIcon />
        </Link>
        <Link
          href="/pengingat"
          aria-label="Pengingat"
          className={`relative flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
            isActive("/pengingat") ? "bg-blue-50 text-blue-600" : "text-slate-400"
          }`}
        >
          <BellIcon filled={!!isActive("/pengingat")} />
          {urgentCount > 0 ? (
            <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white">
              {urgentCount > 9 ? "9+" : urgentCount}
            </span>
          ) : null}
        </Link>
        <Link
          href="/profil"
          aria-label="Profil"
          className={`flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95 ${
            isActive("/profil") ? "bg-blue-50 text-blue-600" : "text-slate-400"
          }`}
        >
          <UserIcon filled={!!isActive("/profil")} />
        </Link>
      </div>
    </nav>
  );
}
