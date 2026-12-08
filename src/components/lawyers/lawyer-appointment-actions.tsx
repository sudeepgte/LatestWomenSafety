"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Ban,
  Briefcase,
  Building2,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Hash,
  IndianRupee,
  Mail,
  Phone,
  Play,
  User,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { canTransition, type BookingStatus } from "@/lib/booking-state";
import { useToasts } from "@/components/ui/toast";

function appointmentStatusBadge(status: string): string {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "CONFIRMED" || status === "IN_PROGRESS") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "CANCELLED" || status === "REJECTED") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function paymentStatusBadge(paymentStatus: string): string {
  const upper = paymentStatus.toUpperCase();
  if (upper === "PAID" || upper.startsWith("FREE")) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (upper === "PENDING" || upper === "CREATED" || upper === "UNPAID") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (upper === "FAILED") return "border-rose-200 bg-rose-50 text-rose-700";
  if (upper === "REFUNDED") return "border-blue-200 bg-blue-50 text-blue-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function formatDateIst(iso?: string | null, fallback?: string): string {
  if (!iso) return fallback || "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatTimeIst(iso?: string | null, fallback?: string): string {
  if (!iso) return fallback || "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(iso))
    .toUpperCase();
}

export function LawyerAppointmentActions({
  bookingId,
  status,
  mode,
  clientName,
  clientEmail,
  clientPhone,
  caseType,
  clientNotes,
  startsAtIso,
  appointmentTime,
  feeText,
  paymentStatus,
  cancelReason,
  matterId,
}: {
  bookingId: string;
  status: string;
  mode?: string | null;
  clientName: string;
  clientEmail?: string | null;
  clientPhone?: string | null;
  caseType?: string | null;
  clientNotes?: string | null;
  startsAtIso?: string | null;
  appointmentTime: string;
  feeText: string;
  paymentStatus: string;
  cancelReason?: string | null;
  matterId?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const closeModal = useCallback(() => {
    setDetailsOpen(false);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!detailsOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === "Tab" && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [detailsOpen, closeModal]);

  async function updateStatus(next: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "REJECTED") {
    if (pending) return;

    if (next === "COMPLETED") {
      const ok = window.confirm(
        `Mark consultation with ${clientName} as completed? This action cannot be undone.`,
      );
      if (!ok) return;
    }

    let reason: string | undefined;
    if (next === "CANCELLED" || next === "REJECTED") {
      const input = window.prompt(
        `Please enter a reason for ${next === "REJECTED" ? "rejecting" : "cancelling"} this appointment:`,
      );
      if (input === null) return;
      reason = input.trim() || (next === "REJECTED" ? "Rejected by lawyer" : "Cancelled by lawyer");
    }

    setPending(true);
    try {
      await api(`/api/lawyer/provider/appointments/${bookingId}`, {
        method: "POST",
        body: JSON.stringify({ status: next, reason }),
      });
      push(`Appointment ${next.replaceAll("_", " ").toLowerCase()}.`, "ok");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not update the appointment.", "err");
    } finally {
      setPending(false);
    }
  }

  const current = status as BookingStatus;
  const canConfirm = canTransition(current, "CONFIRMED") && status === "PENDING";
  const canReject = canTransition(current, "REJECTED");
  const canStart = canTransition(current, "IN_PROGRESS");
  const canComplete = canTransition(current, "COMPLETED");
  const canCancel = canTransition(current, "CANCELLED");

  const isInPerson = mode === "IN_PERSON";
  const modeLabel = isInPerson ? "In-Person Consultation" : "Video / Online Consultation";
  const dateDisplay = formatDateIst(startsAtIso, appointmentTime);
  const timeDisplay = formatTimeIst(startsAtIso, appointmentTime);

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {canConfirm ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("CONFIRMED")}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Accept</span>
          </button>
        ) : null}

        {canReject ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("REJECTED")}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
          >
            <Ban className="h-3.5 w-3.5" />
            <span>Reject</span>
          </button>
        ) : null}

        {canStart ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("IN_PROGRESS")}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Start</span>
          </button>
        ) : null}

        {canComplete ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("COMPLETED")}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--navy)] px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Mark Completed</span>
          </button>
        ) : null}

        {canCancel ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("CANCELLED")}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
        ) : null}

        <button
          ref={triggerRef}
          type="button"
          onClick={() => setDetailsOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#F43F5E] hover:text-[#E11D48]"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>View Details</span>
        </button>
      </div>

      {detailsOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeModal();
              }}
              style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-[2px] animate-in fade-in duration-150 sm:p-4"
            >
              <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`appointment-details-title-${bookingId}`}
                className="flex max-h-[85dvh] w-full max-w-[580px] flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white text-left shadow-2xl animate-in zoom-in-95 fade-in duration-150"
              >
                {/* Modal Header */}
                <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                      <ClipboardList className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <h2
                        id={`appointment-details-title-${bookingId}`}
                        className="text-base font-extrabold text-[#0F172A]"
                      >
                        Appointment Details
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Complete client, consultation schedule, and payment summary.
                      </p>
                    </div>
                  </div>
                  <button
                    ref={closeBtnRef}
                    type="button"
                    aria-label="Close appointment details"
                    onClick={closeModal}
                    className="rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Modal Body (Scrollable) */}
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Hash className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Appointment Reference ID</span>
                      </p>
                      <p className="font-mono text-xs font-semibold text-[#0F172A] break-all">{bookingId}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        Appointment Status
                      </p>
                      <div>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${appointmentStatusBadge(
                            status,
                          )}`}
                        >
                          {status.replaceAll("_", " ")}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <User className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Client Name</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A] break-words">{clientName}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Mail className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Registered Email</span>
                      </p>
                      <p className="text-sm font-medium text-[#0F172A] break-all">{clientEmail || "—"}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Phone className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Mobile Number</span>
                      </p>
                      <p className="text-sm font-medium text-[#0F172A]">{clientPhone || "—"}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Briefcase className="h-3.5 w-3.5 text-[#F43F5E]" />
                        <span>Case Type</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A] break-words">
                        {caseType || "Legal Consultation"}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        {isInPerson ? (
                          <Building2 className="h-3.5 w-3.5 text-[#64748B]" />
                        ) : (
                          <Video className="h-3.5 w-3.5 text-[#64748B]" />
                        )}
                        <span>Consultation Mode</span>
                      </p>
                      <p className="text-sm font-medium text-[#0F172A]">{modeLabel}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Appointment Date</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A]">{dateDisplay}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Appointment Time</span>
                      </p>
                      <p className="text-sm font-semibold text-[#0F172A]">{timeDisplay}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <IndianRupee className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Consultation Fee</span>
                      </p>
                      <p className="text-sm font-bold text-[#0F172A]">{feeText}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <CreditCard className="h-3.5 w-3.5 text-[#64748B]" />
                        <span>Payment Status</span>
                      </p>
                      <div>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${paymentStatusBadge(
                            paymentStatus,
                          )}`}
                        >
                          {paymentStatus}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Client Notes */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Client Notes</h3>
                    <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap break-words">
                      {clientNotes || "No client notes provided"}
                    </p>
                  </div>

                  {cancelReason ? (
                    <div className="rounded-xl border border-rose-200 bg-[#FFF1F2] p-3.5 text-xs text-rose-800">
                      <span className="font-bold">Cancellation Reason: </span>
                      <span className="break-words">{cancelReason}</span>
                    </div>
                  ) : null}

                  {matterId ? (
                    <div>
                      <Link
                        href={`/lawyer/dashboard/legal-matters/${matterId}`}
                        onClick={() => setDetailsOpen(false)}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                      >
                        <FileText className="h-4 w-4" />
                        <span>Open Confidential Legal Matter File →</span>
                      </Link>
                    </div>
                  ) : null}
                </div>

                {/* Modal Footer */}
                <div className="flex shrink-0 items-center justify-end border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-5 text-xs font-bold text-[#0F172A] transition hover:border-[#F43F5E] hover:text-[#E11D48]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
