"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw, X, type LucideIcon } from "lucide-react";

export function AdminOpsHeader({
  section,
  pageTitle,
  title,
  subtitle,
  actions,
}: {
  section: string;
  pageTitle: string;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
            <Link href="/admin/dashboard" className="hover:text-[var(--primary-button)] transition-colors">
              Admin Console
            </Link>
            <span>/</span>
            <span className="text-[var(--navy)]">{section}</span>
            <span>/</span>
            <span className="text-[var(--primary-button)]">{pageTitle}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">{title}</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-3xl">{subtitle}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
      </div>
    </div>
  );
}

export function RefreshActionButton({
  loading,
  onClick,
  label = "Refresh",
}: {
  loading: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)] transition-colors disabled:opacity-60"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[var(--primary-button)]" : ""}`} />
      <span>{loading ? "Syncing..." : label}</span>
    </button>
  );
}

export function StaleDataAlert({
  error,
  onRetry,
  onDismiss,
}: {
  error: { message: string; status?: number } | null;
  onRetry: () => void;
  onDismiss?: () => void;
}) {
  if (!error) return null;
  const isAuthExpired = error.status === 401;
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between shadow-2xs"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">
            {isAuthExpired ? "Session Authentication Required" : "Latest sync failed — displaying last loaded records"}
          </p>
          <p className="mt-0.5 text-amber-900">{error.message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {isAuthExpired ? (
          <Link
            href="/login"
            className="rounded-xl bg-[var(--primary-button)] px-3 py-1.5 font-bold text-white hover:bg-[var(--primary-button-hover)]"
          >
            Sign In Again
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl bg-[var(--navy)] px-3 py-1.5 font-bold text-white hover:bg-slate-800"
          >
            Retry
          </button>
        )}
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error banner"
            className="rounded-lg p-1 text-amber-800 hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function AdminKpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = "navy",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  accent?: "navy" | "rose" | "emerald" | "amber";
}) {
  const iconColors: Record<string, string> = {
    navy: "bg-slate-100 text-[var(--navy)]",
    rose: "bg-[var(--rose-soft)] text-[var(--primary-button)]",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-1.5 text-2xl font-black tracking-tight text-[var(--navy)] tabular-nums">{value}</p>
          {subtext ? <p className="mt-1 text-xs text-slate-500">{subtext}</p> : null}
        </div>
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconColors[accent]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

export type PillTone = "success" | "warning" | "error" | "info" | "neutral";

const TONE_CLASSES: Record<PillTone, string> = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  error: "bg-rose-50 text-rose-700 border-rose-200",
  info: "bg-sky-50 text-sky-700 border-sky-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

export function TonePill({ label, tone = "neutral" }: { label: string; tone?: PillTone }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      {label}
    </span>
  );
}

function buildVisiblePages(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, idx) => idx + 1);
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function AdminPaginationBar({
  page,
  pageSize,
  total,
  pageCount,
  loading = false,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const visiblePages = buildVisiblePages(page, pageCount);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-600 rounded-b-2xl">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Showing <strong className="text-[var(--navy)] tabular-nums">{from}</strong>–
          <strong className="text-[var(--navy)] tabular-nums">{to}</strong> of{" "}
          <strong className="text-[var(--navy)] tabular-nums">{total}</strong>
        </span>
        <label className="inline-flex items-center gap-1.5 font-medium text-slate-600">
          <span>Rows:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            disabled={loading}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[var(--navy)] disabled:opacity-60"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={loading || page <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[var(--navy)] hover:bg-slate-100 disabled:opacity-50"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>

        {visiblePages.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-1.5 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              disabled={loading}
              onClick={() => onPageChange(entry)}
              aria-current={entry === page ? "page" : undefined}
              className={`min-w-7 rounded-lg px-2 py-1 font-bold tabular-nums transition-colors ${
                entry === page
                  ? "bg-[var(--navy)] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(pageCount, page + 1))}
          disabled={loading || page >= pageCount}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[var(--navy)] hover:bg-slate-100 disabled:opacity-50"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function AdminDetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl border-l border-slate-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-[var(--navy)] truncate">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-slate-500 truncate">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[var(--navy)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">{children}</div>
      </div>
    </div>
  );
}
