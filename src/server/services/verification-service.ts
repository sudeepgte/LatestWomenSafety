import type { ModuleKey, Prisma, UserRole, VerificationStatus } from "@prisma/client";
import { assessDoctorVerificationReadiness } from "@/lib/doctor-admin";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";
import { assessTrainerProfile, mergeTrainerProfile } from "@/lib/fitness-profile";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";
import { assessLawyerVerificationReadiness } from "@/lib/lawyer-admin";
import {
  isLawyerProfileComplete,
  LAWYER_MANDATORY_DOC_SLOTS,
} from "@/lib/lawyer-profile";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { sendEmail } from "@/server/services/email-service";
import { sendFitnessEmail } from "@/server/email/fitness-email";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";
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
    const uploadedKinds = new Set(request.documents.map((d) => d.kind));
    const missingDocs = LAWYER_MANDATORY_DOC_SLOTS.filter((slot) => !uploadedKinds.has(slot.kind)).map((s) => s.label);
    const modes = profile?.modes || "BOTH";
    if ((modes === "IN_PERSON" || modes === "BOTH") && !uploadedKinds.has("chamber_address_proof")) {
      missingDocs.push("Chamber / Office Address Proof");
    }
    if (missingDocs.length > 0) {
      throw new AppError(
        `Upload required verification documents before submitting: ${missingDocs.join(", ")}.`,
        400,
        "DOCUMENT_REQUIRED",
      );
    }
  }
  if (module === "FITNESS") {
    const profile = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
    const check = assessTrainerProfile(mergeTrainerProfile(profile?.professionalData));
    if (!check.readyToSubmit) {
      throw new AppError(`Cannot submit incomplete profile. Missing: ${check.missing.join(", ")}`, 400, "INCOMPLETE");
    }
  }
  if (module === "GLOW_SPACE") {
    const salon = await prisma.salon.findUnique({ where: { ownerId: userId } });
    const check = assessGlowProfile(mergeGlowProfile(salon?.profileData));
    if (!check.readyToSubmit) {
      throw new AppError(`Cannot submit incomplete profile. Missing: ${check.missing[0] || "required sections"}`, 400, "INCOMPLETE");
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
      const loginUrl = `${resolveAppOrigin()}/lawyer/login`;
      const lawyerSubmission = renderBrandedEmail({
        subject: isResubmit
          ? "Fight D Fear — Lawyer Profile Resubmitted for Verification"
          : "Fight D Fear — Lawyer Profile Submitted for Verification",
        moduleName: "Women Lawyers",
        heading: isResubmit ? "Profile Resubmitted" : "Profile Submitted for Verification",
        subHeading: "Your submission is in the administrative review queue",
        greeting: `Dear Advocate ${owner.name},`,
        statusLabel: "PENDING REVIEW",
        statusTone: "warning",
        paragraphs: [
          isResubmit
            ? "Your updated professional profile has been resubmitted for verification."
            : "Your professional profile has been submitted successfully to our team for verification.",
          "You will receive an email update as soon as our verification team completes its review.",
        ],
        ctaLabel: "Track Verification Status",
        ctaUrl: loginUrl,
      });
      await sendEmail({
        to: owner.email,
        subject: lawyerSubmission.subject,
        body: lawyerSubmission.text,
        html: lawyerSubmission.html,
        attachments: [lawyerSubmission.attachment],
      }).catch((err) => console.error("Failed to send lawyer submission email:", err));
    }
  }
  if (module === "MARTIAL_ARTS") {
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    const centre = await prisma.martialCentre.findUnique({ where: { ownerId: userId }, select: { name: true } });
    if (owner) {
      const submissionEmail = renderBrandedEmail({
        subject: isResubmit
          ? "Fight D Fear — Martial Arts Centre Resubmitted for Verification"
          : "Fight D Fear — Martial Arts Centre Submitted for Verification",
        moduleName: "Martial Arts",
        heading: isResubmit ? "Centre Profile Resubmitted" : "Centre Submitted for Verification",
        subHeading: "Your academy application is now in the review queue",
        greeting: `Hello ${owner.name},`,
        statusLabel: "PENDING REVIEW",
        statusTone: "warning",
        paragraphs: [
          isResubmit
            ? `Your updated profile for ${centre?.name || "your centre"} has been resubmitted for administrative verification.`
            : `Your profile for ${centre?.name || "your centre"} has been submitted to our verification team.`,
          "You will receive an email and in-app notification once our team reviews your academy details and documents.",
        ],
        ctaLabel: "Track Verification Status",
        ctaUrl: `${resolveAppOrigin()}/centres/verification-status`,
      });
      await sendEmail({
        to: owner.email,
        subject: submissionEmail.subject,
        body: submissionEmail.text,
        html: submissionEmail.html,
        attachments: [submissionEmail.attachment],
      }).catch((err) => console.error("Failed to send martial arts submission email:", err));
    }
  }
  if (module === "GLOW_SPACE") {
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    const salon = await prisma.salon.findUnique({ where: { ownerId: userId }, select: { name: true } });
    if (owner) {
      const submissionEmail = renderBrandedEmail({
        subject: "Fight D Fear — Glow Space Profile Submitted for Verification",
        moduleName: "Glow Space",
        heading: "Profile Submitted for Verification",
        subHeading: "Your Glow Space professional profile is in the review queue",
        greeting: `Hello ${owner.name},`,
        statusLabel: "PENDING REVIEW",
        statusTone: "warning",
        paragraphs: [
          `Your profile${salon?.name ? ` for ${salon.name}` : ""} has been submitted for administrator verification.`,
          "Operational booking tools stay locked until the profile is approved.",
        ],
        ctaLabel: "View Verification Status",
        ctaUrl: `${resolveAppOrigin()}/salons/verification-status`,
      });
      await sendEmail({
        to: owner.email,
        subject: submissionEmail.subject,
        body: submissionEmail.text,
        html: submissionEmail.html,
        attachments: [submissionEmail.attachment],
      }).catch((err) => console.error("Failed to send Glow Space submission email:", err));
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
  const request = await prisma.verificationRequest.findUnique({
    where: { id: input.requestId },
    include: { user: true, documents: { select: { id: true, kind: true } } },
  });
  if (!request) throw new AppError("Verification request not found.", 404, "NOT_FOUND");
  if ((input.decision === "REJECTED" || input.decision === "CHANGES_REQUESTED") && (!input.note || input.note.trim().length < 3)) {
    throw new AppError("Please provide a reason or instructions for this decision.", 400, "NOTE_REQUIRED");
  }
  if ((request.module === "DOCTORS" || request.module === "LAWYERS" || request.module === "MARTIAL_ARTS") && input.decision === "SUSPENDED" && (!input.note || input.note.trim().length < 3)) {
    throw new AppError("Please provide an administrative reason before suspending this partner.", 400, "NOTE_REQUIRED");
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
      if (request.module === "DOCTORS") {
        if (request.status === "CHANGES_REQUESTED") {
          throw new AppError(
            "Requested corrections remain unresolved. Wait for the doctor to update and resubmit the application before approving.",
            409,
            "CHANGES_PENDING",
          );
        }
        if (request.status === "REJECTED") {
          throw new AppError(
            "Rejected applications cannot be approved directly. Reopen for resubmission first so credentials can be re-verified.",
            409,
            "REOPEN_REQUIRED",
          );
        }
        const docProfile = await tx.doctorProfile.findUnique({ where: { userId: request.userId } });
        const readiness = assessDoctorVerificationReadiness(docProfile, request.documents, request.status);
        if (!docProfile || !readiness.profileComplete) {
          throw new AppError(
            readiness.approvalBlockedReason ||
              "Cannot approve doctor profile with incomplete mandatory professional credentials.",
            400,
            "INCOMPLETE_PROFILE",
          );
        }
        if (!readiness.hasUploadedDocuments || !readiness.hasAllRequiredDocs) {
          throw new AppError(
            readiness.approvalBlockedReason ||
              "Cannot approve doctor without mandatory uploaded verification documents.",
            400,
            "DOCUMENT_REQUIRED",
          );
        }
      }
      if (request.module === "LAWYERS") {
        if (request.status === "CHANGES_REQUESTED") {
          throw new AppError(
            "Requested corrections remain unresolved. Wait for the advocate to update and resubmit the application before approving.",
            409,
            "CHANGES_PENDING",
          );
        }
        if (request.status === "REJECTED") {
          throw new AppError(
            "Rejected advocate applications cannot be approved directly. Reopen for resubmission first so credentials can be re-verified.",
            409,
            "REOPEN_REQUIRED",
          );
        }
        const lawyerProfile = await tx.lawyerProfile.findUnique({ where: { userId: request.userId } });
        const readiness = assessLawyerVerificationReadiness(
          lawyerProfile as Parameters<typeof assessLawyerVerificationReadiness>[0],
          request.documents,
          request.status,
          request.user.phone,
        );
        if (!readiness.complete) {
          throw new AppError(
            `Cannot approve incomplete lawyer profile. Missing: ${readiness.missing.join(", ")}`,
            400,
            "INCOMPLETE_PROFILE",
          );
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
      if (request.module === "MARTIAL_ARTS") {
        if (request.status === "CHANGES_REQUESTED") {
          throw new AppError(
            "Requested corrections remain unresolved. Wait for the centre to update and resubmit its application before approving.",
            409,
            "CHANGES_PENDING",
          );
        }
        if (request.status === "REJECTED") {
          throw new AppError(
            "Rejected centre applications cannot be approved directly. Reopen for review or resubmission first.",
            409,
            "REOPEN_REQUIRED",
          );
        }
        const centre = await tx.martialCentre.findUnique({ where: { ownerId: request.userId } });
        const hasDocs = request.documents.length > 0;
        if (!centre || !centre.name?.trim() || !centre.city?.trim() || !centre.address?.trim() || !hasDocs) {
          throw new AppError(
            "Cannot approve an incomplete martial arts centre profile or one missing verification documents.",
            400,
            "INCOMPLETE_PROFILE",
          );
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

  if (request.module === "DOCTORS") {
    const displayName = request.user.name.replace(/^dr\.?\s+/i, "").trim() || request.user.name;
    const statusUrl = `${resolveAppOrigin()}/doctors/verification-status`;
    let doctorEmail: ReturnType<typeof renderBrandedEmail> | null = null;
    if (status === "APPROVED") {
      doctorEmail = renderBrandedEmail({
        subject: "Congratulations! Your Doctor Profile Has Been Approved",
        moduleName: "Women Doctors",
        heading: "Doctor Profile Approved!",
        subHeading: "Your practice is now verified on Fight D Fear",
        greeting: `Dear Dr. ${displayName},`,
        statusLabel: "APPROVED",
        statusTone: "success",
        paragraphs: [
          "Great news! Our team has successfully reviewed and approved your professional profile and medical credentials on Fight D Fear.",
          "You can now access your doctor dashboard features, manage appointments, set your availability, and start accepting patient consultation bookings.",
        ],
        ctaLabel: "Open Doctor Dashboard",
        ctaUrl: `${resolveAppOrigin()}/doctors/dashboard`,
      });
    } else if (status === "CHANGES_REQUESTED") {
      doctorEmail = renderBrandedEmail({
        subject: "Fight D Fear — Changes Requested on Your Doctor Application",
        moduleName: "Women Doctors",
        heading: "Corrections Requested",
        subHeading: "Action needed to complete medical credential verification",
        greeting: `Dear Dr. ${displayName},`,
        statusLabel: "CHANGES REQUESTED",
        statusTone: "warning",
        paragraphs: [
          "Our healthcare verification team reviewed your profile and requires updates before approval can proceed.",
          `Administrator Feedback: ${input.note || "Please review the requested corrections in your Doctor Portal."}`,
          "Once you update and resubmit your application, our team will re-verify your credentials.",
        ],
        ctaLabel: "Review Requested Changes",
        ctaUrl: statusUrl,
      });
    } else if (status === "REJECTED") {
      doctorEmail = renderBrandedEmail({
        subject: "Fight D Fear — Doctor Application Verification Update",
        moduleName: "Women Doctors",
        heading: "Application Not Approved",
        subHeading: "Outcome of your healthcare verification review",
        greeting: `Dear Dr. ${displayName},`,
        statusLabel: "REJECTED",
        statusTone: "danger",
        paragraphs: [
          "We regret that your doctor verification application could not be approved at this time.",
          `Reason: ${input.note || "Please review the administrative feedback in your Doctor Portal."}`,
        ],
        ctaLabel: "View Verification Status",
        ctaUrl: statusUrl,
      });
    } else if (status === "SUSPENDED") {
      doctorEmail = renderBrandedEmail({
        subject: "Fight D Fear — Doctor Account Verification Suspended",
        moduleName: "Women Doctors",
        heading: "Practice Listing Suspended",
        subHeading: "Your public doctor profile is temporarily inactive",
        greeting: `Dear Dr. ${displayName},`,
        statusLabel: "SUSPENDED",
        statusTone: "danger",
        paragraphs: [
          "Your doctor verification status has been temporarily suspended by platform administration. Existing consultation and financial records remain preserved.",
          `Reason: ${input.note || "Please review the details in your Doctor Portal."}`,
        ],
        ctaLabel: "Check Verification Status",
        ctaUrl: statusUrl,
      });
    }
    if (doctorEmail) {
      await sendEmail({
        to: request.user.email,
        subject: doctorEmail.subject,
        body: doctorEmail.text,
        html: doctorEmail.html,
        attachments: [doctorEmail.attachment],
      }).catch((err) => {
        console.error("Failed to send doctor verification email:", err);
      });
    }
  }

  if (request.module === "LAWYERS") {
    const loginUrl = `${resolveAppOrigin()}/lawyer/login`;
    let renderedLawyer: ReturnType<typeof renderBrandedEmail> | null = null;
    if (status === "APPROVED") {
      renderedLawyer = renderBrandedEmail({
        subject: "Congratulations! Your Lawyer Profile Has Been Approved",
        moduleName: "Women Lawyers",
        heading: "Lawyer Profile Approved!",
        subHeading: "Your legal profile is now verified on Fight D Fear",
        greeting: `Dear Advocate ${request.user.name},`,
        statusLabel: "APPROVED",
        statusTone: "success",
        paragraphs: [
          "Congratulations! Your professional profile has been verified and approved by our team.",
          "You can now access your lawyer dashboard and manage client consultations.",
        ],
        ctaLabel: "Open Lawyer Dashboard",
        ctaUrl: loginUrl,
      });
    } else if (status === "REJECTED") {
      renderedLawyer = renderBrandedEmail({
        subject: "Fight D Fear — Lawyer Profile Verification Update",
        moduleName: "Women Lawyers",
        heading: "Verification Update",
        subHeading: "Your profile could not be approved at this time",
        greeting: `Dear Advocate ${request.user.name},`,
        statusLabel: "NOT APPROVED",
        statusTone: "danger",
        paragraphs: [
          "Your professional profile could not be approved at this time.",
          `Reason: ${input.note || "Please contact support for details."}`,
        ],
        ctaLabel: "Review Profile",
        ctaUrl: loginUrl,
      });
    } else if (status === "CHANGES_REQUESTED") {
      renderedLawyer = renderBrandedEmail({
        subject: "Fight D Fear — Changes Requested on Your Lawyer Profile",
        moduleName: "Women Lawyers",
        heading: "Changes Requested",
        subHeading: "Action needed to complete verification",
        greeting: `Dear Advocate ${request.user.name},`,
        statusLabel: "CHANGES REQUESTED",
        statusTone: "warning",
        paragraphs: [
          "Our team has reviewed your professional profile and requested a few updates.",
          `Comments: ${input.note || "Please review and update your details."}`,
        ],
        ctaLabel: "Update & Resubmit Profile",
        ctaUrl: loginUrl,
      });
    } else if (status === "SUSPENDED") {
      renderedLawyer = renderBrandedEmail({
        subject: "Fight D Fear — Advocate Verification Account Suspended",
        moduleName: "Women Lawyers",
        heading: "Advocate Listing Suspended",
        subHeading: "Your public legal profile is temporarily inactive",
        greeting: `Dear Advocate ${request.user.name},`,
        statusLabel: "SUSPENDED",
        statusTone: "danger",
        paragraphs: [
          "Your advocate verification status has been temporarily suspended by platform administration. Existing consultation and legal matter records remain preserved.",
          `Reason: ${input.note || "Please review the administrative details in your Lawyer Portal."}`,
        ],
        ctaLabel: "View Verification Status",
        ctaUrl: `${resolveAppOrigin()}/lawyer/verification-status`,
      });
    }
    if (renderedLawyer) {
      await sendEmail({
        to: request.user.email,
        subject: renderedLawyer.subject,
        body: renderedLawyer.text,
        html: renderedLawyer.html,
        attachments: [renderedLawyer.attachment],
      }).catch((err) => console.error("Failed to send lawyer verification email:", err));
    }
  }

  if (request.module === "FITNESS") {
    const loginUrl = `${resolveAppOrigin()}/fitness/trainer/login`;
    if (status === "APPROVED") {
      await sendFitnessEmail({
        to: request.user.email,
        subject: "Your Coach Studio profile has been approved",
        heading: "Coach Studio Approved!",
        subHeading: "Your Fitness Trainer profile is now live",
        greeting: `Hello Coach ${request.user.name},`,
        statusLabel: "APPROVED",
        statusTone: "success",
        paragraphs: [
          "Your fitness trainer profile has been approved. Coach Studio tools and your public profile are now available.",
        ],
        ctaLabel: "Open Coach Studio",
        ctaUrl: loginUrl,
      });
    } else if (status === "CHANGES_REQUESTED") {
      await sendFitnessEmail({
        to: request.user.email,
        subject: "Changes requested on your coach profile",
        heading: "Changes Requested",
        subHeading: "Please update your Coach Studio profile",
        greeting: `Hello Coach ${request.user.name},`,
        statusLabel: "CHANGES REQUESTED",
        statusTone: "warning",
        paragraphs: [
          "The review team asked for updates before your coach profile can be approved.",
          `Feedback: ${input.note || "Review the note in your verification page."}`,
        ],
        ctaLabel: "Update & Resubmit Profile",
        ctaUrl: loginUrl,
      });
    } else if (status === "REJECTED") {
      await sendFitnessEmail({
        to: request.user.email,
        subject: "Coach profile was not approved",
        heading: "Profile Not Approved",
        subHeading: "Fitness Trainer verification update",
        greeting: `Hello Coach ${request.user.name},`,
        statusLabel: "REJECTED",
        statusTone: "danger",
        paragraphs: [
          "Your coach profile was not approved.",
          `Reason: ${input.note || "See your verification page for the administrative reason."}`,
        ],
        ctaLabel: "View Verification Status",
        ctaUrl: loginUrl,
      });
    } else if (status === "SUSPENDED") {
      await sendFitnessEmail({
        to: request.user.email,
        subject: "Coach Studio access suspended",
        heading: "Coach Studio Suspended",
        subHeading: "Your profile is temporarily restricted",
        greeting: `Hello Coach ${request.user.name},`,
        statusLabel: "SUSPENDED",
        statusTone: "danger",
        paragraphs: [
          "Your Coach Studio cannot accept new bookings while it is suspended. Existing records are retained.",
          `Reason: ${input.note || "See your verification page."}`,
        ],
        ctaLabel: "View Verification Status",
        ctaUrl: loginUrl,
      });
    }
  }

  if (request.module === "MARTIAL_ARTS") {
    const loginUrl = `${resolveAppOrigin()}/centres/login`;
    const martialEmail = renderBrandedEmail({
      subject: status === "APPROVED" ? "Your Martial Arts Centre Has Been Approved" : "Martial Arts Centre Verification Update",
      moduleName: "Martial Arts",
      heading: status === "APPROVED" ? "Centre Approved" : "Verification Update",
      greeting: `Hello ${request.user.name},`,
      statusLabel: status.replaceAll("_", " "),
      statusTone: status === "APPROVED" ? "success" : status === "CHANGES_REQUESTED" ? "warning" : "danger",
      paragraphs: [
        status === "APPROVED"
          ? "Your centre can now publish programs, review trainee applications, and record attendance."
          : `Status: ${status.replaceAll("_", " ")}. ${input.note || "Open your centre profile for the review note."}`,
        "This approval is a Fight D Fear platform review. It is not an external federation accreditation.",
      ],
      ctaLabel: status === "APPROVED" ? "Open Centre Hub" : "Review Centre Profile",
      ctaUrl: status === "APPROVED" ? `${resolveAppOrigin()}/centres/dashboard` : loginUrl,
    });
    await sendEmail({
      to: request.user.email,
      subject: martialEmail.subject,
      body: martialEmail.text,
      html: martialEmail.html,
      attachments: [martialEmail.attachment],
    }).catch((err) => console.error("Failed to send martial arts verification email:", err));
  }

  if (request.module === "GLOW_SPACE") {
    const glowEmail = renderBrandedEmail({
      subject: status === "APPROVED" ? "Your Glow Space Profile Has Been Approved" : "Glow Space Verification Update",
      moduleName: "Glow Space",
      heading: status === "APPROVED" ? "Profile Approved" : "Verification Update",
      subHeading: "Fight D Fear Glow Space",
      greeting: `Hello ${request.user.name},`,
      statusLabel: status.replaceAll("_", " "),
      statusTone: status === "APPROVED" ? "success" : status === "CHANGES_REQUESTED" ? "warning" : "danger",
      paragraphs: [
        status === "APPROVED"
          ? "Your Glow Space profile is approved. You can open the studio dashboard and manage services, availability, and appointments."
          : input.note || "Your Glow Space application was updated. Open verification status for the administrator note.",
      ],
      ctaLabel: status === "APPROVED" ? "Open Glow Space" : "Review Profile",
      ctaUrl: status === "APPROVED" ? `${resolveAppOrigin()}/salons/dashboard` : `${resolveAppOrigin()}/salons/verification-status`,
    });
    await sendEmail({
      to: request.user.email,
      subject: glowEmail.subject,
      body: glowEmail.text,
      html: glowEmail.html,
      attachments: [glowEmail.attachment],
    }).catch((err) => console.error("Failed to send Glow Space verification email:", err));
  }

  const type = status === "APPROVED" ? "APPROVED" : status === "CHANGES_REQUESTED" ? "CHANGES_REQUESTED" : "REJECTED";
  await notify({
    userId: request.userId,
    type,
    title: `Profile ${status.replaceAll("_", " ").toLowerCase()}`,
    body: input.note?.slice(0, 180) || "Your verification status changed. Open your dashboard for details.",
    href: request.module === "DOCTORS"
      ? status === "APPROVED"
        ? "/doctors/dashboard"
        : status === "CHANGES_REQUESTED"
          ? "/doctors/profile-completion"
          : "/doctors/verification-status"
      : request.module === "LAWYERS"
        ? status === "APPROVED" ? "/lawyer/dashboard" : "/lawyer/verification-status"
        : request.module === "FITNESS"
          ? "/fitness/trainer/verification-status"
          : request.module === "MARTIAL_ARTS"
            ? "/centres/verification-status"
            : request.module === "GLOW_SPACE"
              ? status === "APPROVED"
                ? "/salons/dashboard"
                : "/salons/verification-status"
              : "/notifications",
    email: request.module !== "MARTIAL_ARTS" && request.module !== "DOCTORS" && request.module !== "LAWYERS" && request.module !== "GLOW_SPACE",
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
    LAWYERS: "/admin/pending-lawyers",
    FITNESS: "/admin/pending-trainers",
    GLOW_SPACE: "/admin/pending-providers",
    MARTIAL_ARTS: "/admin/martial-pending",
    EVENTS: "/admin/pending-event-hosts",
    ENTREPRENEURS: "/admin/pending-entrepreneurs",
    INVESTORS: "/admin/investors",
    CREATOR_HUB: "/admin/creator-hub-overview",
  };
  return map[module];
}

export function moduleForRole(role: UserRole): ModuleKey | null {
  const found = Object.entries(ROLE_FOR_MODULE).find(([, value]) => value === role);
  return (found?.[0] as ModuleKey | undefined) ?? null;
}
