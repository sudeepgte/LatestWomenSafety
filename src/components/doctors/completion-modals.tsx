"use client";

import { CheckCircle2, Loader2, X } from "lucide-react";

export function ConfirmCompletionModal({
  open,
  patientName,
  appointmentTime,
  modeLabel,
  reference,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  patientName: string;
  appointmentTime: string;
  modeLabel: string;
  reference: string;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-completion-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h2 id="confirm-completion-title" className="text-base font-bold text-[#0F172A]">
                Mark Appointment as Completed
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Please confirm that you have completed this patient&apos;s consultation.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-[#64748B]">Patient</dt>
            <dd className="font-bold text-[#0F172A]">{patientName}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64748B]">Appointment Date &amp; Time</dt>
            <dd className="font-semibold text-[#0F172A] text-right">{appointmentTime}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64748B]">Consultation Mode</dt>
            <dd className="font-semibold text-[#E11D48]">{modeLabel}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64748B]">Appointment Reference</dt>
            <dd className="font-mono text-[#0F172A]">{reference}</dd>
          </div>
        </dl>

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#E11D48] disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            <span>{pending ? "Completing..." : "Confirm Completion"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function CompletionSuccessModal({
  open,
  memberNotified = false,
  onClose,
}: {
  open: boolean;
  memberNotified?: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="completion-success-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/70">
          <CheckCircle2 className="h-9 w-9 text-emerald-600 animate-in zoom-in-75 duration-300" />
        </div>
        <h2 id="completion-success-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
          Appointment Completed Successfully
        </h2>
        <p className="mt-2 text-xs leading-5 text-[#64748B]">
          The consultation has been marked as completed.
        </p>
        {memberNotified ? (
          <p className="mt-1 text-[11px] font-medium text-emerald-700">
            The patient has been notified.
          </p>
        ) : null}
        <div className="mt-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
