"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  describeConflictStatus,
  describeLawyerConsultationStatus,
  describeLawyerVerificationStatus,
  describeLegalMatterStatus,
  LAWYER_PROFILE_SECTIONS,
  type LawyerVerificationReadiness,
} from "@/lib/lawyer-admin";
import { TonePill } from "@/components/admin/admin-ops-shared";
import { useToasts } from "@/components/ui/toast";

export function LawyerVerificationBadge({ status }: { status: string }) {
  const meta = describeLawyerVerificationStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function ConsultationStatusBadge({ status }: { status: string }) {
  const meta = describeLawyerConsultationStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function LegalMatterStatusBadge({ status }: { status: string }) {
  const meta = describeLegalMatterStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function ConflictStatusBadge({ status }: { status: string }) {
  const meta = describeConflictStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function LawyerAvatarChip({
  name,
  avatarFileId,
  isDemo,
  subtitle,
}: {
  name: string;
  avatarFileId?: string | null;
  isDemo?: boolean;
  subtitle?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanName = name.replace(/^adv\.?\s+/i, "").trim() || name;
  const initials = cleanName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-3 min-w-0">
      {avatarFileId && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/files/${avatarFileId}`}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
        />
      ) : (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-xs font-black text-[var(--primary-button)]">
          {initials || "AV"}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-[var(--navy)] truncate">{name}</span>
          {isDemo ? (
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Demo
            </span>
          ) : null}
        </div>
        {subtitle ? <p className="text-xs text-slate-500 truncate">{subtitle}</p> : null}
      </div>
    </div>
  );
}

export function LawyerReadinessMeter({ readiness }: { readiness: LawyerVerificationReadiness }) {
  return (
    <div className="space-y-1 w-[156px] max-w-[156px]">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className={readiness.complete ? "text-emerald-700" : "text-amber-700"}>
          {readiness.declarationSummary.affirmedCount}/{readiness.declarationSummary.totalCount} Decl · {readiness.documentsCount} Doc{readiness.documentsCount === 1 ? "" : "s"}
        </span>
        <span className="text-slate-500 tabular-nums">{readiness.completenessPercent}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            readiness.canApprove
              ? "bg-emerald-500"
              : readiness.complete
                ? "bg-amber-500"
                : "bg-rose-400"
          }`}
          style={{ width: `${Math.max(8, readiness.completenessPercent)}%` }}
        />
      </div>
      {!readiness.complete ? (
        <p
          className="text-[10px] font-semibold text-rose-600 truncate"
          title={readiness.missing[0] || "Missing mandatory details"}
        >
          {readiness.missing[0] || "Missing mandatory details"}
        </p>
      ) : !readiness.hasUploadedDocuments ? (
        <p className="text-[10px] font-semibold text-amber-700">0 PDF certs attached</p>
      ) : null}
    </div>
  );
}

export function LawyerEmptyState({
  title,
  description,
  icon = "scale",
  primaryAction,
  secondaryAction,
}: {
  title: string;
  description: string;
  icon?: "scale" | "search" | "shield" | "briefcase";
  primaryAction?: { label: string; href?: string; onClick?: () => void };
  secondaryAction?: { label: string; href?: string; onClick?: () => void };
}) {
  const Icon =
    icon === "shield"
      ? ShieldCheck
      : icon === "briefcase"
        ? Briefcase
        : icon === "search"
          ? Search
          : Scale;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-3.5 text-base font-bold text-[var(--navy)]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>
      {(primaryAction || secondaryAction) ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryAction?.onClick ? (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              {primaryAction.label}
            </button>
          ) : primaryAction?.href ? (
            <Link
              href={primaryAction.href}
              className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
            >
              {primaryAction.label}
            </Link>
          ) : null}
          {secondaryAction?.onClick ? (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {secondaryAction.label}
            </button>
          ) : secondaryAction?.href ? (
            <Link
              href={secondaryAction.href}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {secondaryAction.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export type LawyerDecisionKind =
  | "APPROVE"
  | "CHANGES"
  | "REJECT"
  | "SUSPEND"
  | "REOPEN_REVIEW"
  | "REACTIVATE";

export interface LawyerDecisionTarget {
  kind: LawyerDecisionKind;
  requestId: string;
  userId: string;
  name: string;
  barCouncilId?: string;
  readiness?: LawyerVerificationReadiness;
}

const DECISION_META: Record<
  LawyerDecisionKind,
  {
    title: string;
    subtitle: string;
    apiDecision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED" | "REOPEN_REVIEW" | "REACTIVATE";
    confirmLabel: string;
    reasonRequired: boolean;
    reasonLabel: string;
    reasonPlaceholder: string;
    tone: "emerald" | "blue" | "rose" | "navy";
  }
> = {
  APPROVE: {
    title: "Verify & Publish Advocate Listing",
    subtitle:
      "Approving unlocks the Advocate Dashboard, appointment booking slots, and public visibility on the Women Lawyers directory.",
    apiDecision: "APPROVED",
    confirmLabel: "Approve Advocate",
    reasonRequired: false,
    reasonLabel: "Optional Verification Audit Note",
    reasonPlaceholder: "Optional: Bar Council verification note...",
    tone: "emerald",
  },
  CHANGES: {
    title: "Request Bar Council / Profile Corrections",
    subtitle:
      "Specify exact profile corrections or missing statutory declarations/documents. An immediate branded email notification will be dispatched.",
    apiDecision: "CHANGES_REQUESTED",
    confirmLabel: "Send Change Request",
    reasonRequired: true,
    reasonLabel: "Correction Instructions for Advocate",
    reasonPlaceholder: "Specify missing Bar Council details, statutory declarations, or chamber address corrections...",
    tone: "blue",
  },
  REJECT: {
    title: "Reject Advocate Application",
    subtitle:
      "Rejecting declines public advocate listing until formally reopened for resubmission. Provide a clear compliance justification.",
    apiDecision: "REJECTED",
    confirmLabel: "Confirm Rejection",
    reasonRequired: true,
    reasonLabel: "Rejection Reason (Mandatory)",
    reasonPlaceholder: "State exact Bar Council / eligibility discrepancy or compliance issue...",
    tone: "rose",
  },
  SUSPEND: {
    title: "Suspend Verified Advocate Listing",
    subtitle:
      "Suspending removes marketplace visibility and freezes active portal access immediately while preserving all legal matters and ledger records.",
    apiDecision: "SUSPENDED",
    confirmLabel: "Suspend Advocate",
    reasonRequired: true,
    reasonLabel: "Suspension Justification (Mandatory)",
    reasonPlaceholder: "Provide formal administrative or disciplinary reason...",
    tone: "rose",
  },
  REOPEN_REVIEW: {
    title: "Reopen Advocate Application for Resubmission",
    subtitle:
      "Moves a rejected or incomplete application to Changes Requested so the advocate can update credentials and resubmit for fresh review.",
    apiDecision: "REOPEN_REVIEW",
    confirmLabel: "Reopen for Updates",
    reasonRequired: true,
    reasonLabel: "Reopen Explanation (Mandatory)",
    reasonPlaceholder: "Explain what credentials must be updated upon resubmission...",
    tone: "blue",
  },
  REACTIVATE: {
    title: "Reactivate Suspended Advocate Account",
    subtitle:
      "Restores active status and public directory eligibility after confirming credentials remain compliant.",
    apiDecision: "REACTIVATE",
    confirmLabel: "Confirm Reactivation",
    reasonRequired: true,
    reasonLabel: "Reactivation Audit Reason (Mandatory)",
    reasonPlaceholder: "Document compliance clearance supporting reinstatement...",
    tone: "emerald",
  },
};

export function LawyerDecisionModal({
  target,
  onClose,
  onSuccess,
}: {
  target: LawyerDecisionTarget | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { push } = useToasts();
  const [reason, setReason] = useState("");
  const [sections, setSections] = useState<string[]>([]);
  const [confirmNoDocs, setConfirmNoDocs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!target) return;
    setReason("");
    setSections([]);
    setConfirmNoDocs(false);
    setFormError(null);
    setSubmitting(false);
    const t = setTimeout(() => textareaRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [target, onClose, submitting]);

  if (!target) return null;

  const meta = DECISION_META[target.kind];
  const needsSections = target.kind === "CHANGES" || target.kind === "REOPEN_REVIEW";
  const isApproveBlocked =
    (target.kind === "APPROVE" || target.kind === "REACTIVATE") &&
    target.readiness &&
    !target.readiness.complete;
  const needsNoDocAck =
    target.kind === "APPROVE" &&
    target.readiness &&
    target.readiness.complete &&
    !target.readiness.hasUploadedDocuments;

  function toggleSection(label: string) {
    setSections((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));
  }

  async function submitDecision() {
    if (!target) return;
    setFormError(null);

    const trimmed = reason.trim();
    if (meta.reasonRequired && trimmed.length < 5) {
      setFormError("Enter a clear administrative explanation (at least 5 non-whitespace characters).");
      return;
    }
    if (needsNoDocAck && !confirmNoDocs) {
      setFormError("Acknowledge manual Bar Council Registry verification before approving without attached certificate PDFs.");
      return;
    }

    setSubmitting(true);
    try {
      await api(`/api/admin/lawyers/verifications/${target.requestId}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision: meta.apiDecision,
          reason: trimmed || undefined,
          sections: needsSections && sections.length > 0 ? sections : undefined,
        }),
      });
      push(`Updated ${target.name} verification status.`, "ok");
      onSuccess();
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not complete decision.";
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lawyer-decision-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
          <div className="min-w-0">
            <h2 id="lawyer-decision-modal-title" className="text-base font-black text-[var(--navy)]">
              {meta.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 truncate">
              Advocate: <span className="font-semibold text-[var(--navy)]">{target.name}</span>
              {target.barCouncilId ? ` · Bar ID: ${target.barCouncilId}` : ""}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[var(--navy)] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">{meta.subtitle}</p>

          {target.kind === "SUSPEND" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
                Client Continuity & Legal Privilege Safeguard
              </p>
              <p>
                Suspending hides directory visibility and disables new bookings while preserving active confidential legal matters and historical settlement records.
              </p>
            </div>
          ) : null}

          {isApproveBlocked && target.readiness?.approvalBlockedReason ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <XCircle className="h-4 w-4 shrink-0" />
                Mandatory Profile Gate
              </p>
              <p>{target.readiness.approvalBlockedReason}</p>
            </div>
          ) : null}

          {needsNoDocAck ? (
            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmNoDocs}
                onChange={(e) => setConfirmNoDocs(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary-button)] shrink-0"
              />
              <span className="leading-relaxed">
                <strong className="block">0 uploaded PDF certificates on file</strong>
                I confirm Bar Council enrollment <span className="font-mono font-bold">{target.barCouncilId || "ID"}</span> was verified manually against State Bar Council records.
              </span>
            </label>
          ) : null}

          {needsSections ? (
            <div className="space-y-2">
              <span className="block font-bold text-[var(--navy)]">Target Sections Requiring Update (Optional)</span>
              <div className="grid gap-1.5 sm:grid-cols-2 max-h-36 overflow-y-auto pr-1">
                {LAWYER_PROFILE_SECTIONS.map((sec) => {
                  const selected = sections.includes(sec.label);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => toggleSection(sec.label)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                        selected
                          ? "border-blue-400 bg-blue-50 text-blue-900"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {selected ? "✓ " : ""}
                      {sec.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <label htmlFor="lawyer-decision-reason" className="block font-bold text-[var(--navy)]">
              {meta.reasonLabel} {meta.reasonRequired ? <span className="text-[var(--primary-button)]">*</span> : null}
            </label>
            <textarea
              ref={textareaRef}
              id="lawyer-decision-reason"
              rows={3}
              maxLength={600}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={meta.reasonPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[var(--navy)]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>{meta.reasonRequired ? "Minimum 5 characters (whitespace ignored)" : "Recorded in immutable audit history"}</span>
              <span>{reason.trim().length}/600</span>
            </div>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              <AlertTriangle className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
              {formError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              key="lawyer-modal-cancel"
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              key={`lawyer-modal-confirm-${target.kind}`}
              type="button"
              disabled={submitting || Boolean(isApproveBlocked)}
              onClick={() => void submitDecision()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                meta.tone === "emerald"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : meta.tone === "blue"
                    ? "bg-blue-600 hover:bg-blue-700"
                    : meta.tone === "rose"
                      ? "bg-[var(--primary-button)] hover:bg-[var(--primary-button-hover)]"
                      : "bg-[var(--navy)] hover:bg-slate-800"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {submitting ? "Submitting..." : meta.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
