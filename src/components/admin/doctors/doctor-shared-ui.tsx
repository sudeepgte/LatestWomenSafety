"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  DOCTOR_PROFILE_SECTIONS,
  describeAppointmentStatus,
  describeDoctorVerificationStatus,
  type DoctorReadinessAssessment,
} from "@/lib/doctor-admin";
import { TonePill } from "@/components/admin/admin-ops-shared";
import { useToasts } from "@/components/ui/toast";

export function DoctorVerificationBadge({ status }: { status: string }) {
  const meta = describeDoctorVerificationStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function AppointmentStatusBadge({ status }: { status: string }) {
  const meta = describeAppointmentStatus(status);
  return <TonePill label={meta.label} tone={meta.tone} />;
}

export function DoctorAvatarChip({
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
  const cleanName = name.replace(/^dr\.?\s+/i, "").trim() || name;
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
          {initials || "DR"}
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

export function DoctorReadinessBadge({ readiness }: { readiness: DoctorReadinessAssessment }) {
  return (
    <div className="space-y-1 min-w-[128px]">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className={readiness.hasAllRequiredDocs ? "text-emerald-700" : "text-amber-700"}>
          {readiness.uploadedDocCount} / {readiness.requiredDocCount} Docs
        </span>
        <span className="text-slate-500 tabular-nums">{readiness.percent}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            readiness.canApprove
              ? "bg-emerald-500"
              : readiness.hasUploadedDocuments
                ? "bg-amber-500"
                : "bg-rose-400"
          }`}
          style={{ width: `${Math.max(8, readiness.percent)}%` }}
        />
      </div>
      {!readiness.hasUploadedDocuments ? (
        <p className="text-[10px] font-semibold text-rose-600">Missing mandatory documents</p>
      ) : null}
    </div>
  );
}

export function DoctorEmptyState({
  title,
  description,
  icon = "stethoscope",
  primaryAction,
  secondaryAction,
}: {
  title: string;
  description: string;
  icon?: "stethoscope" | "search" | "shield" | "sparkles";
  primaryAction?: { label: string; href?: string; onClick?: () => void };
  secondaryAction?: { label: string; href?: string; onClick?: () => void };
}) {
  const Icon =
    icon === "shield"
      ? ShieldCheck
      : icon === "sparkles"
        ? Sparkles
        : icon === "search"
          ? AlertTriangle
          : Stethoscope;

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

export interface PreviewDocPayload {
  fileId: string;
  fileName: string;
  mimeType: string;
  isPdf: boolean;
  isImage: boolean;
  kind?: string;
}

export function DoctorDocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: PreviewDocPayload | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!doc) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, onClose]);

  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${doc.fileName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex flex-col w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-4 w-4 text-[var(--primary-button)] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--navy)] truncate">{doc.fileName}</p>
              {doc.kind ? (
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {doc.kind.replaceAll("_", " ")} · Authenticated Private Storage
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/api/files/${doc.fileId}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Open
            </a>
            <a
              href={`/api/files/${doc.fileId}`}
              download={doc.fileName}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[var(--navy)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100">
          {doc.isPdf ? (
            <iframe
              src={`/api/files/${doc.fileId}`}
              className="w-full h-[70vh] rounded-xl border border-slate-300 bg-white"
              title={`PDF Preview: ${doc.fileName}`}
            />
          ) : doc.isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/files/${doc.fileId}`}
              alt={doc.fileName}
              className="max-h-[70vh] max-w-full rounded-xl object-contain shadow-md bg-white"
            />
          ) : (
            <div className="rounded-xl bg-white p-8 text-center text-xs text-slate-500 space-y-2 border border-slate-200">
              <p className="font-semibold text-[var(--navy)]">Inline preview unavailable for {doc.mimeType}</p>
              <p>Use the Open or Download button above to inspect this file securely.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export type DoctorDecisionKind =
  | "APPROVE"
  | "REQUEST_CHANGES"
  | "REJECT"
  | "SUSPEND"
  | "REACTIVATE"
  | "REOPEN";

export interface DoctorDecisionTarget {
  requestId: string;
  doctorName: string;
  specialization?: string;
  readiness?: DoctorReadinessAssessment;
  kind: DoctorDecisionKind;
}

const MODAL_META: Record<
  DoctorDecisionKind,
  {
    apiDecision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED";
    title: string;
    subtitle: string;
    reasonRequired: boolean;
    reasonLabel: string;
    reasonPlaceholder: string;
    confirmLabel: string;
    tone: "emerald" | "blue" | "rose" | "slate";
  }
> = {
  APPROVE: {
    apiDecision: "APPROVED",
    title: "Approve & Verify Doctor",
    subtitle: "Publishes the doctor in the marketplace and sends a branded approval email.",
    reasonRequired: false,
    reasonLabel: "Verification Approval Note (Optional)",
    reasonPlaceholder: "Optional remarks recorded in verification history (e.g., NMC registration & license verified).",
    confirmLabel: "Confirm & Approve Doctor",
    tone: "emerald",
  },
  REQUEST_CHANGES: {
    apiDecision: "CHANGES_REQUESTED",
    title: "Request Profile Corrections",
    subtitle: "Returns the application to the doctor with section guidance. Approval remains locked until resubmitted.",
    reasonRequired: true,
    reasonLabel: "Correction Instructions (Required)",
    reasonPlaceholder: "Specify exact updates required before approval (minimum 5 characters)...",
    confirmLabel: "Send Change Request",
    tone: "blue",
  },
  REJECT: {
    apiDecision: "REJECTED",
    title: "Reject Doctor Application",
    subtitle: "Declines this application cleanly while preserving history and credential records.",
    reasonRequired: true,
    reasonLabel: "Rejection Rationale (Required)",
    reasonPlaceholder: "Explain why this medical verification application cannot be approved...",
    confirmLabel: "Confirm Rejection",
    tone: "rose",
  },
  SUSPEND: {
    apiDecision: "SUSPENDED",
    title: "Suspend Doctor Account",
    subtitle: "Removes public listing immediately and suspends login access while preserving bookings & ledger history.",
    reasonRequired: true,
    reasonLabel: "Suspension Reason (Required)",
    reasonPlaceholder: "State clinical compliance, credential expiry, or policy reason for suspension...",
    confirmLabel: "Confirm Suspension",
    tone: "slate",
  },
  REACTIVATE: {
    apiDecision: "APPROVED",
    title: "Reactivate Doctor Account",
    subtitle: "Restores active verification and marketplace visibility after credential verification passes.",
    reasonRequired: true,
    reasonLabel: "Reactivation Justification (Required)",
    reasonPlaceholder: "Record compliance clearance or updated license check rationale...",
    confirmLabel: "Confirm Reactivation",
    tone: "emerald",
  },
  REOPEN: {
    apiDecision: "CHANGES_REQUESTED",
    title: "Reopen Rejected Application",
    subtitle: "Allows the doctor to update credentials and documents cleanly rather than bypassing verification.",
    reasonRequired: true,
    reasonLabel: "Reconsideration Instructions (Required)",
    reasonPlaceholder: "Specify what the practitioner should update and resubmit for review...",
    confirmLabel: "Reopen for Resubmission",
    tone: "blue",
  },
};

export function DoctorDecisionModal({
  target,
  onClose,
  onSuccess,
}: {
  target: DoctorDecisionTarget | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const push = useToasts((s) => s.push);
  const [reason, setReason] = useState("");
  const [sections, setSections] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const reasonInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setReason("");
    setSections([]);
    setFormError(null);
    setSubmitting(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, submitting, onClose]);

  if (!target) return null;

  const meta = MODAL_META[target.kind];
  const needsSections = target.kind === "REQUEST_CHANGES" || target.kind === "REOPEN";

  const isApproveOrReactivateBlocked =
    (target.kind === "APPROVE" && target.readiness && !target.readiness.canApprove) ||
    (target.kind === "REACTIVATE" && target.readiness && !target.readiness.canReactivate);

  const blockedMessage =
    target.kind === "APPROVE"
      ? target.readiness?.approvalBlockedReason
      : target.kind === "REACTIVATE"
        ? target.readiness?.reactivateBlockedReason
        : null;

  function toggleSection(label: string) {
    setSections((prev) => (prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]));
  }

  async function submitDecision() {
    if (!target || submitting) return;
    setFormError(null);

    if (isApproveOrReactivateBlocked && blockedMessage) {
      setFormError(blockedMessage);
      return;
    }

    const trimmed = reason.trim();
    if (meta.reasonRequired && trimmed.length < 5) {
      setFormError("Enter a clear administrative explanation (at least 5 non-whitespace characters).");
      reasonInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await api(`/api/admin/doctors/verifications/${target.requestId}/decision`, {
        method: "POST",
        body: JSON.stringify({
          decision: meta.apiDecision,
          reason: trimmed || undefined,
          sections: needsSections ? sections : undefined,
        }),
      });
      push(`${meta.title} saved for ${target.doctorName}.`, "ok");
      onClose();
      onSuccess();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not complete verification decision.";
      setFormError(msg);
      reasonInputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-black text-[var(--navy)]">{meta.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {target.doctorName}
              {target.specialization ? ` · ${target.specialization}` : ""}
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
                Account & Appointment Implications
              </p>
              <p>
                Suspending closes active login sessions and removes public marketplace availability. Existing scheduled appointments and financial ledger records are retained.
              </p>
            </div>
          ) : null}

          {isApproveOrReactivateBlocked && blockedMessage ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <XCircle className="h-4 w-4 shrink-0" />
                Mandatory Verification Gate
              </p>
              <p>{blockedMessage}</p>
            </div>
          ) : null}

          {needsSections ? (
            <div className="space-y-2">
              <span className="block font-bold text-[var(--navy)]">Target Sections Requiring Correction (Optional)</span>
              <div className="grid gap-1.5 sm:grid-cols-2 max-h-36 overflow-y-auto pr-1">
                {DOCTOR_PROFILE_SECTIONS.map((sec) => {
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
            <label htmlFor="doctor-decision-reason" className="block font-bold text-[var(--navy)]">
              {meta.reasonLabel} {meta.reasonRequired ? <span className="text-[var(--primary-button)]">*</span> : null}
            </label>
            <textarea
              ref={reasonInputRef}
              id="doctor-decision-reason"
              rows={3}
              maxLength={600}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={meta.reasonPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-[var(--navy)]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>{meta.reasonRequired ? "Minimum 5 characters (whitespace ignored)" : "Recorded in audit log"}</span>
              <span>{reason.trim().length}/600</span>
            </div>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {formError}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              key="doctor-modal-cancel"
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              key={`doctor-modal-confirm-${target.kind}`}
              type="button"
              disabled={submitting || Boolean(isApproveOrReactivateBlocked)}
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
