import type { ModuleKey, UserRole, VerificationStatus } from "@prisma/client";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";

const ROLE_FOR_MODULE: Partial<Record<ModuleKey, UserRole>> = {
  DOCTORS: "DOCTOR",
  LAWYERS: "LAWYER",
  FITNESS: "FITNESS_TRAINER",
  GLOW_SPACE: "SALON_OWNER",
  MARTIAL_ARTS: "MARTIAL_ARTS_CENTRE",
  EVENTS: "EVENT_HOST",
  ENTREPRENEURS: "ENTREPRENEUR",
  INVESTORS: "INVESTOR",
};

export async function ensureDraft(userId: string, module: ModuleKey) {
  return prisma.verificationRequest.upsert({
    where: { userId_module: { userId, module } },
    create: { userId, module, status: "INCOMPLETE" },
    update: {},
  });
}

export async function submitForReview(userId: string, module: ModuleKey) {
  const request = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module } },
    include: { documents: true },
  });
  if (!request) throw new AppError("Complete your profile before submitting it.", 400, "INCOMPLETE");
  if (!["DRAFT", "INCOMPLETE", "CHANGES_REQUESTED"].includes(request.status)) {
    throw new AppError("This application is already with the review team.", 409, "INVALID_STATE");
  }
  if (request.documents.length === 0) {
    throw new AppError("Upload at least one verification document.", 400, "DOCUMENT_REQUIRED");
  }
  if (module === "DOCTORS") {
    const profile = await prisma.doctorProfile.findUnique({ where: { userId } });
    if (!isDoctorProfileComplete(profile)) {
      throw new AppError("Complete the professional profile before submitting it for review.", 400, "INCOMPLETE");
    }
  }
  if (module === "LAWYERS") {
    const profile = await prisma.lawyerProfile.findUnique({ where: { userId } });
    const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
    if (!check.complete) {
      throw new AppError(`Cannot submit incomplete profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE");
    }
  }
  const updated = await prisma.verificationRequest.update({
    where: { id: request.id },
    data: { status: "PENDING_REVIEW", submittedAt: new Date() },
  });
  await prisma.verificationHistory.create({
    data: { requestId: request.id, actorId: userId, fromStatus: request.status, toStatus: "PENDING_REVIEW" },
  });
  await notifyAdmins({
    type: "PROFILE_SUBMITTED",
    title: "Partner profile submitted",
    body: "A partner submitted a profile for review.",
    href: queueHref(module),
  });
  await notify({
    userId,
    type: "PROFILE_SUBMITTED",
    title: "Profile submitted",
    body: "Your profile is pending review. You will be notified when it changes.",
    href: "/notifications",
  });
  return updated;
}

export async function reviewVerification(input: {
  actorId: string;
  requestId: string;
  decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "SUSPENDED";
  note?: string;
}) {
  const request = await prisma.verificationRequest.findUnique({ where: { id: input.requestId }, include: { user: true } });
  if (!request) throw new AppError("Verification request not found.", 404, "NOT_FOUND");
  const status = input.decision as VerificationStatus;
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.verificationRequest.update({
      where: { id: request.id },
      data: { status, reviewNote: input.note, reviewedAt: new Date(), reviewerId: input.actorId },
    });
    await tx.verificationHistory.create({
      data: {
        requestId: request.id,
        actorId: input.actorId,
        fromStatus: request.status,
        toStatus: status,
        note: input.note,
      },
    });
    if (status === "APPROVED") {
      if (request.module === "LAWYERS") {
        const lawyerProfile = await tx.lawyerProfile.findUnique({ where: { userId: request.userId } });
        const check = isLawyerProfileComplete(lawyerProfile as Parameters<typeof isLawyerProfileComplete>[0]);
        if (!check.complete) {
          throw new AppError(`Cannot approve incomplete lawyer profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE_PROFILE");
        }
      }
      await tx.user.update({ where: { id: request.userId }, data: { status: "ACTIVE" } });
    }
    if (status === "SUSPENDED") {
      await tx.user.update({ where: { id: request.userId }, data: { status: "SUSPENDED" } });
    }
    return row;
  });
  const type = status === "APPROVED" ? "APPROVED" : status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "REJECTED";
  await notify({
    userId: request.userId,
    type,
    title: `Profile ${status.replaceAll("_", " ").toLowerCase()}`,
    body: input.note?.slice(0, 180) || "Your verification status changed. Open your dashboard for details.",
    href: "/notifications",
  });
  await audit({
    actorId: input.actorId,
    action: `VERIFICATION_${status}`,
    resourceType: "VerificationRequest",
    resourceId: request.id,
    reason: input.note,
  });
  return updated;
}

export async function assertApproved(userId: string, module: ModuleKey) {
  const request = await prisma.verificationRequest.findFirst({
    where: { userId, module, status: "APPROVED", user: { status: "ACTIVE" } },
  });
  if (!request) throw new AppError("This profile is not available.", 404, "NOT_FOUND");
  return request;
}

export function queueHref(module: ModuleKey) {
  const map: Record<ModuleKey, string> = {
    DOCTORS: "/admin/pending-doctors",
    LAWYERS: "/admin/lawyer-verification",
    FITNESS: "/admin/pending-trainers",
    GLOW_SPACE: "/admin/pending-providers",
    MARTIAL_ARTS: "/admin/martialManagement",
    EVENTS: "/admin/pending-event-hosts",
    ENTREPRENEURS: "/admin/pending-entrepreneurs",
    INVESTORS: "/admin/investors",
  };
  return map[module];
}

export function moduleForRole(role: UserRole): ModuleKey | null {
  const found = Object.entries(ROLE_FOR_MODULE).find(([, value]) => value === role);
  return (found?.[0] as ModuleKey | undefined) ?? null;
}
