import type { AccountStatus, ModuleKey, PaymentProvider, PaymentStatus, Prisma, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { actionsForCategory, describeAuditAction, maskPhone, redactSensitiveMetadata } from "@/lib/admin-ops";
import { buildCsvDocument, bpsToPercentLabel, isCommissionableModule } from "@/lib/commission";
import { formatPaise } from "@/lib/money";
import { pageMeta } from "@/lib/pagination";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheDelete, cacheDeleteByPrefix } from "@/server/redis/cache";
import { setUserStatus } from "@/server/services/admin-service";
import { audit } from "@/server/services/audit-service";

const ALLOWED_PAGE_SIZES = new Set([10, 25, 50, 100]);

function resolvePageArgs(search: URLSearchParams, defaultSize = 25) {
  const rawPage = Number.parseInt(search.get("page") || "1", 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  let pageSize = defaultSize;
  const rawSizeParam = search.get("pageSize");
  if (rawSizeParam !== null && rawSizeParam !== "") {
    const parsedSize = Number(rawSizeParam);
    if (!Number.isInteger(parsedSize) || !ALLOWED_PAGE_SIZES.has(parsedSize)) {
      throw new AppError("Choose a valid page size: 10, 25, 50, or 100.", 400, "INVALID_PAGE_SIZE");
    }
    pageSize = parsedSize;
  }

  return { requestedPage, pageSize };
}

function clampPagination(totalFiltered: number, requestedPage: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const page = totalFiltered === 0 ? 1 : Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;
  return { page, pageSize, skip, take: pageSize, meta: pageMeta(totalFiltered, page, pageSize) };
}

function parseDateBound(raw: string | null, endOfDay = false): Date | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    parsed.setHours(23, 59, 59, 999);
  }
  return parsed;
}

function buildCreatedAtRange(search: URLSearchParams): Prisma.DateTimeFilter | undefined {
  const gte = parseDateBound(search.get("from"), false);
  const lte = parseDateBound(search.get("to"), true);
  if (!gte && !lte) return undefined;
  return { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) };
}

/* ============================================================================
 * 1. MEMBERS DIRECTORY & LIFECYCLE
 * ============================================================================ */

