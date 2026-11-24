"use client";

import type { BerkasDocument } from "@/lib/types";
import { categoryOf, docDisplayName } from "@/lib/types";
import { memberName, useStore } from "@/lib/store";
import { docStatus, formatDate, isPdfUrl, statusLabel } from "@/lib/utils";
import CountdownRing from "./CountdownRing";

const STATUS_STYLE: Record<string, string> = {
  expired: "bg-red-100 text-red-700",
  urgent: "bg-orange-100 text-orange-700",
  soon: "bg-yellow-100 text-yellow-700",
  ok: "bg-green-100 text-green-700",
  lifetime: "bg-emerald-100 text-emerald-700",
};

export default function DocCard({
  doc,
  onOpen,
}: {
  doc: BerkasDocument;
  onOpen: (doc: BerkasDocument) => void;
}) {
  const { members } = useStore();
  const status = docStatus(doc);
  const cat = categoryOf(doc.category);
  return (
    <button
      type="button"
      onClick={() => onOpen(doc)}
      className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm active:bg-slate-50"
    >
      {doc.photoFront ? (
        isPdfUrl(doc.photoFront) ? (
          <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-red-100 text-red-700">
            <span className="text-xl leading-none">📄</span>
            <span className="mt-0.5 text-[10px] font-extrabold">PDF</span>
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={doc.photoFront}
            alt={docDisplayName(doc)}
            className="h-14 w-14 shrink-0 rounded-xl object-cover"
          />
        )
      ) : (
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-2xl"
          style={{ backgroundColor: `${cat.color}1a` }}
        >
          📄
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-slate-900">
          {docDisplayName(doc)}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {memberName(members, doc.ownerId)} · {cat.label}
        </span>
        <span
          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLE[status]}`}
        >
          {statusLabel(doc)}
          {!doc.lifetime && doc.expiresAt ? ` · ${formatDate(doc.expiresAt)}` : ""}
        </span>
      </span>
      <CountdownRing doc={doc} size={56} />
    </button>
  );
}
