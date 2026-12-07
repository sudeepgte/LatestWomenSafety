"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle2, Sparkles, X } from "lucide-react";

export function GlowModal({
  open,
  title,
  subtitle,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onClose?: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-[#0f172a]/50 p-4 backdrop-blur-[2px] transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="my-auto w-full max-w-lg min-w-0 rounded-3xl border border-[#fecdd3]/70 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] bg-gradient-to-r from-[#fff1f2]/70 to-white px-6 py-4 rounded-t-3xl">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-[#0f172a]">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-[#64748b]">{subtitle}</p> : null}
          </div>
          {onClose ? (
            <button
              type="button"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#e2e8f0] bg-white text-[#64748b] transition hover:border-[#fecdd3] hover:text-[#e11d48]"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="max-h-[72vh] overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function SuccessDialog({
  open,
  title,
  body,
  action,
  secondaryAction,
  onAction,
  onSecondary,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  action: string;
  secondaryAction?: string;
  onAction: () => void;
  onSecondary?: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-[#0f172a]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md rounded-3xl border border-[#fecdd3] bg-white p-7 text-center shadow-2xl">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-[#059669] ring-4 ring-emerald-50/70">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="mt-4 text-xl font-black text-[#0f172a]">{title}</h2>
        <div className="mt-2 text-sm text-[#334155]">{body}</div>
        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            className="w-full rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
            onClick={onAction}
          >
            {action}
          </button>
          {secondaryAction && onSecondary ? (
            <button
              type="button"
              className="w-full rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:bg-[#f8fafc]"
              onClick={onSecondary}
            >
              {secondaryAction}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="text-xs font-bold tracking-wide text-[#0f172a]">
        {label} {required ? <span className="text-[#f43f5e]">*</span> : null}
      </span>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <span role="alert" className="mt-1 block text-xs font-medium text-[#dc2626]">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-[#64748b]">{hint}</span>
      ) : null}
    </label>
  );
}

export function Kpi({
  label,
  value,
  hint,
  icon,
  href,
  accent = "rose",
}: {
  label: string;
  value: string;
  hint: string;
  icon?: React.ReactNode;
  href?: string;
  accent?: "rose" | "plum" | "emerald" | "champagne";
}) {
  const iconBg =
    accent === "plum"
      ? "bg-[#f5f0fa] text-[#581c47]"
      : accent === "emerald"
        ? "bg-emerald-50 text-[#059669]"
        : accent === "champagne"
          ? "bg-[#fffbf8] text-[#9a7335] border border-[#d4b483]/40"
          : "bg-[#fff1f2] text-[#e11d48]";

  const content = (
    <article className="group h-full min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-[#fecdd3] hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
        {icon ? <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${iconBg}`}>{icon}</div> : null}
      </div>
      <p className="mt-2 break-words text-2xl font-black tracking-tight text-[#0f172a]">{value}</p>
      <p className="mt-1 text-xs text-[#64748b]">{hint}</p>
    </article>
  );
  if (href) {
    return (
      <Link href={href} className="block h-full">
        {content}
      </Link>
    );
  }
  return content;
}

export function GlowPageHeader({
  eyebrow = "GLOW SPACE",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-gradient-to-br from-[#fff1f2]/80 via-white to-[#f5f0fa]/50 p-5 shadow-xs sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-gradient-to-br from-[#ffe4e6]/70 to-transparent"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-[#581c47] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
            {eyebrow}
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-[#0f172a] sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 max-w-2xl text-sm text-[#475569]">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}

export function EmptyNote({
  title,
  body,
  actionLabel,
  actionHref,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#fecdd3] bg-[#fffbf8] px-5 py-6 text-center text-sm">
      <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#e11d48]">
        <Sparkles className="h-4 w-4" />
      </div>
      <p className="mt-2.5 font-bold text-[#0f172a]">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-[#64748b]">{body}</p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="mt-3 inline-flex items-center rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]"
        >
          {actionLabel}
        </Link>
      ) : actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-3 inline-flex items-center rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function GlowStatusPill({ status }: { status: string }) {
  const s = status.toUpperCase();
  const cls =
    s === "APPROVED" || s === "CONFIRMED" || s === "COMPLETED" || s === "PAID" || s === "ACTIVE"
      ? "border-emerald-200 bg-emerald-50 text-[#059669]"
      : s === "PENDING" || s === "PENDING_REVIEW" || s === "PENDING_PAYMENT" || s === "CHANGES_REQUESTED" || s === "RESCHEDULED"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : s === "REJECTED" || s === "CANCELLED" || s === "SUSPENDED" || s === "FAILED"
          ? "border-rose-200 bg-rose-50 text-[#e11d48]"
          : "border-[#e2e8f0] bg-[#f8fafc] text-[#475569]";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}
