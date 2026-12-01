import type { InvoiceSnapshotRecord } from "@/server/services/invoice-service";

export type FitnessTabKey = "overview" | "memberships" | "bookings" | "attendance" | "progress" | "reviews";

export function isValidTab(raw?: string | null): raw is FitnessTabKey {
  return Boolean(raw && ["overview", "memberships", "bookings", "attendance", "progress", "reviews"].includes(raw));
}

export interface SerializedMembership {
  id: string;
  packageId: string;
  packageName: string;
  category: string;
  deliveryMode: string;
  validityDays: number;
  trainerName: string;
  trainerUserId: string;
  trainerPhotoUrl: string | null;
  sessionsTotal: number;
  sessionsUsed: number;
  status: string;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  reference: string;
  qrEnabled: boolean;
  priceMinor: number;
  linkedBookingId: string | null;
  linkedBookingStatus: string | null;
  paymentOrder: {
    id: string;
    status: string;
    amountMinor: number;
    provider: string;
    providerPaymentId: string | null;
    paidAt: string | null;
  } | null;
  invoice: InvoiceSnapshotRecord | null;
}

export interface SerializedBooking {
  id: string;
  title: string;
  resourceType: string;
  resourceId: string;
  providerId: string;
  providerName: string;
  providerPhotoUrl: string | null;
  status: string;
  mode: string | null;
  amountMinor: number;
  startsAt: string;
  endsAt: string;
  meetingLink: string | null;
  notes: string | null;
  proposedStartsAt: string | null;
  proposedEndsAt: string | null;
  paymentOrder: {
    id: string;
    status: string;
    amountMinor: number;
    provider: string;
    paidAt: string | null;
  } | null;
  hasReviewed: boolean;
}

export interface SerializedAttendanceMark {
  id: string;
  occurrenceKey: string;
  resourceType: string;
  resourceId: string;
  resourceTitle: string;
  trainerUserId: string;
  trainerName: string;
  packagePurchaseId: string | null;
  status: string;
  method: string;
  checkInAt: string | null;
  createdAt: string;
  remarks: string | null;
  creditApplied: boolean;
}

export interface SerializedMetricAssessment {
  id: string;
  trainerUserId: string;
  trainerName: string;
  assessedAt: string;
  weightKg: number | null;
  bodyFatPercent: number | null;
  muscleMassKg: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  notes: string;
}

export interface SerializedLegacyProgress {
  id: string;
  trainerId: string;
  trainerName: string;
  metric: string;
  value: string;
  note: string;
  recordedAt: string;
}

export interface SerializedReview {
  id: string;
  bookingId: string | null;
  subjectUserId: string;
  trainerName: string;
  rating: number;
  comment: string;
  title: string | null;
  createdAt: string;
  doctorReply: string | null;
  doctorRepliedAt: string | null;
  bookingResourceType: string;
  bookingStartsAt: string | null;
}

export interface MemberFitnessDashboardPayload {
  memberName: string;
  memberships: SerializedMembership[];
  bookings: SerializedBooking[];
  attendance: SerializedAttendanceMark[];
  metrics: SerializedMetricAssessment[];
  legacyProgress: SerializedLegacyProgress[];
  reviews: SerializedReview[];
}

export interface MembershipEligibility {
  eligible: boolean;
  tone: "success" | "warning" | "error" | "neutral";
  badgeLabel: string;
  checkInStatusLabel: string;
  reasonMessage: string;
  isUnlimited: boolean;
  remainingSessions: number | null;
}

export function isMembershipExpired(expiresAt: string | null, nowMs = Date.now()): boolean {
  if (!expiresAt) return false;
  const parsed = new Date(expiresAt).getTime();
  return !Number.isNaN(parsed) && parsed < nowMs;
}

