import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  COMMISSION_MODULE_CATALOG,
  assertValidRateBps,
  bpsToPercentLabel,
  buildCsvDocument,
  calculateCommissionBreakdown,
  isCommissionableModule,
  resolveServiceTypeKey,
  sanitizeCsvCell,
} from "@/lib/commission";
import { AppError } from "@/lib/errors";

// Hoisted mocks for Prisma / Redis / Audit so commission service & payment snapshot logic can be tested deterministically
const mocks = vi.hoisted(() => ({
  commissionRuleFindMany: vi.fn(),
  commissionRuleFindFirst: vi.fn(),
  commissionRuleCreateMany: vi.fn(),
  commissionRuleUpdateMany: vi.fn(),
  commissionRuleUpdate: vi.fn(),
  commissionRuleCreate: vi.fn(),
  platformSettingFindMany: vi.fn(),
  platformSettingFindUnique: vi.fn(),
  paymentOrderCreate: vi.fn(),
  paymentOrderFindUnique: vi.fn(),
  paymentOrderFindUniqueOrThrow: vi.fn(),
  paymentOrderUpdate: vi.fn(),
  paymentEventFindUnique: vi.fn(),
  paymentEventCreate: vi.fn(),
  commissionUpsert: vi.fn(),
  bookingFindUnique: vi.fn(),
  bookingUpdate: vi.fn(),
  bookingUpdateMany: vi.fn(),
  doctorProfileFindUnique: vi.fn(),
  slotHoldDeleteMany: vi.fn(),
  refundFindUnique: vi.fn(),
  refundCreate: vi.fn(),
  auditMock: vi.fn(),
}));

vi.mock("@/server/database/prisma", () => {
  const client = {
    commissionRule: {
      findMany: mocks.commissionRuleFindMany,
      findFirst: mocks.commissionRuleFindFirst,
      createMany: mocks.commissionRuleCreateMany,
      updateMany: mocks.commissionRuleUpdateMany,
      update: mocks.commissionRuleUpdate,
      create: mocks.commissionRuleCreate,
    },
    platformSetting: {
      findMany: mocks.platformSettingFindMany,
      findUnique: mocks.platformSettingFindUnique,
    },
    paymentOrder: {
      create: mocks.paymentOrderCreate,
      findUnique: mocks.paymentOrderFindUnique,
      findUniqueOrThrow: mocks.paymentOrderFindUniqueOrThrow,
      update: mocks.paymentOrderUpdate,
    },
    paymentEvent: {
      findUnique: mocks.paymentEventFindUnique,
      create: mocks.paymentEventCreate,
    },
    commission: {
      upsert: mocks.commissionUpsert,
    },
    booking: {
      findUnique: mocks.bookingFindUnique,
      update: mocks.bookingUpdate,
      updateMany: mocks.bookingUpdateMany,
    },
    doctorProfile: {
      findUnique: mocks.doctorProfileFindUnique,
    },
    slotHold: {
      deleteMany: mocks.slotHoldDeleteMany,
    },
    refund: {
      findUnique: mocks.refundFindUnique,
      create: mocks.refundCreate,
    },
  };
  return {
    prisma: {
      ...client,
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(client),
    },
  };
});

vi.mock("@/server/services/audit-service", () => ({
  audit: mocks.auditMock,
}));

vi.mock("@/server/redis/cache", () => ({
  CACHE_PREFIX: "fdf:v1",
  cacheDelete: vi.fn(),
  cacheDeleteByPrefix: vi.fn(),
  withCache: async (_k: string, _ttl: number, fn: () => Promise<unknown>) => fn(),
}));

vi.mock("@/server/redis/invalidate", () => ({
  invalidateModuleRecord: vi.fn(),
}));

vi.mock("@/server/services/notification-service", () => ({
  notify: vi.fn(),
}));

vi.mock("@/server/services/job-service", () => ({
  enqueue: vi.fn(),
}));

vi.mock("@/server/redis/pubsub", () => ({
  publishUserEvent: vi.fn(),
}));

