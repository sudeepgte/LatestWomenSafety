import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  computeDashboardStats,
  computeMetricSummaries,
  evaluateMembershipEligibility,
  type MemberFitnessDashboardPayload,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";

function baseMembership(overrides: Partial<SerializedMembership> = {}): SerializedMembership {
  return {
    id: "pur_1",
    packageId: "pkg_1",
    packageName: "Core Transformation",
    category: "Strength",
    deliveryMode: "IN_STUDIO",
    validityDays: 30,
    trainerName: "Coach Asha",
    trainerUserId: "trn_1",
    trainerPhotoUrl: null,
    sessionsTotal: 8,
    sessionsUsed: 2,
    status: "ACTIVE",
    startsAt: "2026-12-01T00:00:00.000Z",
    expiresAt: "2026-12-31T23:59:59.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
    reference: "PKG-FIT-ABCDEF",
    qrEnabled: true,
    priceMinor: 299900,
    linkedBookingId: "bk_1",
    linkedBookingStatus: "CONFIRMED",
    paymentOrder: {
      id: "ord_1",
      status: "PAID",
      amountMinor: 299900,
      provider: "SANDBOX",
      providerPaymentId: null,
      paidAt: "2026-12-01T00:00:00.000Z",
    },
    invoice: null,
    ...overrides,
  };
}

describe("member fitness dashboard stats, eligibility, and metric deltas", () => {
  it("keeps PAID_PENDING_ACCEPTANCE out of active memberships and explains check-in lock clearly", () => {
    const now = new Date("2026-12-10T10:00:00.000Z").getTime();
    const pending = baseMembership({
      id: "pur_pending",
      status: "PAID_PENDING_ACCEPTANCE",
      sessionsTotal: 5,
      sessionsUsed: 0,
      startsAt: null,
      expiresAt: null,
    });
    const active = baseMembership({ id: "pur_active", status: "ACTIVE", sessionsTotal: 4, sessionsUsed: 1 });
    const unlimited = baseMembership({ id: "pur_unlim", status: "ACTIVE", sessionsTotal: 0, sessionsUsed: 3 });

    const pendingElig = evaluateMembershipEligibility(pending, now);
    expect(pendingElig.eligible).toBe(false);
    expect(pendingElig.reasonMessage).toBe(
      "Your payment is confirmed. Check-in will become available after your Trainer accepts the membership.",
    );

    const unlimElig = evaluateMembershipEligibility(unlimited, now);
    expect(unlimElig.eligible).toBe(true);
    expect(unlimElig.isUnlimited).toBe(true);
    expect(unlimElig.remainingSessions).toBeNull();

    const payload: MemberFitnessDashboardPayload = {
      memberName: "Ananya",
      memberships: [pending, active, unlimited],
      bookings: [],
      attendance: [],
      metrics: [],
      legacyProgress: [],
      reviews: [],
    };
    const stats = computeDashboardStats(payload, now);
    expect(stats.activeMemberships).toBe(2);
    expect(stats.awaitingAcceptanceMemberships).toBe(1);
    expect(stats.purchasedCreditsTotal).toBe(9);
    expect(stats.usableRemainingCredits).toBe(3); // only from active finite pass, never pending!
    expect(stats.hasActiveUnlimited).toBe(true);
  });

  it("detects expired and exhausted memberships accurately", () => {
    const now = new Date("2026-12-10T10:00:00.000Z").getTime();
    const expired = evaluateMembershipEligibility(
      baseMembership({ expiresAt: "2026-11-30T00:00:00.000Z" }),
      now,
    );
    expect(expired.eligible).toBe(false);
    expect(expired.badgeLabel).toBe("Expired");

    const exhausted = evaluateMembershipEligibility(
      baseMembership({ status: "EXHAUSTED", sessionsTotal: 1, sessionsUsed: 1 }),
      now,
    );
    expect(exhausted.eligible).toBe(false);
    expect(exhausted.badgeLabel).toBe("Credits Exhausted");
  });

  it("computes authentic metric deltas without fabricating previous points", () => {
    const singlePoint = computeMetricSummaries([
      {
        id: "m1",
        trainerUserId: "t1",
        trainerName: "Coach Pallavi",
        assessedAt: "2026-12-01T00:00:00.000Z",
        weightKg: 68,
        bodyFatPercent: 18.3,
        muscleMassKg: null,
        chestCm: null,
        waistCm: null,
        hipCm: null,
        notes: "Steady consistency",
      },
    ]);
    const weightSingle = singlePoint.find((m) => m.key === "weightKg")!;
    expect(weightSingle.latestValue).toBe(68);
    expect(weightSingle.previousValue).toBeNull();
    expect(weightSingle.delta).toBeNull();

    const twoPoints = computeMetricSummaries([
      {
        id: "m1",
        trainerUserId: "t1",
        trainerName: "Coach Pallavi",
        assessedAt: "2026-12-01T00:00:00.000Z",
        weightKg: 68,
        bodyFatPercent: 18.3,
        muscleMassKg: null,
        chestCm: null,
        waistCm: null,
        hipCm: null,
        notes: "",
      },
      {
        id: "m2",
        trainerUserId: "t1",
        trainerName: "Coach Pallavi",
        assessedAt: "2026-12-15T00:00:00.000Z",
        weightKg: 66.8,
        bodyFatPercent: 17.5,
        muscleMassKg: null,
        chestCm: null,
        waistCm: null,
        hipCm: null,
        notes: "",
      },
    ]);
    const weightTwo = twoPoints.find((m) => m.key === "weightKg")!;
    expect(weightTwo.previousValue).toBe(68);
    expect(weightTwo.delta).toBe(-1.2);
  });
});

