"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

function HomeIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9 21v-6h6v6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function BellIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
      <path d="M13.7 20a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

function UserIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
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

const ITEMS: { href: string; label: string; icon: (active: boolean) => ReactNode }[] = [
  { href: "/", label: "Beranda", icon: (a) => <HomeIcon filled={a} /> },
  { href: "/cari", label: "Cari", icon: () => <SearchIcon /> },
  { href: "/pengingat", label: "Pengingat", icon: (a) => <BellIcon filled={a} /> },
  { href: "/profil", label: "Profil", icon: (a) => <UserIcon filled={a} /> },
];

export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="relative grid grid-cols-5 px-1 pt-1">
        {ITEMS.slice(0, 2).map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2 text-[11px] font-bold ${
                active ? "text-blue-600" : "text-slate-400"
              }`}
            >
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-full ${
                  active ? "bg-blue-50 text-blue-600" : "text-slate-400"
                }`}
              >
                {item.icon(!!active)}
              </span>
              {item.label}
            </Link>
          );
        })}
        <span aria-hidden className="block" />
        {ITEMS.slice(2).map((item) => {
          const active = pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 py-2 text-[11px] font-bold ${
                active ? "text-blue-600" : "text-slate-400"
              }`}
            >
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-full ${
                  active ? "bg-blue-50 text-blue-600" : "text-slate-400"
                }`}
              >
                {item.icon(!!active)}
              </span>
              {item.label}
            </Link>
          );
        })}
        <Link
          href="/tambah"
          aria-label="Tambah dokumen"
          className="absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/40 ring-4 ring-white transition active:scale-95"
        >
          <PlusIcon />
        </Link>
      </div>
    </nav>
  );
}
