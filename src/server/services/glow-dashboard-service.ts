import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { mergeGlowProfile } from "@/lib/glow-profile";

function paging(search: URLSearchParams, fallback = 10) {
  const allowed = [10, 25, 50, 100];
  const raw = Number(search.get("pageSize") || fallback);
  const pageSize = allowed.includes(raw) ? raw : fallback;
  const page = Math.max(1, Number.parseInt(search.get("page") || "1", 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

function groupedCount(value: number | true | { _all?: number } | undefined) {
  if (typeof value === "number") return value;
  if (value && typeof value === "object") return value._all ?? 0;
  return 0;
}

function rangeStart(range: string | null) {
  const now = new Date();
  if (range === "7D") return new Date(now.getTime() - 7 * 86400000);
  if (range === "30D") return new Date(now.getTime() - 30 * 86400000);
  if (range === "MONTH") return new Date(now.getFullYear(), now.getMonth(), 1);
  return new Date(now.getTime() - 30 * 86400000);
}

async function salonFor(ownerId: string) {
  const salon = await prisma.salon.findUnique({
    where: { ownerId },
    include: {
      services: true,
      stylists: true,
      offers: true,
      packages: true,
      gallery: { orderBy: { sortOrder: "asc" }, take: 1 },
      blockedDates: true,
    },
  });
  if (!salon) throw new AppError("Complete the Glow Space profile first.", 400, "INCOMPLETE");
  return salon;
}

export async function getGlowDashboard(ownerId: string, range = "30D") {
  const salon = await salonFor(ownerId);
  const profile = mergeGlowProfile(salon.profileData);
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay.getTime() + 86400000);
  const from = rangeStart(range);
  const bookingWhere = { providerId: ownerId, module: "GLOW_SPACE" as const, resourceType: "SALON_SERVICE" };
  const calFrom = new Date(now.getTime() - 21 * 86400000);
  const calTo = new Date(now.getTime() + 21 * 86400000);

  const [
    today,
    upcoming,
    pending,
    completed,
    customers,
    ratings,
    payments,
    pendingPayments,
    recent,
    services,
    staffActive,
    calendarRows,
    rangeBookings,
    allCustomerBookings,
  ] = await Promise.all([
    prisma.booking.findMany({
      where: { ...bookingWhere, startsAt: { gte: startOfDay, lt: endOfDay }, status: { notIn: ["CANCELLED", "REJECTED"] } },
      include: { member: { select: { name: true } }, paymentOrder: { select: { status: true } } },
      orderBy: { startsAt: "asc" },
      take: 8,
    }),
    prisma.booking.count({ where: { ...bookingWhere, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } } }),
    prisma.booking.count({ where: { ...bookingWhere, status: "PENDING" } }),
    prisma.booking.count({ where: { ...bookingWhere, status: "COMPLETED" } }),
    prisma.booking.findMany({ where: bookingWhere, distinct: ["memberId"], select: { memberId: true } }),
    prisma.review.aggregate({ where: { module: "GLOW_SPACE", subjectUserId: ownerId }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.paymentOrder.findMany({
      where: { module: "GLOW_SPACE", status: "PAID", booking: { providerId: ownerId }, paidAt: { gte: from } },
      select: { amountMinor: true, appliedCommissionMinor: true, appliedProviderShareMinor: true, paidAt: true, bookingId: true },
    }),
    prisma.paymentOrder.aggregate({
      where: { module: "GLOW_SPACE", status: { in: ["CREATED", "PENDING"] }, booking: { providerId: ownerId } },
      _sum: { amountMinor: true },
    }),
    prisma.booking.findMany({
      where: { ...bookingWhere, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } },
      include: { member: { select: { name: true } }, paymentOrder: { select: { status: true } } },
      orderBy: { startsAt: "asc" },
      take: 10,
    }),
    prisma.salonService.findMany({ where: { salonId: salon.id }, orderBy: { name: "asc" } }),
    prisma.stylist.count({ where: { salonId: salon.id, active: true } }),
    prisma.booking.findMany({
      where: { ...bookingWhere, startsAt: { gte: calFrom, lte: calTo }, status: { notIn: ["CANCELLED", "REJECTED"] } },
      include: { member: { select: { name: true } }, paymentOrder: { select: { status: true } } },
      orderBy: { startsAt: "asc" },
      take: 120,
    }),
    prisma.booking.findMany({
      where: { ...bookingWhere, startsAt: { gte: from } },
      select: { startsAt: true, status: true },
      orderBy: { startsAt: "asc" },
      take: 500,
    }),
    prisma.booking.findMany({
      where: bookingWhere,
      select: { memberId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
  ]);

  const gross = payments.reduce((sum, row) => sum + row.amountMinor, 0);
  const commission = payments.reduce((sum, row) => sum + (row.appliedCommissionMinor || 0), 0);
  const net = payments.reduce((sum, row) => sum + (row.appliedProviderShareMinor ?? row.amountMinor - (row.appliedCommissionMinor || 0)), 0);
  const pendingAmountMinor = pendingPayments._sum.amountMinor || 0;

  // Customer insights (total, new in range, returning)
  const customerMap = new Map<string, { first: Date; count: number }>();
  for (const row of allCustomerBookings) {
    const prev = customerMap.get(row.memberId);
    if (!prev) customerMap.set(row.memberId, { first: row.createdAt, count: 1 });
    else prev.count += 1;
  }
  const newInPeriod = [...customerMap.values()].filter((c) => c.first >= from).length;
  const returningCustomers = [...customerMap.values()].filter((c) => c.count > 1).length;

  // Appointment activity breakdown & daily trend in selected range
  const activityDayMap = new Map<string, { label: string; total: number; completed: number }>();
  for (const row of rangeBookings) {
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(row.startsAt);
    const label = row.startsAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
    const entry = activityDayMap.get(key) || { label, total: 0, completed: 0 };
    entry.total += 1;
    if (row.status === "COMPLETED") entry.completed += 1;
    activityDayMap.set(key, entry);
  }

  const activity = {
    total: rangeBookings.length,
    completed: rangeBookings.filter((r) => r.status === "COMPLETED").length,
    pending: rangeBookings.filter((r) => r.status === "PENDING").length,
    confirmed: rangeBookings.filter((r) => r.status === "CONFIRMED").length,
    cancelled: rangeBookings.filter((r) => r.status === "CANCELLED" || r.status === "REJECTED").length,
    daily: Array.from(activityDayMap.values()).slice(-10),
  };

  // Deduplicate upcoming against todayQueue IDs
  const todayIds = new Set(today.map((t) => t.id));
  const upcomingFiltered = recent.filter((r) => !todayIds.has(r.id)).slice(0, 5);

  const week = await weekCounts(ownerId, salon.blockedDates.map((item) => item.date));
  const popular = await popularServices(ownerId, salon.id);
  const reviews = await prisma.review.findMany({
    where: { module: "GLOW_SPACE", subjectUserId: ownerId },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 4,
  });
  const notifications = await prisma.notification.findMany({
    where: { userId: ownerId, archivedAt: null },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const coverFromGallery = salon.gallery.find((g) => g.isCover)?.fileId || null;

  return {
    salon: {
      id: salon.id,
      name: salon.name,
      providerType: salon.providerType,
      designation: salon.designation,
      city: salon.city,
      acceptingBookings: salon.acceptingBookings,
      photoFileId: salon.photoFileId || salon.logoFileId,
      logoFileId: salon.logoFileId,
      coverFileId: salon.coverFileId || coverFromGallery,
      primarySpecialization: salon.primarySpecialization || profile.credentials.primary,
      experienceYears: profile.credentials.experienceYears,
      isDemo: salon.isDemo,
    },
    profilePercent: undefined,
    metrics: {
      today: today.length,
      upcoming,
      pending,
      completed,
      activeServices: services.filter((item) => item.active).length,
      customers: customers.length,
      grossMinor: gross,
      commissionMinor: commission,
      netMinor: net,
      pendingAmountMinor,
      refundedMinor: 0,
      ratingAverage: ratings._count._all ? Math.round((ratings._avg.rating || 0) * 10) / 10 : null,
      ratingCount: ratings._count._all,
      staff: staffActive,
    },
    customerInsights: {
      totalUnique: customers.length,
      newInPeriod,
      returning: returningCustomers,
    },
    setupProgress: {
      hasService: services.some((s) => s.active),
      hasHours: profile.hours.days.some((d) => d.enabled && d.shifts.length > 0),
      hasStaff: salon.stylists.some((s) => s.active),
      hasPackageOrOffer: salon.packages.some((p) => p.active) || salon.offers.some((o) => o.active),
    },
    workingDays: profile.hours.days.map((d) => ({ day: d.day, enabled: d.enabled })),
    blockedDates: salon.blockedDates.map((b) => b.date),
    todayQueue: today.map(serializeBooking),
    upcoming: upcomingFiltered.map(serializeBooking),
    calendarBookings: calendarRows.map(serializeBooking),
    week,
    activity,
    popular,
    packages: salon.packages.filter((item) => item.active).slice(0, 4),
    offers: salon.offers.filter((item) => item.active).slice(0, 4),
    staff: salon.stylists.filter((item) => item.active).slice(0, 6).map((item) => ({
      id: item.id,
      name: item.name,
      designation: item.designation,
      specialization: item.specialization,
      photoFileId: item.photoFileId,
      active: item.active,
    })),
    reviews: reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      author: review.author.name.split(" ")[0],
      createdAt: review.createdAt,
    })),
    notifications,
    range,
  };
}

function serializeBooking(item: {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  amountMinor: number;
  mode: string | null;
  notes: string | null;
  snapshot: Prisma.JsonValue | null;
  member: { name: string };
  paymentOrder: { status: string } | null;
}) {
  const snap = item.snapshot && typeof item.snapshot === "object" && !Array.isArray(item.snapshot) ? item.snapshot as Record<string, unknown> : {};
  return {
    id: item.id,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
    status: item.status,
    amountMinor: item.amountMinor,
    mode: item.mode,
    memberName: item.member.name,
    serviceName: typeof snap.serviceName === "string" ? snap.serviceName : item.notes || "Service",
    stylistName: typeof snap.stylistName === "string" ? snap.stylistName : null,
    paymentStatus: item.paymentOrder?.status || (item.amountMinor === 0 ? "PACKAGE" : "NONE"),
  };
}

async function weekCounts(ownerId: string, blocked: string[]) {
  const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const start = new Date(`${todayKey}T00:00:00+05:30`);
  const day = start.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(start.getTime() + mondayOffset * 86400000);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(monday.getTime() + i * 86400000);
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
    const next = new Date(date.getTime() + 86400000);
    const count = await prisma.booking.count({
      where: {
        providerId: ownerId,
        module: "GLOW_SPACE",
        resourceType: "SALON_SERVICE",
        startsAt: { gte: date, lt: next },
        status: { notIn: ["CANCELLED", "REJECTED"] },
      },
    });
    days.push({ date: key, count, blocked: blocked.includes(key), isToday: key === todayKey });
  }
  return days;
}

async function popularServices(ownerId: string, salonId: string) {
  const bookings = await prisma.booking.findMany({
    where: { providerId: ownerId, module: "GLOW_SPACE", resourceType: "SALON_SERVICE", status: { in: ["CONFIRMED", "COMPLETED"] } },
    select: { snapshot: true },
    take: 400,
  });
  const counts = new Map<string, number>();
  for (const booking of bookings) {
    const snap = booking.snapshot && typeof booking.snapshot === "object" && !Array.isArray(booking.snapshot) ? booking.snapshot as Record<string, unknown> : {};
    const name = typeof snap.serviceName === "string" ? snap.serviceName : "Service";
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const services = await prisma.salonService.findMany({ where: { salonId, active: true }, select: { name: true, priceMinor: true, category: true } });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count, category: services.find((item) => item.name === name)?.category || "" }));
}

export async function listProviderAppointments(ownerId: string, search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim();
  const status = search.get("status")?.trim();
  const service = search.get("service")?.trim();
  const stylistId = search.get("stylistId")?.trim();
  const from = search.get("from");
  const to = search.get("to");
  const where: Prisma.BookingWhereInput = {
    providerId: ownerId,
    module: "GLOW_SPACE",
    resourceType: "SALON_SERVICE",
    ...(status ? { status: status as Prisma.EnumBookingStatusFilter["equals"] } : {}),
    ...(stylistId ? { resourceId: stylistId } : {}),
    ...(from || to
      ? { startsAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59+05:30`) } : {}) } }
      : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { notes: { contains: q, mode: "insensitive" } },
            { member: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [total, rows, counts] = await prisma.$transaction([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: { member: { select: { id: true, name: true } }, paymentOrder: { select: { id: true, status: true, amountMinor: true } } },
      orderBy: { startsAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
    prisma.booking.groupBy({
      by: ["status"],
      where: { providerId: ownerId, module: "GLOW_SPACE", resourceType: "SALON_SERVICE" },
      _count: { _all: true },
      orderBy: { status: "asc" },
    }),
  ]);
  const items = rows
    .map(serializeBooking)
    .map((item, index) => ({ ...item, memberId: rows[index].member.id, paymentOrderId: rows[index].paymentOrder?.id || null, reference: rows[index].id.slice(0, 10).toUpperCase() }))
    .filter((item) => !service || item.serviceName.toLowerCase().includes(service.toLowerCase()));
  const tally = Object.fromEntries(counts.map((row) => [row.status, groupedCount(row._count)]));
  return { items, ...pageMeta(total, page.page, page.pageSize), tally };
}

export async function listGlowCustomers(ownerId: string, search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim();
  const bookings = await prisma.booking.findMany({
    where: {
      providerId: ownerId,
      module: "GLOW_SPACE",
      ...(q ? { member: { name: { contains: q, mode: "insensitive" } } } : {}),
    },
    include: { member: { select: { id: true, name: true } } },
    orderBy: { startsAt: "desc" },
  });
  const map = new Map<string, { id: string; name: string; total: number; completed: number; last: Date | null; next: Date | null }>();
  const now = Date.now();
  for (const booking of bookings) {
    const row = map.get(booking.memberId) || { id: booking.member.id, name: booking.member.name, total: 0, completed: 0, last: null, next: null };
    row.total += 1;
    if (booking.status === "COMPLETED") row.completed += 1;
    if (booking.startsAt.getTime() < now && (!row.last || booking.startsAt > row.last)) row.last = booking.startsAt;
    if (booking.startsAt.getTime() >= now && ["PENDING", "CONFIRMED"].includes(booking.status) && (!row.next || booking.startsAt < row.next)) row.next = booking.startsAt;
    map.set(booking.memberId, row);
  }
  const all = [...map.values()];
  return { items: all.slice(page.skip, page.skip + page.take), ...pageMeta(all.length, page.page, page.pageSize) };
}

export async function glowFinance(ownerId: string, search: URLSearchParams) {
  const page = paging(search);
  const range = search.get("range") || "30D";
  const from = rangeStart(range);
  const status = search.get("status")?.trim();
  const where: Prisma.PaymentOrderWhereInput = {
    module: "GLOW_SPACE",
    booking: { providerId: ownerId },
    ...(status ? { status: status as Prisma.EnumPaymentStatusFilter["equals"] } : {}),
    createdAt: { gte: from },
  };
  const [rows, total, paid] = await prisma.$transaction([
    prisma.paymentOrder.findMany({
      where,
      include: { booking: { select: { id: true, notes: true, snapshot: true, member: { select: { name: true } } } }, refunds: true },
      orderBy: { createdAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
    prisma.paymentOrder.count({ where }),
    prisma.paymentOrder.findMany({
      where: { module: "GLOW_SPACE", status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] }, booking: { providerId: ownerId } },
      include: { refunds: true },
    }),
  ]);
  const gross = paid.filter((row) => row.status === "PAID" || row.status === "PARTIALLY_REFUNDED").reduce((sum, row) => sum + row.amountMinor, 0);
  const refunds = paid.flatMap((row) => row.refunds).filter((row) => row.status === "REFUNDED" || row.status === "PAID").reduce((sum, row) => sum + row.amountMinor, 0);
  const commission = paid.reduce((sum, row) => sum + (row.appliedCommissionMinor || 0), 0);
  const net = paid.reduce((sum, row) => sum + (row.appliedProviderShareMinor ?? Math.max(0, row.amountMinor - (row.appliedCommissionMinor || 0))), 0);
  return {
    summary: {
      grossMinor: gross,
      refundMinor: refunds,
      commissionMinor: commission,
      netMinor: Math.max(0, net - refunds),
      eligibleMinor: 0,
      pendingPayoutMinor: Math.max(0, net - refunds),
      completedPayoutMinor: 0,
      settlement: "DEFERRED",
    },
    items: rows.map((row) => {
      const snap = row.booking?.snapshot && typeof row.booking.snapshot === "object" && !Array.isArray(row.booking.snapshot)
        ? row.booking.snapshot as Record<string, unknown>
        : {};
      return {
        id: row.id,
        bookingId: row.bookingId,
        reference: row.id.slice(0, 10).toUpperCase(),
        customer: row.booking?.member.name || "Member",
        service: typeof snap.serviceName === "string" ? snap.serviceName : row.booking?.notes || "Glow Space",
        grossMinor: row.amountMinor,
        discountMinor: typeof snap.discountMinor === "number" ? snap.discountMinor : 0,
        refundMinor: row.refunds.reduce((sum, refund) => sum + refund.amountMinor, 0),
        commissionMinor: row.appliedCommissionMinor || 0,
        netMinor: row.appliedProviderShareMinor ?? Math.max(0, row.amountMinor - (row.appliedCommissionMinor || 0)),
        status: row.status,
        provider: row.provider,
        settlement: "DEFERRED",
        createdAt: row.createdAt,
      };
    }),
    ...pageMeta(total, page.page, page.pageSize),
    range,
  };
}

export async function glowReviews(ownerId: string, search: URLSearchParams) {
  const page = paging(search);
  const rating = Number(search.get("rating") || "");
  const where: Prisma.ReviewWhereInput = {
    module: "GLOW_SPACE",
    subjectUserId: ownerId,
    ...(Number.isInteger(rating) && rating >= 1 && rating <= 5 ? { rating } : {}),
  };
  const [total, items, grouped, average] = await prisma.$transaction([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: { author: { select: { name: true } }, booking: { select: { notes: true, snapshot: true } } },
      orderBy: { createdAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
    prisma.review.groupBy({ by: ["rating"], where: { module: "GLOW_SPACE", subjectUserId: ownerId }, _count: { _all: true }, orderBy: { rating: "asc" } }),
    prisma.review.aggregate({ where: { module: "GLOW_SPACE", subjectUserId: ownerId }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  return {
    items: items.map((item) => ({
      id: item.id,
      rating: item.rating,
      comment: item.comment,
      createdAt: item.createdAt,
      author: item.author.name.split(" ")[0],
      reply: item.doctorReply,
      service: item.booking?.notes || "Service",
    })),
    distribution: Object.fromEntries(grouped.map((row) => [row.rating, groupedCount(row._count)])),
    average: average._count._all ? Math.round((average._avg.rating || 0) * 10) / 10 : null,
    count: average._count._all,
    ...pageMeta(total, page.page, page.pageSize),
  };
}

export async function memberGlowBookings(memberId: string) {
  const [bookings, packages] = await Promise.all([
    prisma.booking.findMany({
      where: { memberId, module: "GLOW_SPACE", resourceType: "SALON_SERVICE" },
      include: { provider: { select: { name: true } }, paymentOrder: true, review: { select: { id: true } } },
      orderBy: { startsAt: "desc" },
    }),
    prisma.salonPackagePurchase.findMany({
      where: { memberId },
      include: { package: true, salon: { select: { name: true, coverFileId: true } }, redemptions: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { bookings, packages };
}

export async function redeemGlowEntitlement(bookingId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.module !== "GLOW_SPACE" || booking.status !== "COMPLETED") return;
  const snap = booking.snapshot && typeof booking.snapshot === "object" && !Array.isArray(booking.snapshot) ? booking.snapshot as Record<string, unknown> : null;
  const purchaseId = typeof snap?.packagePurchaseId === "string" ? snap.packagePurchaseId : null;
  const serviceId = typeof snap?.serviceId === "string" ? snap.serviceId : null;
  if (!purchaseId || !serviceId) return;
  await prisma.$transaction(async (tx) => {
    const existing = await tx.salonPackageRedemption.findUnique({ where: { bookingId } });
    if (existing) return;
    const purchase = await tx.salonPackagePurchase.findUnique({ where: { id: purchaseId } });
    if (!purchase || purchase.status !== "ACTIVE") return;
    const entitlements = purchase.entitlements as Record<string, { total?: number }>;
    const total = Number(entitlements[serviceId]?.total || 0);
    const used = await tx.salonPackageRedemption.aggregate({ where: { purchaseId, serviceId }, _sum: { quantity: true } });
    if ((used._sum.quantity || 0) >= total) throw new AppError("Package credit is already used.", 409, "PACKAGE_EXHAUSTED");
    await tx.salonPackageRedemption.create({ data: { purchaseId, bookingId, serviceId, quantity: 1 } });
    const all = Object.entries(entitlements);
    const sums = await tx.salonPackageRedemption.groupBy({ by: ["serviceId"], where: { purchaseId }, _sum: { quantity: true } });
    const exhausted = all.every(([id, row]) => (sums.find((sum) => sum.serviceId === id)?._sum.quantity || 0) >= Number(row.total || 0));
    if (exhausted) await tx.salonPackagePurchase.update({ where: { id: purchaseId }, data: { status: "EXHAUSTED" } });
  });
}
