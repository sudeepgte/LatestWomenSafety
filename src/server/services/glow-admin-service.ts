import type { Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta } from "@/lib/pagination";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";
import { prisma } from "@/server/database/prisma";

function paging(search: URLSearchParams) {
  const allowed = [10, 25, 50, 100];
  const raw = Number(search.get("pageSize") || 10);
  const pageSize = allowed.includes(raw) ? raw : 10;
  const page = Math.max(1, Number.parseInt(search.get("page") || "1", 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export async function glowAdminOverview() {
  const [providers, pending, approved, changes, rejected, suspended, services, appointments, completed, revenue, reviews] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "CHANGES_REQUESTED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "REJECTED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "SUSPENDED" } }),
    prisma.salonService.count({ where: { active: true, salon: { owner: { verificationRequests: { some: { module: "GLOW_SPACE", status: "APPROVED" } } } } } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE" } }),
    prisma.booking.count({ where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE", status: "COMPLETED" } }),
    prisma.paymentOrder.aggregate({ where: { module: "GLOW_SPACE", status: "PAID" }, _sum: { amountMinor: true, appliedCommissionMinor: true } }),
    prisma.review.count({ where: { module: "GLOW_SPACE" } }),
  ]);
  const queue = await prisma.verificationRequest.findMany({
    where: { module: "GLOW_SPACE", status: "PENDING_REVIEW" },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { submittedAt: "asc" },
    take: 6,
  });
  const recentBookings = await prisma.booking.findMany({
    where: { module: "GLOW_SPACE", resourceType: "SALON_SERVICE" },
    include: { member: { select: { name: true } }, provider: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 6,
  });
  const categories = await prisma.salonService.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { _count: { category: "desc" } }, take: 6 });
  return {
    metrics: {
      providers,
      pending,
      approved,
      changes,
      rejected,
      suspended,
      services,
      appointments,
      completed,
      revenueMinor: revenue._sum.amountMinor || 0,
      commissionMinor: revenue._sum.appliedCommissionMinor || 0,
      reviews,
    },
    queue: queue.map((row) => ({ id: row.id, name: row.user.name, email: row.user.email, submittedAt: row.submittedAt })),
    recentBookings: recentBookings.map((row) => ({
      id: row.id,
      member: row.member.name,
      provider: row.provider.name,
      status: row.status,
      startsAt: row.startsAt,
      amountMinor: row.amountMinor,
    })),
    categories: categories.map((row) => ({ category: row.category, count: row._count._all })),
  };
}

export async function glowAdminQueue(status: VerificationStatus, search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim();
  const where: Prisma.VerificationRequestWhereInput = {
    module: "GLOW_SPACE",
    status,
    ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } } : {}),
  };
  const [total, rows] = await prisma.$transaction([
    prisma.verificationRequest.count({ where }),
    prisma.verificationRequest.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true, phone: true } }, documents: true },
      orderBy: { updatedAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
  ]);
  const salons = await prisma.salon.findMany({
    where: { ownerId: { in: rows.map((row) => row.userId) } },
    select: { ownerId: true, name: true, city: true, providerType: true, photoFileId: true, profileData: true },
  });
  const salonMap = new Map(salons.map((salon) => [salon.ownerId, salon]));
  return {
    items: rows.map((row) => {
      const salon = salonMap.get(row.userId);
      const profile = mergeGlowProfile(salon?.profileData, { name: row.user.name });
      const assessment = assessGlowProfile(profile);
      return {
        id: row.id,
        userId: row.userId,
        name: row.user.name,
        email: row.user.email,
        phone: row.user.phone,
        salonName: salon?.name || profile.identity.businessName || row.user.name,
        city: salon?.city || profile.location.city,
        providerType: salon?.providerType || profile.identity.providerType,
        photoFileId: salon?.photoFileId || null,
        documents: row.documents.length,
        percent: assessment.percent,
        submittedAt: row.submittedAt,
        status: row.status,
      };
    }),
    ...pageMeta(total, page.page, page.pageSize),
    status,
  };
}

export async function glowAdminApplication(requestId: string) {
  const row = await prisma.verificationRequest.findFirst({
    where: { id: requestId, module: "GLOW_SPACE" },
    include: {
      user: true,
      documents: { include: { file: true } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!row) throw new AppError("Application not found.", 404, "NOT_FOUND");
  const salon = await prisma.salon.findUnique({
    where: { ownerId: row.userId },
    include: { services: true, stylists: true, gallery: true, blockedDates: true, offers: true, packages: true },
  });
  const profile = mergeGlowProfile(salon?.profileData, { name: row.user.name, phone: row.user.phone || "" });
  return { request: row, salon, profile, assessment: assessGlowProfile(profile) };
}

export async function glowAdminAppointments(search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim();
  const status = search.get("status")?.trim();
  const where: Prisma.BookingWhereInput = {
    module: "GLOW_SPACE",
    ...(status ? { status: status as Prisma.EnumBookingStatusFilter["equals"] } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { notes: { contains: q, mode: "insensitive" } },
            { member: { name: { contains: q, mode: "insensitive" } } },
            { provider: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: { member: { select: { name: true } }, provider: { select: { name: true } }, paymentOrder: { select: { status: true, amountMinor: true } } },
      orderBy: { startsAt: "desc" },
      skip: page.skip,
      take: page.take,
    }),
  ]);
  return {
    items: items.map((item) => ({
      id: item.id,
      member: item.member.name,
      provider: item.provider.name,
      service: item.notes || "Service",
      startsAt: item.startsAt,
      status: item.status,
      amountMinor: item.amountMinor,
      paymentStatus: item.paymentOrder?.status || null,
    })),
    ...pageMeta(total, page.page, page.pageSize),
  };
}

export async function glowAdminCatalog(search: URLSearchParams) {
  const page = paging(search);
  const q = search.get("q")?.trim();
  const [services, packages, offers] = await Promise.all([
    prisma.salonService.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { category: { contains: q, mode: "insensitive" } }] } : {},
      include: { salon: { select: { name: true, ownerId: true } } },
      orderBy: { name: "asc" },
      skip: page.skip,
      take: page.take,
    }),
    prisma.salonPackage.findMany({ include: { salon: { select: { name: true } } }, orderBy: { name: "asc" }, take: 50 }),
    prisma.salonOffer.findMany({ include: { salon: { select: { name: true } } }, orderBy: { title: "asc" }, take: 50 }),
  ]);
  const total = await prisma.salonService.count({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { category: { contains: q, mode: "insensitive" } }] } : {},
  });
  return { services, packages, offers, ...pageMeta(total, page.page, page.pageSize) };
}