function buildMemberWhere(search: URLSearchParams): Prisma.UserWhereInput {
  const q = search.get("q")?.trim();
  const status = search.get("status")?.trim();
  const emailVerified = search.get("emailVerified")?.trim();
  const profileCompleted = search.get("profileCompleted")?.trim();
  const createdAt = buildCreatedAtRange(search);

  return {
    role: "MEMBER",
    ...(status && status !== "ALL" ? { status: status as AccountStatus } : {}),
    ...(emailVerified === "VERIFIED" ? { emailVerified: true } : emailVerified === "UNVERIFIED" ? { emailVerified: false } : {}),
    ...(profileCompleted === "COMPLETED"
      ? { memberProfile: { is: { profileCompleted: true } } }
      : profileCompleted === "INCOMPLETE"
        ? { OR: [{ memberProfile: { is: null } }, { memberProfile: { is: { profileCompleted: false } } }] }
        : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { memberProfile: { is: { city: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
}

function resolveMemberSort(sort: string): Prisma.UserOrderByWithRelationInput[] {
  if (sort === "createdAt_asc") return [{ createdAt: "asc" }];
  if (sort === "name_asc") return [{ name: "asc" }, { createdAt: "desc" }];
  if (sort === "name_desc") return [{ name: "desc" }, { createdAt: "desc" }];
  if (sort === "lastLogin_desc") return [{ lastLoginAt: "desc" }, { createdAt: "desc" }];
  return [{ createdAt: "desc" }];
}

export async function queryAdminMembers(search: URLSearchParams) {
  const { requestedPage, pageSize } = resolvePageArgs(search, 25);
  const sort = search.get("sort")?.trim() || "createdAt_desc";
  const where = buildMemberWhere(search);
  const orderBy = resolveMemberSort(sort);

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const totalFiltered = await prisma.user.count({ where });
  const paging = clampPagination(totalFiltered, requestedPage, pageSize);

  const [
    rows,
    totalMembers,
    activeMembers,
    pendingMembers,
    suspendedMembers,
    deactivatedMembers,
    verifiedEmailCount,
    completedProfileCount,
    newLast30DaysCount,
    activeLast7DaysCount,
  ] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        isDemo: true,
        timezone: true,
        createdAt: true,
        lastLoginAt: true,
        memberProfile: {
          select: {
            city: true,
            profileCompleted: true,
          },
        },
        _count: {
          select: {
            memberBookings: true,
            paymentOrders: true,
            packagePurchases: true,
            eventRegistrations: true,
          },
        },
      },
      orderBy,
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.user.count({ where: { role: "MEMBER" } }),
    prisma.user.count({ where: { role: "MEMBER", status: "ACTIVE" } }),
    prisma.user.count({ where: { role: "MEMBER", status: "PENDING_VERIFICATION" } }),
    prisma.user.count({ where: { role: "MEMBER", status: "SUSPENDED" } }),
    prisma.user.count({ where: { role: "MEMBER", status: "DEACTIVATED" } }),
    prisma.user.count({ where: { role: "MEMBER", emailVerified: true } }),
    prisma.user.count({ where: { role: "MEMBER", memberProfile: { is: { profileCompleted: true } } } }),
    prisma.user.count({ where: { role: "MEMBER", createdAt: { gte: thirtyDaysAgo } } }),
    prisma.user.count({ where: { role: "MEMBER", lastLoginAt: { gte: sevenDaysAgo } } }),
  ]);

  return {
    summary: {
      totalMembers,
      activeMembers,
      pendingMembers,
      restrictedMembers: suspendedMembers + deactivatedMembers,
      verifiedEmailCount,
      completedProfileCount,
      newLast30DaysCount,
      activeLast7DaysCount,
    },
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      maskedPhone: maskPhone(row.phone),
      status: row.status,
      emailVerified: row.emailVerified,
      phoneVerified: row.phoneVerified,
      isDemo: row.isDemo,
      timezone: row.timezone,
      city: row.memberProfile?.city ?? null,
      profileCompleted: row.memberProfile?.profileCompleted ?? false,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      counts: {
        bookings: row._count.memberBookings,
        orders: row._count.paymentOrders,
        packages: row._count.packagePurchases,
        events: row._count.eventRegistrations,
      },
    })),
    pagination: paging.meta,
  };
}

export async function exportMembersCsv(actorId: string, search: URLSearchParams) {
  const sort = search.get("sort")?.trim() || "createdAt_desc";
  const where = buildMemberWhere(search);
  const rows = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      emailVerified: true,
      isDemo: true,
      createdAt: true,
      lastLoginAt: true,
      memberProfile: { select: { city: true, profileCompleted: true } },
      _count: { select: { memberBookings: true, paymentOrders: true } },
    },
    orderBy: resolveMemberSort(sort),
    take: 5000,
  });

  const headers = [
    "Member ID",
    "Name",
    "Email",
    "Masked Phone",
    "City",
    "Account Status",
    "Email Verified",
    "Profile Completed",
    "Bookings Count",
    "Orders Count",
    "Joined At (ISO)",
    "Last Sign-In (ISO)",
    "Account Type",
  ];

  const dataRows = rows.map((row) => [
    row.id,
    row.name,
    row.email,
    maskPhone(row.phone) || "",
    row.memberProfile?.city || "",
    row.status,
    row.emailVerified ? "Yes" : "No",
    row.memberProfile?.profileCompleted ? "Yes" : "No",
    row._count.memberBookings,
    row._count.paymentOrders,
    row.createdAt.toISOString(),
    row.lastLoginAt ? row.lastLoginAt.toISOString() : "",
    row.isDemo ? "Demo" : "Standard",
  ]);

  await audit({
    actorId,
    action: "MEMBER_EXPORT_CSV",
    resourceType: "User",
    reason: `Exported ${rows.length} privacy-masked member row(s)`,
    metadata: { rowCount: rows.length },
  });

  return buildCsvDocument(headers, dataRows);
}