// Service-level check-in diagnostics verification with mocked Prisma
const checkInMocks = vi.hoisted(() => ({
  fitnessQrWindowFindUnique: vi.fn(),
  fitnessPackageFindFirst: vi.fn(),
  userFindUnique: vi.fn(),
  fitnessAttendanceMarkFindUnique: vi.fn(),
  packagePurchaseFindMany: vi.fn(),
}));

vi.mock("@/server/database/prisma", () => ({
  prisma: {
    fitnessQrWindow: { findUnique: checkInMocks.fitnessQrWindowFindUnique },
    fitnessPackage: { findFirst: checkInMocks.fitnessPackageFindFirst },
    user: { findUnique: checkInMocks.userFindUnique },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        fitnessAttendanceMark: { findUnique: checkInMocks.fitnessAttendanceMarkFindUnique },
        packagePurchase: { findMany: checkInMocks.packagePurchaseFindMany },
      }),
  },
}));

vi.mock("@/server/services/audit-service", () => ({ audit: vi.fn() }));
vi.mock("@/server/services/notification-service", () => ({ notify: vi.fn() }));
vi.mock("@/server/redis/pubsub", () => ({ publishUserEvent: vi.fn() }));
vi.mock("@/server/redis/invalidate", () => ({ invalidateMarketplace: vi.fn() }));

import { memberQrCheckIn } from "@/server/services/fitness-ops-service";

describe("memberQrCheckIn specific eligibility error diagnostics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkInMocks.fitnessQrWindowFindUnique.mockResolvedValue(null);
    checkInMocks.fitnessPackageFindFirst.mockResolvedValue({
      id: "pkg_1",
      reference: "PKG-FIT-S74UZL",
      trainer: { userId: "trainer_1" },
    });
    checkInMocks.userFindUnique.mockResolvedValue({ id: "mem_1", role: "MEMBER", status: "ACTIVE", name: "Ananya" });
    checkInMocks.fitnessAttendanceMarkFindUnique.mockResolvedValue(null);
  });

  it("explains pending trainer acceptance specifically instead of ambiguous NO_CREDITS", async () => {
    checkInMocks.packagePurchaseFindMany.mockResolvedValueOnce([
      {
        id: "pur_1",
        status: "PAID_PENDING_ACCEPTANCE",
        sessionsTotal: 1,
        sessionsUsed: 0,
        expiresAt: null,
      },
    ]);

    await expect(memberQrCheckIn("mem_1", "PKG-FIT-S74UZL")).rejects.toThrow(
      "Your payment is confirmed. Check-in will become available after your Trainer accepts the membership.",
    );
  });

  it("explains exhausted credits specifically when 0 sessions remain", async () => {
    checkInMocks.packagePurchaseFindMany.mockResolvedValueOnce([
      {
        id: "pur_2",
        status: "EXHAUSTED",
        sessionsTotal: 5,
        sessionsUsed: 5,
        expiresAt: new Date("2027-01-01T00:00:00Z"),
      },
    ]);

    await expect(memberQrCheckIn("mem_1", "PKG-FIT-S74UZL")).rejects.toThrow(/All session credits/);
  });
});