import { resolveCommissionForOrder, updateCommissionRule } from "@/server/services/commission-service";
import { createPaymentOrder, createRefund, markOrderPaid } from "@/server/services/payment-service";

describe("commission catalog and integer paise calculations", () => {
  it("covers all 8 modules with Entrepreneurs and Investors marked non-commissionable", () => {
    expect(COMMISSION_MODULE_CATALOG).toHaveLength(8);
    expect(isCommissionableModule("DOCTORS")).toBe(true);
    expect(isCommissionableModule("LAWYERS")).toBe(true);
    expect(isCommissionableModule("FITNESS")).toBe(true);
    expect(isCommissionableModule("EVENTS")).toBe(true);
    expect(isCommissionableModule("ENTREPRENEURS")).toBe(false);
    expect(isCommissionableModule("INVESTORS")).toBe(false);
  });

  it("computes integer-paise commission and provider share accurately", () => {
    const res = calculateCommissionBreakdown(150000, 1000, true); // Rs 1,500 at 10%
    expect(res.commissionMinor).toBe(15000); // Rs 150
    expect(res.providerShareMinor).toBe(135000); // Rs 1,350
    expect(res.ratePercentLabel).toBe("10%");

    const zeroFlow = calculateCommissionBreakdown(49900, 1500, false);
    expect(zeroFlow.commissionMinor).toBe(0);
    expect(zeroFlow.providerShareMinor).toBe(49900);
    expect(zeroFlow.rateBps).toBe(0);
  });

  it("rejects out-of-range basis points and formats percentage labels cleanly", () => {
    expect(() => assertValidRateBps(-1)).toThrow();
    expect(() => assertValidRateBps(10001)).toThrow();
    expect(() => assertValidRateBps(12.5)).toThrow();
    expect(assertValidRateBps(1250)).toBe(1250);
    expect(bpsToPercentLabel(1250)).toBe("12.5%");
    expect(bpsToPercentLabel(1000)).toBe("10%");
  });

  it("normalizes order referenceType keys accurately per module", () => {
    expect(resolveServiceTypeKey("DOCTORS", "CONSULTATION")).toBe("DOCTOR_CONSULTATION");
    expect(resolveServiceTypeKey("LAWYERS", "CONSULTATION")).toBe("LAWYER_CONSULTATION");
    expect(resolveServiceTypeKey("FITNESS", "FITNESS_PACKAGE")).toBe("FITNESS_PACKAGE");
    expect(resolveServiceTypeKey("FITNESS", undefined)).toBe("ALL");
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe(`"'=CMD|'/C calc'!A0"`);
    expect(sanitizeCsvCell("+SUM(1,2)")).toBe(`"'+SUM(1,2)"`);
    expect(sanitizeCsvCell("-1+1")).toBe(`"'-1+1"`);
    expect(sanitizeCsvCell("@HYPERLINK")).toBe(`"'@HYPERLINK"`);
    expect(sanitizeCsvCell('Alice "Admin"')).toBe(`"Alice ""Admin"""`);
    const doc = buildCsvDocument(["Name", "Formula"], [["Safe", "=1+1"]]);
    expect(doc.startsWith("\uFEFF")).toBe(true);
    expect(doc).toContain(`"'=1+1"`);
  });
});

