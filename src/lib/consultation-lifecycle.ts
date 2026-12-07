export const CONSULTATION_EARLY_START_MINUTES = 15;
export const CONSULTATION_LATE_GRACE_MINUTES = 60;

export type ConsultationPhase =
  | "CANCELLED"
  | "COMPLETED"
  | "ONGOING"
  | "PAYMENT_PENDING"
  | "READY"
  | "TODAY_UPCOMING"
  | "FUTURE";

export type ConsultationEligibility = {
  phase: ConsultationPhase;
  canComplete: boolean;
  canCancel: boolean;
  reason: string;
  startsAtMs: number;
  countdownMs: number;
};

export function istDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

export function formatTimeIst(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateIst(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatCountdownDuration(ms: number): string {
  if (ms <= 0) return "0s";
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatElapsedSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function evaluateConsultationEligibility(
  booking: {
    status: string;
    startsAt: Date | string;
    endsAt: Date | string;
    amountMinor: number;
    paymentStatus?: string | null;
  },
  nowMs = Date.now(),
): ConsultationEligibility {
  const startsAt = booking.startsAt instanceof Date ? booking.startsAt : new Date(booking.startsAt);
  const startsAtMs = startsAt.getTime();

  if (["CANCELLED", "REJECTED", "REFUNDED", "NO_SHOW"].includes(booking.status)) {
    return {
      phase: "CANCELLED",
      canComplete: false,
      canCancel: false,
      reason: "This appointment has been cancelled.",
      startsAtMs,
      countdownMs: 0,
    };
  }

  if (booking.status === "COMPLETED") {
    return {
      phase: "COMPLETED",
      canComplete: false,
      canCancel: false,
      reason: "This appointment has already been completed.",
      startsAtMs,
      countdownMs: 0,
    };
  }

  const needsPayment = booking.amountMinor > 0 && booking.paymentStatus !== "PAID";
  if (booking.status === "PENDING" || booking.status === "PENDING_PAYMENT" || needsPayment) {
    return {
      phase: "PAYMENT_PENDING",
      canComplete: false,
      canCancel: booking.status === "PENDING" || booking.status === "PENDING_PAYMENT",
      reason: "Payment confirmation is required before completing this appointment.",
      startsAtMs,
      countdownMs: 0,
    };
  }

  if (booking.status === "IN_PROGRESS") {
    return {
      phase: "ONGOING",
      canComplete: true,
      canCancel: false,
      reason: "Ready to mark as completed.",
      startsAtMs,
      countdownMs: 0,
    };
  }

  // CONFIRMED & PAID (or free): eligible for Mark as Completed once scheduled start time has arrived
  if (nowMs >= startsAtMs) {
    return {
      phase: "READY",
      canComplete: true,
      canCancel: false,
      reason: "Consultation time has started. Eligible to mark as completed.",
      startsAtMs,
      countdownMs: 0,
    };
  }

  const nowDateKey = istDateKey(new Date(nowMs));
  const startDateKey = istDateKey(startsAt);

  if (nowDateKey === startDateKey) {
    return {
      phase: "TODAY_UPCOMING",
      canComplete: false,
      canCancel: true,
      reason: `Scheduled for ${formatTimeIst(startsAt)} today. Can be marked completed after it starts.`,
      startsAtMs,
      countdownMs: Math.max(0, startsAtMs - nowMs),
    };
  }

  return {
    phase: "FUTURE",
    canComplete: false,
    canCancel: true,
    reason: `Scheduled for ${formatDateIst(startsAt)} at ${formatTimeIst(startsAt)}. Future appointments cannot be marked completed.`,
    startsAtMs,
    countdownMs: Math.max(0, startsAtMs - nowMs),
  };
}
