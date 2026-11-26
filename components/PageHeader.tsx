"use client";

import type { ReactNode } from "react";

export default function PageHeader({
  title,
  subtitle,
  leading,
  action,
  stickyExtra,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  action?: ReactNode;
  stickyExtra?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-slate-100/85 backdrop-blur-md">
      <div className="flex min-h-[54px] items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {leading}
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold leading-tight text-slate-900">
              {title}
            </h1>
            {subtitle ? (
              <p className="truncate text-[11px] font-medium text-slate-500">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {stickyExtra ? <div className="px-4 pb-3">{stickyExtra}</div> : null}
    </header>
  );
}