export function evaluateMembershipEligibility(m: SerializedMembership, nowMs = Date.now()): MembershipEligibility {
  const isUnlimited = m.sessionsTotal === 0;
  const remaining = isUnlimited ? null : Math.max(0, m.sessionsTotal - m.sessionsUsed);
  const expired = isMembershipExpired(m.expiresAt, nowMs);

  if (m.status === "PAID_PENDING_ACCEPTANCE") {
    return {
      eligible: false,
      tone: "warning",
      badgeLabel: "Paid · Awaiting Trainer Acceptance",
      checkInStatusLabel: "Check-in locked until trainer approves",
      reasonMessage: "Your payment is confirmed. Check-in will become available after your Trainer accepts the membership.",
      isUnlimited,
      remainingSessions: remaining,
    };
  }
  if (m.status === "PENDING_PAYMENT") {
    return {
      eligible: false,
      tone: "warning",
      badgeLabel: "Payment Pending",
      checkInStatusLabel: "Complete checkout to activate",
      reasonMessage: "Payment for this membership has not completed yet.",
      isUnlimited,
      remainingSessions: remaining,
    };
  }
  if (m.status === "REJECTED") {
    return {
      eligible: false,
      tone: "error",
      badgeLabel: "Declined · Refunded",
      checkInStatusLabel: "Inactive",
      reasonMessage: "This membership request was declined by the trainer.",
      isUnlimited,
      remainingSessions: 0,
    };
  }
  if (m.status === "CANCELLED") {
    return {
      eligible: false,
      tone: "neutral",
      badgeLabel: "Cancelled",
      checkInStatusLabel: "Inactive",
      reasonMessage: "This membership was cancelled.",
      isUnlimited,
      remainingSessions: 0,
    };
  }
  if (expired) {
    return {
      eligible: false,
      tone: "neutral",
      badgeLabel: "Expired",
      checkInStatusLabel: "Validity period ended",
      reasonMessage: `This membership expired on ${new Date(m.expiresAt as string).toLocaleDateString("en-IN")}.`,
      isUnlimited,
      remainingSessions: remaining,
    };
  }
  if (m.status === "EXHAUSTED" || (!isUnlimited && (remaining ?? 0) <= 0)) {
    return {
      eligible: false,
      tone: "neutral",
      badgeLabel: "Credits Exhausted",
      checkInStatusLabel: "0 usable credits left",
      reasonMessage: "All session credits for this membership have been used.",
      isUnlimited,
      remainingSessions: 0,
    };
  }
  if (m.status === "ACTIVE" || m.status === "CONFIRMED") {
    return {
      eligible: true,
      tone: "success",
      badgeLabel: "Active Membership",
      checkInStatusLabel: "Eligible for Check-In",
      reasonMessage: isUnlimited
        ? "Unlimited check-in access is active through your validity period."
        : `${remaining} usable session credit${remaining === 1 ? "" : "s"} ready for check-in.`,
      isUnlimited,
      remainingSessions: remaining,
    };
  }
  return {
    eligible: false,
    tone: "neutral",
    badgeLabel: m.status.replaceAll("_", " "),
    checkInStatusLabel: "Unavailable",
    reasonMessage: "This membership is not currently active for check-in.",
    isUnlimited,
    remainingSessions: remaining,
  };
}

export function computeDashboardStats(payload: MemberFitnessDashboardPayload, nowMs = Date.now()) {
  let activeMemberships = 0;
  let awaitingAcceptanceMemberships = 0;
  let usableRemainingCredits = 0;
  let hasActiveUnlimited = false;
  let purchasedCreditsTotal = 0;
  let hasPurchasedUnlimited = false;

  for (const m of payload.memberships) {
    const elig = evaluateMembershipEligibility(m, nowMs);
    if (m.status === "PAID_PENDING_ACCEPTANCE") {
      awaitingAcceptanceMemberships += 1;
    }
    if (m.status !== "REJECTED" && m.status !== "CANCELLED" && m.status !== "PENDING_PAYMENT") {
      if (m.sessionsTotal === 0) hasPurchasedUnlimited = true;
      else purchasedCreditsTotal += m.sessionsTotal;
    }
    if (elig.eligible) {
      activeMemberships += 1;
      if (elig.isUnlimited) hasActiveUnlimited = true;
      else usableRemainingCredits += elig.remainingSessions ?? 0;
    }
  }

  const upcomingSessions = payload.bookings.filter(
    (b) => b.resourceType !== "FITNESS_PACKAGE" && ["PENDING", "CONFIRMED", "IN_PROGRESS"].includes(b.status),
  ).length;

  const completedSessions = payload.bookings.filter((b) => b.status === "COMPLETED").length;
  const totalAttendanceRecords = payload.attendance.length;
  const verifiedCheckIns = payload.attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;

  return {
    activeMemberships,
    awaitingAcceptanceMemberships,
    usableRemainingCredits,
    hasActiveUnlimited,
    purchasedCreditsTotal,
    hasPurchasedUnlimited,
    upcomingSessions,
    completedSessions,
    totalAttendanceRecords,
    verifiedCheckIns,
  };
}

export type MetricFieldKey = "weightKg" | "bodyFatPercent" | "muscleMassKg" | "chestCm" | "waistCm" | "hipCm";

export interface MetricSummaryCardData {
  key: MetricFieldKey;
  label: string;
  unit: string;
  latestValue: number | null;
  latestDate: string | null;
  previousValue: number | null;
  previousDate: string | null;
  delta: number | null;
}

const METRIC_FIELDS: Array<{ key: MetricFieldKey; label: string; unit: string }> = [
  { key: "weightKg", label: "Body Weight", unit: "kg" },
  { key: "bodyFatPercent", label: "Body Fat", unit: "%" },
  { key: "muscleMassKg", label: "Muscle Mass", unit: "kg" },
  { key: "chestCm", label: "Chest", unit: "cm" },
  { key: "waistCm", label: "Waist", unit: "cm" },
  { key: "hipCm", label: "Hip", unit: "cm" },
];

export function computeMetricSummaries(metricsAsc: SerializedMetricAssessment[]): MetricSummaryCardData[] {
  return METRIC_FIELDS.map(({ key, label, unit }) => {
    const validPoints = metricsAsc.filter((m) => typeof m[key] === "number" && m[key] !== null);
    const latest = validPoints.length >= 1 ? validPoints[validPoints.length - 1] : null;
    const previous = validPoints.length >= 2 ? validPoints[validPoints.length - 2] : null;
    const latestValue = latest ? (latest[key] as number) : null;
    const previousValue = previous ? (previous[key] as number) : null;
    const delta =
      latestValue !== null && previousValue !== null
        ? Math.round((latestValue - previousValue) * 10) / 10
        : null;

    return {
      key,
      label,
      unit,
      latestValue,
      latestDate: latest?.assessedAt ?? null,
      previousValue,
      previousDate: previous?.assessedAt ?? null,
      delta,
    };
  });
}