/** Returns privacy-safe member overview for the Admin drawer (never exposes clinical/legal notes or exact GPS). */
export async function getAdminMemberDetail(memberId: string) {
  const user = await prisma.user.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      emailVerified: true,
      phoneVerified: true,
      timezone: true,
      isDemo: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
      memberProfile: {
        select: {
          city: true,
          profileCompleted: true,
        },
      },
    },
  });

  if (!user || user.role !== "MEMBER") {
    throw new AppError("Member account not found.", 404, "NOT_FOUND");
  }

  const [bookingsByModule, recentOrders, paidOrderAgg, recentAudits] = await Promise.all([
    prisma.booking.groupBy({
      by: ["module", "status"],
      where: { memberId },
      _count: true,
    }),
    prisma.paymentOrder.findMany({
      where: { userId: memberId },
      select: {
        id: true,
        module: true,
        referenceType: true,
        amountMinor: true,
        status: true,
        provider: true,
        createdAt: true,
        paidAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.paymentOrder.aggregate({
      where: { userId: memberId, status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] } },
      _sum: { amountMinor: true },
      _count: true,
    }),
    prisma.auditLog.findMany({
      where: { resourceType: "User", resourceId: memberId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return {
    member: {
      id: user.id,
      name: user.name,
      email: user.email,
      maskedPhone: maskPhone(user.phone),
      status: user.status,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      timezone: user.timezone,
      isDemo: user.isDemo,
      city: user.memberProfile?.city ?? null,
      profileCompleted: user.memberProfile?.profileCompleted ?? false,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    },
    activitySummary: {
      paidOrdersCount: paidOrderAgg._count,
      totalSpentMinor: paidOrderAgg._sum.amountMinor ?? 0,
      bookingsByModule: bookingsByModule.map((row) => ({
        module: row.module,
        status: row.status,
        count: row._count,
      })),
    },
    recentOrders: recentOrders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      paidAt: o.paidAt ? o.paidAt.toISOString() : null,
    })),
    accountAuditHistory: recentAudits.map((a) => ({
      id: a.id,
      action: a.action,
      ...describeAuditAction(a.action),
      reason: a.reason,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function updateAdminMemberStatus(
  actor: { id: string; role: UserRole },
  memberId: string,
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
  reason: string,
) {
  const target = await prisma.user.findUnique({ where: { id: memberId }, select: { id: true, role: true } });
  if (!target || target.role !== "MEMBER") {
    throw new AppError("Member account not found.", 404, "NOT_FOUND");
  }
  const result = await setUserStatus(actor.id, actor.role, memberId, status, reason);
  await cacheDeleteByPrefix(`${CACHE_PREFIX}:admin:`);
  await cacheDelete(`${CACHE_PREFIX}:dash:platform`);
  return result;
}

/* ============================================================================
 * 2. PLATFORM TRANSACTIONS LEDGER & RECONCILIATION
 * ============================================================================ */

function buildTransactionWhere(search: URLSearchParams): { where: Prisma.PaymentOrderWhereInput; isFiltered: boolean } {
  const q = search.get("q")?.trim();
  const moduleName = search.get("module")?.trim();
  const status = search.get("status")?.trim();
  const provider = search.get("provider")?.trim();
  const refundStatus = search.get("refundStatus")?.trim();
  const createdAt = buildCreatedAtRange(search);

  const refundWhere: Prisma.PaymentOrderWhereInput =
    refundStatus === "NO_REFUND"
      ? { refunds: { none: { status: "REFUNDED" } } }
      : refundStatus === "ANY_REFUND"
        ? { refunds: { some: { status: "REFUNDED" } } }
        : refundStatus === "FULL_REFUND"
          ? { status: "REFUNDED" }
          : refundStatus === "PARTIAL_REFUND"
            ? { status: "PARTIALLY_REFUNDED" }
            : {};

  const where: Prisma.PaymentOrderWhereInput = {
    ...(moduleName && moduleName !== "ALL" ? { module: moduleName as ModuleKey } : {}),
    ...(status && status !== "ALL" ? { status: status as PaymentStatus } : {}),
    ...(provider && provider !== "ALL" ? { provider: provider as PaymentProvider } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...refundWhere,
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { providerOrderId: { contains: q, mode: "insensitive" } },
            { providerPaymentId: { contains: q, mode: "insensitive" } },
            { referenceType: { contains: q, mode: "insensitive" } },
            { user: { name: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const isFiltered = Boolean(
    q ||
      (moduleName && moduleName !== "ALL") ||
      (status && status !== "ALL") ||
      (provider && provider !== "ALL") ||
      (refundStatus && refundStatus !== "ALL") ||
      createdAt,
  );

  return { where, isFiltered };
}

function resolveTransactionSort(sort: string): Prisma.PaymentOrderOrderByWithRelationInput[] {
  if (sort === "createdAt_asc") return [{ createdAt: "asc" }];
  if (sort === "amount_desc") return [{ amountMinor: "desc" }, { createdAt: "desc" }];
  if (sort === "amount_asc") return [{ amountMinor: "asc" }, { createdAt: "desc" }];
  return [{ createdAt: "desc" }];
}

export async function queryAdminTransactions(search: URLSearchParams) {
  const { requestedPage, pageSize } = resolvePageArgs(search, 25);
  const sort = search.get("sort")?.trim() || "createdAt_desc";
  const { where, isFiltered } = buildTransactionWhere(search);
  const orderBy = resolveTransactionSort(sort);

  const settledStatuses: PaymentStatus[] = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"];

  const totalFiltered = await prisma.paymentOrder.count({ where });
  const paging = clampPagination(totalFiltered, requestedPage, pageSize);

  const [rows, summaryRows, settledPayoutAgg] = await Promise.all([
    prisma.paymentOrder.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        commission: true,
        refunds: { select: { id: true, amountMinor: true, status: true, reason: true, createdAt: true } },
      },
      orderBy,
      skip: paging.skip,
      take: paging.take,
    }),
    prisma.paymentOrder.findMany({
      where,
      select: {
        id: true,
        module: true,
        status: true,
        provider: true,
        amountMinor: true,
        appliedCommissionRateBps: true,
        appliedCommissionMinor: true,
        commission: { select: { rateBps: true, amountMinor: true } },
        refunds: { where: { status: "REFUNDED" }, select: { amountMinor: true } },
      },
    }),
    prisma.payout.aggregate({
      where: { status: "PAID" },
      _sum: { amountMinor: true },
    }),
  ]);

  let settledGrossMinor = 0;
  let platformCommissionMinor = 0;
  let providerShareMinor = 0;
  let refundedMinor = 0;
  let sandboxSettledMinor = 0;
  let liveSettledMinor = 0;
  let sandboxCommissionMinor = 0;
  let liveCommissionMinor = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let refundedCount = 0;
  let sandboxCount = 0;
  let liveCount = 0;

  for (const row of summaryRows) {
    const orderRefunded = row.refunds.reduce((sum, r) => sum + r.amountMinor, 0);
    refundedMinor += orderRefunded;
    const isSettled = settledStatuses.includes(row.status);

    if (row.status === "PAID") paidCount += 1;
    else if (row.status === "CREATED" || row.status === "PENDING" || row.status === "AUTHORIZED") pendingCount += 1;
    else if (row.status === "FAILED") failedCount += 1;
    else if (row.status === "REFUNDED" || row.status === "PARTIALLY_REFUNDED") refundedCount += 1;

    if (isSettled) {
      settledGrossMinor += row.amountMinor;
      const commMinor = isCommissionableModule(row.module)
        ? (row.commission?.amountMinor ?? row.appliedCommissionMinor ?? 0)
        : 0;
      if (row.provider === "SANDBOX") {
        sandboxSettledMinor += row.amountMinor;
        sandboxCommissionMinor += commMinor;
        sandboxCount += 1;
      } else {
        liveSettledMinor += row.amountMinor;
        liveCommissionMinor += commMinor;
        liveCount += 1;
      }
      platformCommissionMinor += commMinor;
      providerShareMinor += Math.max(0, row.amountMinor - commMinor);
    }
  }

  return {
    summary: {
      isFiltered,
      totalOrders: totalFiltered,
      paidCount,
      pendingCount,
      failedCount,
      refundedCount,
      settledGrossMinor,
      platformCommissionMinor,
      providerShareMinor,
      refundedMinor,
      netCollectedMinor: Math.max(0, settledGrossMinor - refundedMinor),
      sandboxSettledMinor,
      liveSettledMinor,
      sandboxCommissionMinor,
      liveCommissionMinor,
      sandboxCount,
      liveCount,
      settledPayoutsMinor: settledPayoutAgg._sum.amountMinor ?? 0,
    },
    items: rows.map((row) => {
      const refundedForOrder = row.refunds
        .filter((r) => r.status === "REFUNDED")
        .reduce((sum, r) => sum + r.amountMinor, 0);
      const commissionable = isCommissionableModule(row.module);
      const commissionRateBps = commissionable
        ? (row.commission?.rateBps ?? row.appliedCommissionRateBps ?? null)
        : 0;
      const commissionMinor = commissionable
        ? (row.commission?.amountMinor ?? row.appliedCommissionMinor ?? 0)
        : 0;
      const providerShare = commissionable ? Math.max(0, row.amountMinor - commissionMinor) : row.amountMinor;

      return {
        id: row.id,
        module: row.module,
        referenceType: row.referenceType,
        status: row.status,
        provider: row.provider,
        providerOrderId: row.providerOrderId,
        providerPaymentId: row.providerPaymentId,
        currency: row.currency,
        amountMinor: row.amountMinor,
        commissionRateBps,
        commissionPercentLabel: commissionRateBps !== null ? bpsToPercentLabel(commissionRateBps) : "Legacy",
        commissionMinor,
        providerShareMinor: providerShare,
        refundedMinor: refundedForOrder,
        isCommissionable: commissionable,
        invoiceAvailable: Boolean(row.packagePurchaseId && settledStatuses.includes(row.status)),
        createdAt: row.createdAt.toISOString(),
        paidAt: row.paidAt ? row.paidAt.toISOString() : null,
        user: row.user,
      };
    }),
    pagination: paging.meta,
  };
}

export async function getAdminTransactionDetail(orderId: string) {
  const order = await prisma.paymentOrder.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
      commission: true,
      appliedCommissionRule: {
        select: {
          id: true,
          module: true,
          serviceType: true,
          commissionRateBps: true,
          version: true,
          effectiveFrom: true,
        },
      },
      booking: {
        select: {
          id: true,
          status: true,
          mode: true,
          startsAt: true,
          endsAt: true,
          provider: { select: { id: true, name: true, role: true } },
        },
      },
      packagePurchase: {
        select: {
          id: true,
          status: true,
          sessionsTotal: true,
          sessionsUsed: true,
          snapshot: true,
          package: { select: { name: true, trainer: { select: { user: { select: { name: true } } } } } },
        },
      },
      registration: {
        select: {
          id: true,
          quantity: true,
          status: true,
          event: { select: { id: true, title: true } },
        },
      },
      refunds: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });

  if (!order) throw new AppError("Transaction record not found.", 404, "NOT_FOUND");

  const commissionable = isCommissionableModule(order.module);
  const commissionRateBps = commissionable
    ? (order.commission?.rateBps ?? order.appliedCommissionRateBps ?? null)
    : 0;
  const commissionMinor = commissionable
    ? (order.commission?.amountMinor ?? order.appliedCommissionMinor ?? 0)
    : 0;
  const providerShareMinor = commissionable ? Math.max(0, order.amountMinor - commissionMinor) : order.amountMinor;
  const refundedMinor = order.refunds
    .filter((r) => r.status === "REFUNDED")
    .reduce((sum, r) => sum + r.amountMinor, 0);

  return {
    id: order.id,
    module: order.module,
    referenceType: order.referenceType,
    status: order.status,
    provider: order.provider,
    providerOrderId: order.providerOrderId,
    providerPaymentId: order.providerPaymentId,
    currency: order.currency,
    amountMinor: order.amountMinor,
    commissionRateBps,
    commissionMinor,
    providerShareMinor,
    refundedMinor,
    isCommissionable: commissionable,
    failureReason: order.failureReason,
    commissionSnapshotAt: order.commissionSnapshotAt ? order.commissionSnapshotAt.toISOString() : null,
    appliedCommissionRule: order.appliedCommissionRule
      ? {
          ...order.appliedCommissionRule,
          effectiveFrom: order.appliedCommissionRule.effectiveFrom.toISOString(),
        }
      : null,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    user: order.user,
    booking: order.booking
      ? {
          id: order.booking.id,
          status: order.booking.status,
          mode: order.booking.mode,
          startsAt: order.booking.startsAt.toISOString(),
          endsAt: order.booking.endsAt.toISOString(),
          providerName: order.booking.provider.name,
        }
      : null,
    packagePurchase: order.packagePurchase
      ? {
          id: order.packagePurchase.id,
          status: order.packagePurchase.status,
          sessionsTotal: order.packagePurchase.sessionsTotal,
          sessionsUsed: order.packagePurchase.sessionsUsed,
          packageName: order.packagePurchase.package.name,
          trainerName: order.packagePurchase.package.trainer.user.name,
        }
      : null,
    eventRegistration: order.registration
      ? {
          id: order.registration.id,
          quantity: order.registration.quantity,
          status: order.registration.status,
          eventTitle: order.registration.event.title,
        }
      : null,
    invoiceUrl:
      order.packagePurchaseId && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.status)
        ? `/api/payments/orders/${order.id}/invoice`
        : null,
    refunds: order.refunds.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    events: order.events.map((ev) => ({
      id: ev.id,
      providerEventId: ev.providerEventId,
      payload: redactSensitiveMetadata(ev.payload),
      createdAt: ev.createdAt.toISOString(),
    })),
  };
}

export async function exportTransactionsCsv(actorId: string, search: URLSearchParams) {
  const { where } = buildTransactionWhere(search);
  const sort = search.get("sort")?.trim() || "createdAt_desc";
  const rows = await prisma.paymentOrder.findMany({
    where,
    include: {
      user: { select: { name: true, email: true } },
      commission: { select: { rateBps: true, amountMinor: true } },
      refunds: { where: { status: "REFUNDED" }, select: { amountMinor: true } },
    },
    orderBy: resolveTransactionSort(sort),
    take: 5000,
  });

  const headers = [
    "Order ID",
    "Created At (ISO)",
    "Paid At (ISO)",
    "Module",
    "Reference Type",
    "Member Name",
    "Member Email",
    "Status",
    "Gateway Provider",
    "Environment",
    "Gross Amount (INR)",
    "Commission Rate",
    "Platform Commission (INR)",
    "Provider Share (INR)",
    "Refunded (INR)",
    "Gateway Reference",
  ];

  const dataRows = rows.map((row) => {
    const commissionable = isCommissionableModule(row.module);
    const rateBps = commissionable ? (row.commission?.rateBps ?? row.appliedCommissionRateBps ?? 0) : 0;
    const commMinor = commissionable ? (row.commission?.amountMinor ?? row.appliedCommissionMinor ?? 0) : 0;
    const providerShare = commissionable ? Math.max(0, row.amountMinor - commMinor) : row.amountMinor;
    const refunded = row.refunds.reduce((sum, r) => sum + r.amountMinor, 0);

    return [
      row.id,
      row.createdAt.toISOString(),
      row.paidAt ? row.paidAt.toISOString() : "",
      row.module,
      row.referenceType,
      row.user.name,
      row.user.email,
      row.status,
      row.provider,
      row.provider === "SANDBOX" ? "Sandbox Test" : "Live Gateway",
      formatPaise(row.amountMinor),
      commissionable ? bpsToPercentLabel(rateBps) : "Non-Commissionable",
      formatPaise(commMinor),
      formatPaise(providerShare),
      formatPaise(refunded),
      row.providerPaymentId || row.providerOrderId || "",
    ];
  });

  await audit({
    actorId,
    action: "FINANCIAL_EXPORT_CSV",
    resourceType: "PaymentOrder",
    reason: `Exported ${rows.length} filtered transaction row(s)`,
    metadata: { rowCount: rows.length },
  });

  return buildCsvDocument(headers, dataRows);
}

/* ============================================================================
 * 3. AUDIT LOG VIEWER & EXPORT
 * ============================================================================ */

function moduleAuditFilter(moduleName?: string | null): Prisma.AuditLogWhereInput | null {
  if (!moduleName || moduleName === "ALL") return null;
  const upper = moduleName.trim().toUpperCase();
  const clauses: Prisma.AuditLogWhereInput[] = [
    { metadata: { path: ["module"], equals: upper } },
  ];
  if (upper === "FITNESS") {
    clauses.push({ action: { startsWith: "FITNESS" } }, { action: { startsWith: "TRAINER" } });
  } else if (upper === "DOCTORS") {
    clauses.push({ action: { contains: "DOCTOR" } });
  } else if (upper === "LAWYERS") {
    clauses.push({ action: { contains: "LAWYER" } });
  } else if (upper === "EVENTS") {
    clauses.push({ action: { contains: "EVENT" } });
  }
  return { OR: clauses };
}

async function buildAuditWhere(search: URLSearchParams): Promise<Prisma.AuditLogWhereInput> {
  const q = search.get("q")?.trim();
  const category = search.get("category")?.trim();
  const action = search.get("action")?.trim();
  const resourceType = search.get("resourceType")?.trim();
  const actorId = search.get("actorId")?.trim();
  const moduleName = search.get("module")?.trim();
  const createdAt = buildCreatedAtRange(search);

  let matchedActorIds: string[] = [];
  if (q) {
    const matchingUsers = await prisma.user.findMany({
      where: {
        OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }],
      },
      select: { id: true },
      take: 30,
    });
    matchedActorIds = matchingUsers.map((u) => u.id);
  }

  const categoryActions = category ? actionsForCategory(category) : null;
  const modClause = moduleAuditFilter(moduleName);

  const andClauses: Prisma.AuditLogWhereInput[] = [];
  if (modClause) andClauses.push(modClause);
  if (q) {
    andClauses.push({
      OR: [
        { action: { contains: q, mode: "insensitive" } },
        { resourceType: { contains: q, mode: "insensitive" } },
        { resourceId: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
        { correlationId: { contains: q, mode: "insensitive" } },
        ...(matchedActorIds.length > 0 ? [{ actorId: { in: matchedActorIds } }] : []),
      ],
    });
  }

  return {
    ...(action && action !== "ALL"
      ? { action }
      : categoryActions && categoryActions.length > 0
        ? { action: { in: categoryActions } }
        : {}),
    ...(resourceType && resourceType !== "ALL" ? { resourceType } : {}),
    ...(actorId && actorId !== "ALL" ? { actorId } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(andClauses.length > 0 ? { AND: andClauses } : {}),
  };
}

export async function queryAdminAuditLogs(search: URLSearchParams) {
  const { requestedPage, pageSize } = resolvePageArgs(search, 25);
  const where = await buildAuditWhere(search);
  const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const totalFiltered = await prisma.auditLog.count({ where });
  const paging = clampPagination(totalFiltered, requestedPage, pageSize);

  const [rows, distinctActions, distinctResources, distinctActorIds, totalAll, last24HoursCount, commissionChangesCount, userActionsCount] =
    await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: paging.skip,
        take: paging.take,
      }),
      prisma.auditLog.findMany({
        distinct: ["action"],
        select: { action: true },
        orderBy: { action: "asc" },
      }),
      prisma.auditLog.findMany({
        distinct: ["resourceType"],
        select: { resourceType: true },
        orderBy: { resourceType: "asc" },
      }),
      prisma.auditLog.findMany({
        where: { actorId: { not: null } },
        distinct: ["actorId"],
        select: { actorId: true },
        take: 100,
      }),
      prisma.auditLog.count(),
      prisma.auditLog.count({ where: { createdAt: { gte: last24Hours } } }),
      prisma.auditLog.count({ where: { action: { in: ["COMMISSION_UPDATED", "COMMISSION_RULE_CREATED"] } } }),
      prisma.auditLog.count({ where: { action: { in: ["USER_SUSPENDED", "USER_DEACTIVATED", "USER_ACTIVE"] } } }),
    ]);

  const allActorIds = [
    ...new Set([
      ...rows.map((r) => r.actorId).filter((id): id is string => Boolean(id)),
      ...distinctActorIds.map((r) => r.actorId).filter((id): id is string => Boolean(id)),
    ]),
  ];
  const actors = allActorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: allActorIds } },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: "asc" },
      })
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  return {
    summary: {
      totalAll,
      last24HoursCount,
      commissionChangesCount,
      userActionsCount,
      distinctActionsCount: distinctActions.length,
    },
    facets: {
      actions: distinctActions.map((row) => ({
        code: row.action,
        label: describeAuditAction(row.action).label,
      })),
      resourceTypes: distinctResources.map((row) => row.resourceType),
      actors,
    },
    items: rows.map((row) => {
      const display = describeAuditAction(row.action);
      return {
        id: row.id,
        action: row.action,
        humanLabel: display.label,
        category: display.category,
        tone: display.tone,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        reason: row.reason,
        correlationId: row.correlationId,
        metadata: redactSensitiveMetadata(row.metadata),
        createdAt: row.createdAt.toISOString(),
        actor: row.actorId ? actorMap.get(row.actorId) ?? { id: row.actorId, name: "Removed user", email: "", role: "MEMBER" } : null,
      };
    }),
    pagination: paging.meta,
  };
}

