"use client";

import type { BerkasDocument } from "@/lib/types";
import { countdownText, daysUntil, docStatus } from "@/lib/utils";

/** Cincin hitung mundur: penuh = masih lama, menipis saat mendekati habis. */
export default function CountdownRing({ doc, size = 64 }: { doc: BerkasDocument; size?: number }) {
  const status = docStatus(doc);
  const d = daysUntil(doc.expiresAt);
  const total = 365;
  const remain = d === null ? 1 : Math.max(0, Math.min(1, d / total));
  const r = 26;
  const c = 2 * Math.PI * r;
  const color =
    status === "expired"
      ? "#dc2626"
      : status === "urgent"
        ? "#ea580c"
        : status === "soon"
          ? "#ca8a04"
          : status === "lifetime"
            ? "#059669"
            : "#2563eb";
  const label =
    status === "lifetime" ? "Seumur hidup" : status === "expired" ? "Kadaluarsa" : countdownText(doc);

  return (
    <div className="flex shrink-0 flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="#e2e8f0" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - remain)}
          transform="rotate(-90 32 32)"
        />
        <text x="32" y="30" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0f172a">
          {status === "lifetime" ? "∞" : d === null ? "—" : d < 0 ? Math.abs(d) : d}
        </text>
        <text x="32" y="43" textAnchor="middle" fontSize="8.5" fill="#64748b">
          {status === "lifetime" ? "hidup" : d !== null && d < 0 ? "hari lalu" : "hari lagi"}
        </text>
      </svg>
      <span className="mt-1 text-center text-[10px] font-semibold leading-tight text-slate-500">
        {label}
      </span>
    </div>
  );
}
