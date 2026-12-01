import { prisma } from "@/server/database/prisma";
import { CACHE_PREFIX, cacheTtl, withCache } from "@/server/redis/cache";

export async function memberSummary(userId: string) {
  const now = new Date();
  const [doctor, legal, fitness, glow, enrollments, registrations, notifications, payments, reviews] = await Promise.all([
    prisma.booking.findMany({ where: { memberId: userId, module: "DOCTORS" }, include: { provider: { select: { name: true } } }, orderBy: { startsAt: "desc" }, take: 8 }),
    prisma.booking.findMany({ where: { memberId: userId, module: "LAWYERS" }, include: { provider: { select: { name: true } } }, orderBy: { startsAt: "desc" }, take: 8 }),
    prisma.booking.findMany({ where: { memberId: userId, module: "FITNESS" }, include: { provider: { select: { name: true } } }, orderBy: { startsAt: "desc" }, take: 8 }),
    prisma.booking.findMany({ where: { memberId: userId, module: "GLOW_SPACE" }, include: { provider: { select: { name: true } } }, orderBy: { startsAt: "desc" }, take: 8 }),
    prisma.enrollment.findMany({ where: { memberId: userId }, include: { batch: { include: { program: { include: { centre: true } } } } }, take: 8 }),
    prisma.eventRegistration.findMany({ where: { memberId: userId }, include: { event: true }, take: 8 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.paymentOrder.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.review.findMany({ where: { authorId: userId }, take: 8 }),
  ]);
  const upcoming = [...doctor, ...legal, ...fitness, ...glow]
    .filter((item) => item.startsAt > now && ["CONFIRMED", "PENDING_PAYMENT", "PENDING"].includes(item.status))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return { doctor, legal, fitness, glow, enrollments, registrations, notifications, payments, reviews, upcoming };
}

export async function platformCounts() {
  return withCache(`${CACHE_PREFIX}:dash:platform`, cacheTtl.dashboard, () => loadPlatformCounts());
}

async function loadPlatformCounts() {
  const [doctors, lawyers, trainers, salons, centres, events, proposals, investors] = await Promise.all([
    prisma.verificationRequest.count({ where: { module: "DOCTORS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "LAWYERS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "FITNESS", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "GLOW_SPACE", status: "APPROVED" } }),
    prisma.verificationRequest.count({ where: { module: "MARTIAL_ARTS", status: "APPROVED" } }),
    prisma.event.count({ where: { status: "PUBLISHED", endsAt: { gt: new Date() } } }),
    prisma.proposal.count({ where: { status: "PUBLISHED" } }),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "APPROVED" } }),
  ]);
  return { doctors, lawyers, trainers, salons, centres, events, proposals, investors };
}
