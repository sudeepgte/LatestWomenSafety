"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Eye, Play, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { canTransition, type BookingStatus } from "@/lib/booking-state";
import { useToasts } from "@/components/ui/toast";

export function AppointmentActions({
  bookingId,
  status,
  mode,
  patientName,
  appointmentTime,
  cancelReason,
}: {
  bookingId: string;
  status: string;
  mode?: string | null;
  patientName?: string;
  appointmentTime?: string;
  cancelReason?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  async function updateStatus(next: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED") {
    if (pending) return;

    if (next === "COMPLETED") {
      const ok = window.confirm(
        `Mark this appointment${patientName ? ` with ${patientName}` : ""} as completed? This action cannot be undone.`,
      );
      if (!ok) return;
    }

    let reason: string | undefined;
    if (next === "CANCELLED") {
      const input = window.prompt("Please enter a reason for cancelling this appointment:");
      if (input === null) return;
      reason = input.trim() || "Cancelled by doctor";
    }

    setPending(true);
    try {
      await api(`/api/doctors/provider/appointments/${bookingId}`, {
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
  const canConfirm = canTransition(current, "CONFIRMED");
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
            <span>Confirm</span>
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
            <span>Start Consultation</span>
          </button>
        ) : null}

        {canComplete ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void updateStatus("COMPLETED")}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-button)] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Mark as Completed</span>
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
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-[var(--bg-page)]"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{showDetails ? "Hide Details" : "View Details"}</span>
        </button>
      </div>

      {showDetails ? (
        <div className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs text-[var(--text-dark)] space-y-1">
          <p>
            <span className="font-semibold">Reference:</span>{" "}
            <span className="font-mono">{bookingId}</span>
          </p>
          {patientName ? (
            <p>
              <span className="font-semibold">Patient:</span> {patientName}
            </p>
          ) : null}
          {appointmentTime ? (
            <p>
              <span className="font-semibold">Scheduled:</span> {appointmentTime}
            </p>
          ) : null}
          {cancelReason ? (
            <p className="text-red-700">
              <span className="font-semibold">Cancellation Reason:</span> {cancelReason}
            </p>
          ) : null}
          {(status === "CONFIRMED" || status === "IN_PROGRESS" || status === "COMPLETED") && (
            <div className="flex flex-wrap gap-3 pt-1">
              {mode !== "IN_PERSON" ? (
                <Link
                  href="/doctors/dashboard/messages"
                  className="font-semibold text-[var(--primary-button)] hover:underline"
                >
                  Open Patient Chat →
                </Link>
              ) : null}
              <Link
                href="/doctors/dashboard/prescriptions"
                className="font-semibold text-[var(--navy)] hover:underline"
              >
                Prescriptions →
              </Link>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