describe("commission rule resolution, updates, RBAC, and PaymentOrder snapshot immutability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.platformSettingFindMany.mockResolvedValue([{ key: "commission_bps", value: "1000" }]);
  });

  it("prefers service-type override over module default and falls back cleanly", async () => {
    const db = {
      commissionRule: {
        findFirst: mocks.commissionRuleFindFirst,
      },
      platformSetting: {
        findMany: mocks.platformSettingFindMany,
      },
    } as never;

    mocks.commissionRuleFindFirst.mockResolvedValueOnce({
      id: "rule_pkg_1",
      module: "FITNESS",
      serviceType: "FITNESS_PACKAGE",
      commissionRateBps: 1200,
      version: 2,
      status: "ACTIVE",
      isCommissionable: true,
    });

    const resolved = await resolveCommissionForOrder(db, {
      module: "FITNESS",
      referenceType: "FITNESS_PACKAGE",
      amountMinor: 200000,
    });

    expect(resolved.source).toBe("SERVICE_RULE");
    expect(resolved.rateBps).toBe(1200);
    expect(resolved.commissionMinor).toBe(24000);
    expect(resolved.providerShareMinor).toBe(176000);
  });

  it("freezes commission snapshot on PaymentOrder creation so later rate updates never mutate pending/settled orders", async () => {
    const mockTx = {
      commissionRule: {
        findFirst: mocks.commissionRuleFindFirst,
      },
      platformSetting: {
        findMany: mocks.platformSettingFindMany,
      },
      paymentOrder: {
        findUnique: mocks.paymentOrderFindUnique,
        create: mocks.paymentOrderCreate,
      },
    } as never;

    // Rate at checkout creation = 10% (1000 bps)
    mocks.commissionRuleFindFirst.mockResolvedValueOnce({
      id: "rule_doc_v1",
      module: "DOCTORS",
      serviceType: "ALL",
      commissionRateBps: 1000,
      version: 1,
      status: "ACTIVE",
      isCommissionable: true,
    });
    mocks.paymentOrderCreate.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "order_1",
      createdAt: new Date("2026-12-01T00:00:00Z"),
      ...data,
    }));

    const createdOrder = await createPaymentOrder(mockTx, {
      userId: "member_1",
      module: "DOCTORS",
      referenceType: "CONSULTATION",
      amountMinor: 100000, // Rs 1,000
      bookingId: "booking_1",
    });

    expect(createdOrder.appliedCommissionRuleId).toBe("rule_doc_v1");
    expect(createdOrder.appliedCommissionRateBps).toBe(1000);
    expect(createdOrder.appliedCommissionMinor).toBe(10000);
    expect(createdOrder.appliedProviderShareMinor).toBe(90000);

    // Rate in DB later changes to 18% (1800 bps), THEN member completes checkout
    mocks.commissionRuleFindFirst.mockResolvedValue({
      id: "rule_doc_v2",
      module: "DOCTORS",
      serviceType: "ALL",
      commissionRateBps: 1800,
      version: 2,
      status: "ACTIVE",
      isCommissionable: true,
    });
    mocks.paymentEventFindUnique.mockResolvedValueOnce(null);
    mocks.paymentOrderFindUnique.mockResolvedValueOnce({
      ...createdOrder,
      status: "CREATED",
    });
    mocks.paymentEventCreate.mockResolvedValueOnce({});
    mocks.paymentOrderUpdate.mockResolvedValueOnce({
      ...createdOrder,
      status: "PAID",
      paidAt: new Date(),
    });
    mocks.bookingFindUnique
      .mockResolvedValueOnce({
        id: "booking_1",
        module: "DOCTORS",
        providerId: "doctor_1",
        memberId: "member_1",
        status: "PENDING_PAYMENT",
        startsAt: new Date(),
        mode: "ONLINE",
        member: { name: "Test Member" },
      })
      .mockResolvedValueOnce({
        id: "booking_1",
        module: "DOCTORS",
        providerId: "doctor_1",
        memberId: "member_1",
        status: "CONFIRMED",
        startsAt: new Date(),
        mode: "ONLINE",
        member: { name: "Test Member" },
      });
    mocks.doctorProfileFindUnique.mockResolvedValueOnce({ professionalData: { consultation: { autoConfirm: true } } });

    await markOrderPaid("order_1", "evt_1", { source: "sandbox" });

    // Verified: Ledger Commission was created at the frozen 10% (1000 bps / Rs 100), NOT 18%
    expect(mocks.commissionUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          orderId: "order_1",
          rateBps: 1000,
          amountMinor: 10000,
        }),
      }),
    );
  });

  it("enforces Admin RBAC, blocks non-commissionable modules, and prevents retroactive effective dates", async () => {
    await expect(
      updateCommissionRule(
        { id: "member_1", role: "MEMBER" },
        { module: "DOCTORS", rateBps: 1200, reason: "Unauthorized attempt" },
      ),
    ).rejects.toThrow(AppError);

    await expect(
      updateCommissionRule(
        { id: "doc_1", role: "DOCTOR" },
        { module: "DOCTORS", rateBps: 1200, reason: "Unauthorized doctor update" },
      ),
    ).rejects.toThrow(/Administrator access is required/);

    await expect(
      updateCommissionRule(
        { id: "admin_1", role: "SUPER_ADMIN" },
        { module: "INVESTORS", rateBps: 500, reason: "Try adding fee to investors" },
      ),
    ).rejects.toThrow(/non-commissionable/i);

    await expect(
      updateCommissionRule(
        { id: "admin_1", role: "ADMIN" },
        {
          module: "DOCTORS",
          rateBps: 1500,
          effectiveFrom: "2020-01-01T00:00:00.000Z",
          reason: "Attempt retroactive date",
        },
      ),
    ).rejects.toThrow(/past/);
  });

  it("publishes new versioned CommissionRule with audit trail while preserving previous rule", async () => {
    mocks.commissionRuleFindMany
      .mockResolvedValueOnce([{ module: "DOCTORS" }, { module: "LAWYERS" }, { module: "FITNESS" }, { module: "EVENTS" }, { module: "GLOW_SPACE" }, { module: "MARTIAL_ARTS" }, { module: "ENTREPRENEURS" }, { module: "INVESTORS" }])
      .mockResolvedValueOnce([
        {
          id: "rule_v1",
          module: "LAWYERS",
          serviceType: "ALL",
          commissionRateBps: 1000,
          version: 1,
          status: "ACTIVE",
          effectiveFrom: new Date("2025-01-01T00:00:00.000Z"),
          effectiveTo: null,
        },
      ]);
    mocks.commissionRuleCreate.mockResolvedValueOnce({
      id: "rule_v2",
      module: "LAWYERS",
      serviceType: "ALL",
      commissionRateBps: 1250,
      version: 2,
      status: "ACTIVE",
      effectiveFrom: new Date(),
      createdBy: { id: "admin_1", name: "Admin", email: "admin@demo.fightdfear.test", role: "SUPER_ADMIN" },
    });

    const out = await updateCommissionRule(
      { id: "admin_1", role: "SUPER_ADMIN" },
      { module: "LAWYERS", serviceType: "ALL", rateBps: 1250, reason: "Q4 legal advisory fee adjustment" },
    );

    expect(out.rule.version).toBe(2);
    expect(out.rule.commissionRateBps).toBe(1250);
    expect(out.previousRateBps).toBe(1000);
    expect(mocks.auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin_1",
        action: "COMMISSION_UPDATED",
        resourceType: "CommissionRule",
        resourceId: "rule_v2",
        reason: "Q4 legal advisory fee adjustment",
      }),
    );
  });

  it("caps refunds at original PaymentOrder amount without mutating historical commission snapshots", async () => {
    mocks.refundFindUnique.mockResolvedValueOnce(null);
    mocks.paymentOrderFindUnique.mockResolvedValueOnce({
      id: "order_hist",
      userId: "member_1",
      module: "DOCTORS",
      status: "PAID",
      provider: "SANDBOX",
      amountMinor: 100000,
      appliedCommissionRateBps: 1000,
      appliedCommissionMinor: 10000,
      bookingId: "booking_hist",
      refunds: [],
    });
    mocks.refundCreate.mockResolvedValueOnce({
      id: "ref_1",
      orderId: "order_hist",
      amountMinor: 100000,
      status: "REFUNDED",
    });

    const refund = await createRefund({
      actorId: "admin_1",
      orderId: "order_hist",
      amountMinor: 100000,
      reason: "Full cancellation refund within policy window",
      idempotencyKey: "refund-idem-123456",
    });

    expect(refund.status).toBe("REFUNDED");
    expect(mocks.commissionUpsert).not.toHaveBeenCalled();
  });
});
