"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, ShieldAlert, X, XCircle } from "lucide-react";
import { TonePill } from "@/components/admin/admin-ops-shared";

export function GlowAdminHeader({
  section,
  title,
  description,
  badge,
  actions,
}: {
  section: string;
  title: string;
  description: string;
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white px-5 py-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#64748b]">
            <Link href="/admin" className="hover:text-[#0f172a]">
              Admin Console
            </Link>
            <ChevronRight className="h-3 w-3 text-[#94a3b8]" />
            <Link href="/admin/glow-overview" className="hover:text-[#0f172a]">
              Glow Space
            </Link>
            <ChevronRight className="h-3 w-3 text-[#94a3b8]" />
            <span className="font-bold text-[#e11d48]">{section}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl">{title}</h1>
            {badge}
          </div>
          <p className="text-xs text-[#64748b] sm:text-sm">{description}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

const ACCENT_STYLES: Record<"rose" | "emerald" | "amber" | "blue" | "slate" | "navy", string> = {
  rose: "bg-[#fff1f2] text-[#e11d48] border-[#fecdd3]",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  blue: "bg-sky-50 text-sky-700 border-sky-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  navy: "bg-slate-100 text-[#0f172a] border-slate-200",
};

export function GlowKpiCard({
  label,
  value,
  hint,
  icon,
  accent = "rose",
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
  accent?: keyof typeof ACCENT_STYLES;
  href?: string;
}) {
  const inner = (
    <div className="group rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#fecdd3] hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">{label}</p>
          <p className="mt-1.5 text-2xl font-black tracking-tight text-[#0f172a]">{value}</p>
          {hint ? <p className="mt-1 truncate text-xs text-[#64748b]">{hint}</p> : null}
        </div>
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${ACCENT_STYLES[accent]}`}>
          {icon}
        </span>
      </div>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function GlowVerificationBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: "success" | "warning" | "error" | "info" | "neutral" }> = {
    APPROVED: { label: "Verified", tone: "success" },
    PENDING_REVIEW: { label: "Pending Review", tone: "warning" },
    CHANGES_REQUESTED: { label: "Changes Requested", tone: "warning" },
    REJECTED: { label: "Rejected", tone: "error" },
    SUSPENDED: { label: "Suspended", tone: "error" },
    DRAFT: { label: "Draft", tone: "neutral" },
    INCOMPLETE: { label: "Incomplete", tone: "neutral" },
  };
  const meta = map[status] || { label: status.replaceAll("_", " "), tone: "neutral" as const };
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function GlowBookingBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: "success" | "warning" | "error" | "info" | "neutral" }> = {
    CONFIRMED: { label: "Confirmed", tone: "success" },
    COMPLETED: { label: "Completed", tone: "info" },
    PENDING: { label: "Pending", tone: "warning" },
    CANCELLED: { label: "Cancelled", tone: "error" },
  };
  const meta = map[status] || { label: status, tone: "neutral" as const };
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function GlowPaymentBadge({ status }: { status?: string | null }) {
  if (!status) return <TonePill label="Unpaid" tone="neutral" />;
  const map: Record<string, { label: string; tone: "success" | "warning" | "error" | "info" | "neutral" }> = {
    PAID: { label: "Paid", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    CREATED: { label: "Initiated", tone: "warning" },
    FAILED: { label: "Failed", tone: "error" },
    REFUNDED: { label: "Refunded", tone: "neutral" },
  };
  const meta = map[status] || { label: status, tone: "neutral" as const };
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function GlowProviderAvatar({
  salonName,
  ownerName,
  providerType,
  photoFileId,
  isDemo,
}: {
  salonName: string;
  ownerName?: string;
  providerType?: string;
  photoFileId?: string | null;
  isDemo?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = salonName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-w-0 items-center gap-3">
      {photoFileId && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/files/${photoFileId}`}
          alt={salonName}
          onError={() => setImgFailed(true)}
          className="h-10 w-10 shrink-0 rounded-xl border border-[#e2e8f0] object-cover"
        />
      ) : (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#fecdd3] bg-[#fff1f2] text-xs font-black text-[#e11d48]">
          {initials || "GS"}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-bold text-[#0f172a]">{salonName}</span>
          {isDemo ? (
            <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Demo
            </span>
          ) : null}
          {providerType ? (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                providerType === "INDEPENDENT"
                  ? "bg-slate-100 text-[#0f172a] border border-[#e2e8f0]"
                  : "bg-[#fff1f2] text-[#e11d48] border border-[#fecdd3]"
              }`}
            >
              {providerType === "INDEPENDENT" ? "Stylist" : "Salon"}
            </span>
          ) : null}
        </div>
        {ownerName ? <p className="truncate text-xs text-[#64748b]">{ownerName}</p> : null}
      </div>
    </div>
  );
}

export function GlowEmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#fecdd3] bg-[#fff1f2] text-[#e11d48]">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-extrabold text-[#0f172a]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#64748b] sm:text-sm">{description}</p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#e11d48]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function GlowConfirmDialog({
  open,
  title,
  description,
  tone,
  confirmLabel,
  requireNote,
  note,
  onNoteChange,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  tone: "emerald" | "amber" | "rose";
  confirmLabel: string;
  requireNote?: boolean;
  note: string;
  onNoteChange: (v: string) => void;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const Icon = tone === "emerald" ? CheckCircle2 : tone === "amber" ? AlertTriangle : tone === "rose" ? ShieldAlert : XCircle;
  const btnCls =
    tone === "emerald"
      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
      : tone === "amber"
        ? "bg-amber-600 hover:bg-amber-700 text-white"
        : "bg-rose-600 hover:bg-rose-700 text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                tone === "emerald"
                  ? "bg-emerald-50 text-emerald-700"
                  : tone === "amber"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-rose-50 text-rose-700"
              }`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-black text-[#0f172a]">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748b]">{description}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#64748b] hover:bg-slate-100" aria-label="Close dialog">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-1.5">
          <label className="block text-xs font-bold text-[#334155]">
            Administrative Note / Reason {requireNote ? <span className="text-[#f43f5e]">*</span> : "(Optional)"}
          </label>
          <textarea
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            rows={3}
            placeholder={
              requireNote
                ? "Provide a clear, actionable reason for the provider and audit log (min 5 characters)..."
                : "Optional internal or provider-facing note..."
            }
            className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm text-[#0f172a] focus:border-[#f43f5e] focus:bg-white focus:outline-none"
          />
          {error ? <p className="text-xs font-semibold text-rose-600">{error}</p> : null}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#334155] hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${btnCls}`}
          >
            {busy ? "Processing…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
