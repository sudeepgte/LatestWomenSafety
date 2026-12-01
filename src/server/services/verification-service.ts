import type { ModuleKey, Prisma, UserRole, VerificationStatus } from "@prisma/client";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";
import { assessTrainerProfile, mergeTrainerProfile } from "@/lib/fitness-profile";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { sendEmail } from "@/server/services/email-service";
import { sendFitnessEmail } from "@/server/email/fitness-email";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import { invalidateModuleRecord } from "@/server/redis/invalidate";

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
  if (!["DRAFT", "INCOMPLETE", "CHANGES_REQUESTED", "REJECTED"].includes(request.status)) {
    throw new AppError("This application is already with the review team.", 409, "INVALID_STATE");
  }
  if (module !== "LAWYERS" && request.documents.length === 0) {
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
  if (module === "FITNESS") {
    const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
    const check = assessTrainerProfile(mergeTrainerProfile(profile?.professionalData));
    if (!check.readyToSubmit) {
      throw new AppError(`Cannot submit incomplete profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE");
    }
  }
  const isResubmit = request.status === "CHANGES_REQUESTED" || request.status === "REJECTED";
  const updated = await prisma.verificationRequest.update({
    where: { id: request.id },
    data: { status: "PENDING_REVIEW", submittedAt: new Date() },
  });
  await prisma.verificationHistory.create({
    data: { requestId: request.id, actorId: userId, fromStatus: request.status, toStatus: "PENDING_REVIEW" },
  });
  if (module === "LAWYERS") {
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    if (owner) {
      const loginUrl = `${process.env.APP_ORIGIN || "http://localhost:3000"}/lawyer/login`;
      await sendEmail(
        owner.email,
        isResubmit
          ? "Fight D Fear — Lawyer Profile Resubmitted for Verification"
          : "Fight D Fear — Lawyer Profile Submitted for Verification",
        [
          `Dear Advocate ${owner.name},`,
          "",
          isResubmit
            ? "Your updated professional profile has been resubmitted for verification."
            : "Your professional profile has been submitted successfully to our team for verification.",
          "",
          `You will receive an update once our review is completed. Track your status at ${loginUrl}.`,
          "",
          "Best Regards,",
          "Fight D Fear Team",
        ].join("\n"),
      ).catch((err) => console.error("Failed to send lawyer submission email:", err));
    }
  }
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
  if ((input.decision === "REJECTED" || input.decision === "CHANGES_REQUESTED") && (!input.note || input.note.trim().length < 3)) {
    throw new AppError("Please provide a reason or instructions for this decision.", 400, "NOTE_REQUIRED");
  }
  if (input.decision === "APPROVED" && request.status === "APPROVED") {
    if (request.module === "FITNESS") {
      const trainerProfile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId: request.userId } });
      if (trainerProfile) {
        const data = mergeTrainerProfile(trainerProfile.professionalData);
        const check = assessTrainerProfile(data);
        if (!check.readyToSubmit) {
          throw new AppError(`Cannot publish an incomplete trainer profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE_PROFILE");
        }
        const published = mergeTrainerProfile(data);
        published.publicSnapshot = null;
        published.credentialReviewPending = false;
        data.publicSnapshot = published;
        data.credentialReviewPending = false;
        await prisma.fitnessTrainerProfile.update({
          where: { userId: request.userId },
          data: { professionalData: data as unknown as Prisma.InputJsonValue },
        });
        await audit({ actorId: input.actorId, action: "FITNESS_PROFILE_REPUBLISHED", resourceType: "FitnessTrainerProfile", resourceId: trainerProfile.id, reason: input.note });
      }
      await invalidateModuleRecord(request.module, request.userId);
      return request;
    }
    throw new AppError("This profile has already been approved.", 409, "ALREADY_APPROVED");
  }
  const status = input.decision as VerificationStatus;
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.verificationRequest.update({
      where: { id: request.id },
      data: { status, reviewNote: input.note?.trim() || null, reviewedAt: new Date(), reviewerId: input.actorId },
    });
    await tx.verificationHistory.create({
      data: {
        requestId: request.id,
        actorId: input.actorId,
        fromStatus: request.status,
        toStatus: status,
        note: input.note?.trim() || null,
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
      if (request.module === "FITNESS") {
        const trainerProfile = await tx.fitnessTrainerProfile.findUnique({ where: { userId: request.userId } });
        const data = mergeTrainerProfile(trainerProfile?.professionalData);
        const check = assessTrainerProfile(data);
        if (!check.readyToSubmit) {
          throw new AppError(`Cannot approve an incomplete trainer profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE_PROFILE");
        }
        const published = mergeTrainerProfile(data);
        published.publicSnapshot = null;
        published.credentialReviewPending = false;
        data.publicSnapshot = published;
        data.credentialReviewPending = false;
        if (trainerProfile) {
          await tx.fitnessTrainerProfile.update({
            where: { userId: request.userId },
            data: { professionalData: data as unknown as Prisma.InputJsonValue },
          });
        }
      }
      if (request.module === "LAWYERS") {
        const lp = await tx.lawyerProfile.findUnique({ where: { userId: request.userId } });
        if (lp?.professionalData && typeof lp.professionalData === "object") {
          const nextPd = { ...(lp.professionalData as Record<string, unknown>), approvalPopupSeen: false };
          await tx.lawyerProfile.update({
            where: { userId: request.userId },
            data: { professionalData: nextPd as Prisma.InputJsonValue },
          });
        }
      }
      await tx.user.update({ where: { id: request.userId }, data: { status: "ACTIVE" } });
      if (request.module === "DOCTORS") {
        const docProfile = await tx.doctorProfile.findUnique({ where: { userId: request.userId } });
        if (docProfile?.professionalData && typeof docProfile.professionalData === "object") {
          const nextPd = { ...(docProfile.professionalData as Record<string, unknown>), approvalPopupSeen: false };
          await tx.doctorProfile.update({
            where: { userId: request.userId },
            data: { professionalData: nextPd as Prisma.InputJsonValue },
          });
        }
      }
      if (request.module === "EVENTS") {
        await tx.eventHostProfile.updateMany({
          where: { userId: request.userId },
          data: { approvalAcknowledgedAt: null },
        });
      }
    }
    if ((status === "REJECTED" || status === "CHANGES_REQUESTED") && request.module === "LAWYERS") {
      const lp = await tx.lawyerProfile.findUnique({ where: { userId: request.userId } });
      if (lp?.professionalData && typeof lp.professionalData === "object") {
        const nextPd = { ...(lp.professionalData as Record<string, unknown>), approvalPopupSeen: false };
        await tx.lawyerProfile.update({
          where: { userId: request.userId },
          data: { professionalData: nextPd as Prisma.InputJsonValue },
        });
      }
    }
    if (status === "SUSPENDED" && request.module !== "FITNESS") {
      await tx.user.update({ where: { id: request.userId }, data: { status: "SUSPENDED" } });
    }
    return row;
  });

  if (status === "APPROVED" && request.module === "DOCTORS") {
    const displayName = request.user.name.replace(/^dr\.?\s+/i, "").trim() || request.user.name;
    const subject = "Congratulations! Your Doctor Profile Has Been Approved";
    const body = [
      `Dear Dr. ${displayName},`,
      "",
      "Great news! Our team has successfully reviewed and approved your professional profile on Fight D Fear.",
      "",
      "You can now access your doctor dashboard features, manage appointments, set your availability, and start accepting patient consultation bookings.",
      "",
      "Thank you for completing your professional profile and verification process.",
      "",
      "Best Regards,",
      "Fight D Fear Team",
    ].join("\n");
    await sendEmail(request.user.email, subject, body).catch((err) => {
      console.error("Failed to send doctor approval email:", err);
    });
  }

  if (request.module === "LAWYERS") {
    const loginUrl = `${process.env.APP_ORIGIN || "http://localhost:3000"}/lawyer/login`;
    let subject = "Fight D Fear — Lawyer Verification Update";
    let lines: string[] = [];
    if (status === "APPROVED") {
      subject = "Congratulations! Your Lawyer Profile Has Been Approved";
      lines = [
        `Dear Advocate ${request.user.name},`,
        "",
        "Congratulations! Your professional profile has been verified and approved by our team.",
        `You can now access your lawyer dashboard and manage consultations at ${loginUrl}.`,
      ];
    } else if (status === "REJECTED") {
      subject = "Fight D Fear — Lawyer Profile Verification Update";
      lines = [
        `Dear Advocate ${request.user.name},`,
        "",
        "Your professional profile could not be approved at this time.",
        `Reason: ${input.note || "Please contact support for details."}`,
        `Sign in at ${loginUrl} to review your profile.`,
      ];
    } else if (status === "CHANGES_REQUESTED") {
      subject = "Fight D Fear — Changes Requested on Your Lawyer Profile";
      lines = [
        `Dear Advocate ${request.user.name},`,
        "",
        "Our team has reviewed your professional profile and requested a few changes.",
        `Comments: ${input.note || "Please review and update your details."}`,
        `Sign in at ${loginUrl} to update and resubmit your profile.`,
      ];
    }
    if (lines.length > 0) {
      await sendEmail(
        request.user.email,
        subject,
        [...lines, "", "Best Regards,", "Fight D Fear Team"].join("\n"),
      ).catch((err) => console.error("Failed to send lawyer verification email:", err));
    }
  }

  if (request.module === "FITNESS") {
    const loginUrl = `${process.env.APP_ORIGIN || "http://localhost:3000"}/fitness/trainer/login`;
    if (status === "APPROVED") {
      await sendFitnessEmail(request.user.email, "Your Coach Studio profile has been approved", [
        `Dear ${request.user.name},`,
        "Your fitness trainer profile has been approved. Coach Studio tools and your public profile are now available.",
        `Sign in at ${loginUrl}.`,
      ]);
    } else if (status === "CHANGES_REQUESTED") {
      await sendFitnessEmail(request.user.email, "Changes requested on your coach profile", [
        `Dear ${request.user.name},`,
        "The review team asked for updates before your coach profile can be approved.",
        `Feedback: ${input.note || "Review the note in your verification page."}`,
        `Update and resubmit at ${loginUrl}.`,
      ]);
    } else if (status === "REJECTED") {
      await sendFitnessEmail(request.user.email, "Coach profile was not approved", [
        `Dear ${request.user.name},`,
        "Your coach profile was not approved.",
        `Reason: ${input.note || "See your verification page for the administrative reason."}`,
      ]);
    } else if (status === "SUSPENDED") {
      await sendFitnessEmail(request.user.email, "Coach Studio access suspended", [
        `Dear ${request.user.name},`,
        "Your Coach Studio cannot accept new bookings while it is suspended. Existing records are retained.",
        `Reason: ${input.note || "See your verification page."}`,
      ]);
    }
  }

  const type = status === "APPROVED" ? "APPROVED" : status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "REJECTED";
  await notify({
    userId: request.userId,
    type,
    title: `Profile ${status.replaceAll("_", " ").toLowerCase()}`,
    body: input.note?.slice(0, 180) || "Your verification status changed. Open your dashboard for details.",
    href: request.module === "FITNESS" ? "/fitness/trainer/verification-status" : "/notifications",
  });
  await audit({
    actorId: input.actorId,
    action: `VERIFICATION_${status}`,
    resourceType: "VerificationRequest",
    resourceId: request.id,
    reason: input.note,
  });
  await invalidateModuleRecord(request.module, request.userId);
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
