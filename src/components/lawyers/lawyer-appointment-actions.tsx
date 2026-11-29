"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Eye, Play, X, Ban } from "lucide-react";
import { api } from "@/lib/api-client";
import { canTransition, type BookingStatus } from "@/lib/booking-state";
import { useToasts } from "@/components/ui/toast";

export function LawyerAppointmentActions({
  bookingId,
  status,
  mode,
  clientName,
  clientEmail,
  clientPhone,
  caseType,
  clientNotes,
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
  appointmentTime: string;
  feeText: string;
  paymentStatus: string;
  cancelReason?: string | null;
  matterId?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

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

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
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
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{showDetails ? "Hide Details" : "View Details"}</span>
        </button>
      </div>

      {showDetails ? (
        <div className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs space-y-1">
          <p><span className="text-muted">Appointment ID:</span> <span className="font-mono font-semibold">{bookingId}</span></p>
          <p><span className="text-muted">Client:</span> <span className="font-semibold">{clientName}</span> ({clientEmail || "—"} · {clientPhone || "—"})</p>
          <p><span className="text-muted">Case Type:</span> {caseType || "Legal Consultation"}</p>
          <p><span className="text-muted">Schedule:</span> {appointmentTime} · {mode || "ONLINE"}</p>
          <p><span className="text-muted">Fee / Payment:</span> {feeText} · {paymentStatus}</p>
          {clientNotes ? <p><span className="text-muted">Client Notes:</span> {clientNotes}</p> : null}
          {cancelReason ? <p className="text-rose-700"><span className="font-semibold">Cancellation Reason:</span> {cancelReason}</p> : null}
          {matterId ? (
            <p className="pt-1">
              <Link href={`/lawyer/dashboard/legal-matters/${matterId}`} className="font-bold text-[var(--primary-button)] hover:underline">
                Open Confidential Legal Matter File →
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