export async function exportAuditLogsCsv(actorId: string, search: URLSearchParams) {
  const where = await buildAuditWhere(search);
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: 5000,
  });

  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((id): id is string => Boolean(id)))];
  const actors = actorIds.length
    ? await prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, name: true, email: true, role: true },
      })
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  const headers = [
    "Audit ID",
    "Timestamp (ISO)",
    "Event Label",
    "Event Code",
    "Category",
    "Actor Name",
    "Actor Email",
    "Actor Role",
    "Resource Type",
    "Resource ID",
    "Reason / Summary",
    "Correlation ID",
  ];

  const dataRows = rows.map((row) => {
    const display = describeAuditAction(row.action);
    const actor = row.actorId ? actorMap.get(row.actorId) : null;
    return [
      row.id,
      row.createdAt.toISOString(),
      display.label,
      row.action,
      display.category,
      actor?.name || "System",
      actor?.email || "",
      actor?.role || "",
      row.resourceType,
      row.resourceId || "",
      row.reason || "",
      row.correlationId || "",
    ];
  });

  await audit({
    actorId,
    action: "AUDIT_LOG_EXPORT_CSV",
    resourceType: "AuditLog",
    reason: `Exported ${rows.length} filtered audit row(s)`,
    metadata: { rowCount: rows.length },
  });

  return buildCsvDocument(headers, dataRows);
}

/** Ensures caller is an active platform admin (`ADMIN` or `SUPER_ADMIN`). */
export function assertAdminActor(user: { id: string; role: UserRole }) {
  if (!isAdmin(user.role)) {
    throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
  }
}
