"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, Eye, MessageSquare, Video, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { canTransition, type BookingStatus } from "@/lib/booking-state";
import {
  evaluateConsultationEligibility,
  formatCountdownDuration,
} from "@/lib/consultation-lifecycle";
import {
  CompletionSuccessModal,
  ConfirmCompletionModal,
} from "@/components/doctors/completion-modals";
import { modeLabel } from "@/components/doctors/ui";
import { useToasts } from "@/components/ui/toast";

export function AppointmentActions({
  bookingId,
  memberId,
  status,
  mode,
  startsAt,
  endsAt,
  amountMinor = 0,
  paymentStatus,
  serverNow,
  patientName,
  appointmentTime,
  cancelReason,
}: {
  bookingId: string;
  memberId?: string;
  status: string;
  mode?: string | null;
  startsAt?: string;
  endsAt?: string;
  amountMinor?: number;
  paymentStatus?: string | null;
  serverNow?: string;
  patientName?: string;
  appointmentTime?: string;
  cancelReason?: string | null;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [memberNotified, setMemberNotified] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => (serverNow ? Date.parse(serverNow) : Date.now()));
  const [offsetMs] = useState<number>(() => (serverNow ? Date.parse(serverNow) - Date.now() : 0));

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 1000);
    return () => clearInterval(timer);
  }, [offsetMs]);

  async function updateStatus(next: "CONFIRMED" | "COMPLETED" | "CANCELLED") {
    if (pending) return;

    let reason: string | undefined;
    if (next === "CANCELLED") {
      const input = window.prompt("Please enter a reason for cancelling this appointment:");
      if (input === null) return;
      reason = input.trim() || "Cancelled by doctor";
    }

    setPending(true);
    setModalError(null);
    try {
      const res = await api<{ memberNotified?: boolean }>(`/api/doctors/provider/appointments/${bookingId}`, {
        method: "POST",
        body: JSON.stringify({ status: next, reason }),
      });
      if (next === "COMPLETED") {
        setConfirmOpen(false);
        setMemberNotified(Boolean(res?.memberNotified));
        setSuccessOpen(true);
      } else {
        push(`Appointment ${next.replaceAll("_", " ").toLowerCase()}.`, "ok");
      }
      try {
        const snap = await api<unknown>("/api/doctors/provider/online-status");
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel("fdf-doctor-availability");
          ch.postMessage(snap);
          ch.close();
        }
      } catch {
        // ignore
      }
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not update the appointment.";
      if (next === "COMPLETED") {
        setModalError(msg);
      }
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const current = status as BookingStatus;
  const canConfirm = canTransition(current, "CONFIRMED");
  const eligibility =
    startsAt && endsAt
      ? evaluateConsultationEligibility(
          { status, startsAt, endsAt, amountMinor, paymentStatus },
          nowMs,
        )
      : {
          phase: status === "COMPLETED" ? ("COMPLETED" as const) : ("READY" as const),
          canComplete: status === "CONFIRMED" || status === "IN_PROGRESS",
          canCancel: canTransition(current, "CANCELLED"),
          reason: "",
          startsAtMs: 0,
          countdownMs: 0,
        };
  const onlineMode = ["VIDEO", "AUDIO", "CHAT", "ONLINE"].includes(mode || "");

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

        {onlineMode && ["CONFIRMED", "IN_PROGRESS"].includes(status) && memberId ? (
          <Link
            href={`/doctors/dashboard/messages?with=${memberId}`}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {mode === "CHAT" ? <MessageSquare className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
            <span>{mode === "CHAT" ? "Chat" : "Messages"}</span>
          </Link>
        ) : null}

        {eligibility.canComplete ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setModalError(null);
              setConfirmOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Mark as Completed</span>
          </button>
        ) : null}

        {eligibility.canCancel ? (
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

        {status === "COMPLETED" ? (
          <Link
            href={`/doctors/prescriptions/${bookingId}`}
            className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6]"
          >
            Prescription
          </Link>
        ) : null}

        <button
          type="button"
          title={!eligibility.canComplete && eligibility.reason ? eligibility.reason : "View details"}
          onClick={() => setShowDetails((prev) => !prev)}
          className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{showDetails ? "Hide" : "View Details"}</span>
        </button>
      </div>

      {eligibility.phase === "TODAY_UPCOMING" && eligibility.countdownMs > 0 ? (
        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
          <Clock className="h-3 w-3" />
          <span>Eligible in {formatCountdownDuration(eligibility.countdownMs)}</span>
        </p>
      ) : null}

      {showDetails ? (
        <div className="rounded-xl border border-line bg-[#f8fafc] p-3 text-xs space-y-1">
          <p>
            <strong>Appointment ID:</strong> <span className="font-mono">{bookingId}</span>
          </p>
          {patientName ? (
            <p>
              <strong>Patient:</strong> {patientName}
            </p>
          ) : null}
          {appointmentTime ? (
            <p>
              <strong>Scheduled:</strong> {appointmentTime}
            </p>
          ) : null}
          <p>
            <strong>Mode:</strong> {modeLabel(mode)}
          </p>
          {cancelReason ? (
            <p className="text-red-700">
              <strong>Cancel Reason:</strong> {cancelReason}
            </p>
          ) : null}
          {!eligibility.canComplete && eligibility.reason ? (
            <p className="text-muted">
              <strong>Status Note:</strong> {eligibility.reason}
            </p>
          ) : null}
        </div>
      ) : null}

      <ConfirmCompletionModal
        open={confirmOpen}
        patientName={patientName || "Patient"}
        appointmentTime={appointmentTime || "Scheduled slot"}
        modeLabel={modeLabel(mode)}
        reference={bookingId.slice(0, 12)}
        pending={pending}
        error={modalError}
        onCancel={() => !pending && setConfirmOpen(false)}
        onConfirm={() => void updateStatus("COMPLETED")}
      />

      <CompletionSuccessModal
        open={successOpen}
        memberNotified={memberNotified}
        onClose={() => setSuccessOpen(false)}
      />
    </div>
  );
}
