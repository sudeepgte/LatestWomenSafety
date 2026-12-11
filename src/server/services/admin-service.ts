import type { ModuleKey, Prisma, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { canAssignRole } from "@/lib/rbac";

const MODULE_ROLE: Record<ModuleKey, UserRole> = {
  DOCTORS: "DOCTOR",
  LAWYERS: "LAWYER",
  FITNESS: "FITNESS_TRAINER",
  GLOW_SPACE: "SALON_OWNER",
  MARTIAL_ARTS: "MARTIAL_ARTS_CENTRE",
  EVENTS: "EVENT_HOST",
  ENTREPRENEURS: "ENTREPRENEUR",
  INVESTORS: "INVESTOR",
  CREATOR_HUB: "MEMBER",
};

export async function adminOverview() {
  const [users, pending, bookings, paid, openTickets] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: true }),
    prisma.verificationRequest.groupBy({ by: ["module"], where: { status: "PENDING_REVIEW" }, _count: true }),
    prisma.booking.groupBy({ by: ["module", "status"], _count: true }),
    prisma.paymentOrder.aggregate({ where: { status: "PAID" }, _sum: { amountMinor: true }, _count: true }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }),
  ]);
  return { users, pending, bookings, paid, openTickets };
}

export async function listVerifications(module: ModuleKey, status?: string) {
  return prisma.verificationRequest.findMany({
    where: { module, ...(status ? { status: status as Prisma.EnumVerificationStatusFilter["equals"] } : {}) },
    include: { user: { select: { id: true, name: true, email: true, status: true, isDemo: true } }, documents: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
}

export async function listUsers(search: URLSearchParams) {
  const paging = pageParams(search.get("page"), 20);
  const role = search.get("role");
  const status = search.get("status");
  const q = search.get("q")?.trim();
  const where: Prisma.UserWhereInput = {
    ...(role ? { role: role as UserRole } : {}),
    ...(status ? { status: status as Prisma.UserWhereInput["status"] } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true, isDemo: true },
      orderBy: { createdAt: "desc" },
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function setUserStatus(actorId: string, actorRole: UserRole, userId: string, status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED", reason: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("User not found.", 404, "NOT_FOUND");
  if (user.role === "SUPER_ADMIN" || (user.role === "ADMIN" && actorRole !== "SUPER_ADMIN")) {
    throw new AppError("You cannot change this account.", 403, "FORBIDDEN");
  }
  const updated = await prisma.user.update({ where: { id: userId }, data: { status } });
  if (status !== "ACTIVE") await prisma.session.deleteMany({ where: { userId } });
  await audit({ actorId, action: `USER_${status}`, resourceType: "User", resourceId: userId, reason });
  return { id: updated.id, status: updated.status };
}

export async function createStaff(actorRole: UserRole, input: { name: string; email: string; password: string; role: "ADMIN" | "SUPER_ADMIN" }) {
  if (!canAssignRole(actorRole, input.role)) throw new AppError("You cannot create that role.", 403, "FORBIDDEN");
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
      role: input.role,
      status: "ACTIVE",
      emailVerified: true,
    },
  });
  return { id: user.id, email: user.email, role: user.role };
}

export { MODULE_ROLE };
