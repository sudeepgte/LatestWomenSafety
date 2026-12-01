import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import {
  assessTrainerProfile,
  derivedModes,
  designationLabel,
  emptyTrainerProfile,
  isBlockedDate,
  istDateKey,
  istMinutes,
  mergeTrainerProfile,
  primaryCategory,
  publicTrainerView,
  scrubIncomingPayout,
  weekdayName,
  type TrainerProfessionalData,
} from "@/lib/fitness-profile";
import { WEEKDAYS } from "@/lib/locations";
import { prisma } from "@/server/database/prisma";
import { sendFitnessEmail } from "@/server/email/fitness-email";
import { audit } from "@/server/services/audit-service";
import { notifyAdmins } from "@/server/services/notification-service";
import { replaceAvailability } from "@/server/services/schedule-service";
import { submitForReview } from "@/server/services/verification-service";
import { invalidateMarketplace } from "@/server/redis/invalidate";

const MATERIAL_SECTIONS = new Set(["identity", "documents"]);

function snapshotOf(data: TrainerProfessionalData) {
  const copy = mergeTrainerProfile(data);
  copy.publicSnapshot = null;
  copy.credentialReviewPending = false;
  return copy;
}

async function assertAvailabilityKeepsBookings(userId: string, data: TrainerProfessionalData) {
  const bookings = await prisma.booking.findMany({
    where: {
      providerId: userId,
      module: "FITNESS",
      startsAt: { gt: new Date() },
      status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"] },
    },
    select: { id: true, startsAt: true, endsAt: true },
  });
  const conflicts = bookings.filter((booking) => !bookingFits(data, booking.startsAt, booking.endsAt));
  if (conflicts.length) {
    throw new AppError(
      `These confirmed or pending bookings fall outside the new hours or blocked dates: ${conflicts.map((item) => item.id.slice(0, 8)).join(", ")}. Reschedule or cancel them before saving this availability.`,
      409,
      "BOOKINGS_AFFECTED",
    );
  }
}

function bookingFits(data: TrainerProfessionalData, startsAt: Date, endsAt: Date) {
  const key = istDateKey(startsAt);
  if (isBlockedDate(data, key)) return false;
  const day = weekdayName(startsAt);
  const schedule = data.availability.days[day];
  if (!schedule?.enabled) return false;
  const start = istMinutes(startsAt);
  const end = istMinutes(endsAt);
  return schedule.shifts.some((shift) => {
    const open = shift.start.split(":").map(Number);
    const close = shift.end.split(":").map(Number);
    const openMin = open[0] * 60 + open[1];
    const closeMin = close[0] * 60 + close[1];
    return start >= openMin && end <= closeMin;
  });
}

export async function getTrainerWorkspace(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, phone: true, emailVerified: true, phoneVerified: true, status: true },
  });
  if (!user) throw new AppError("Account not found.", 404, "NOT_FOUND");
  const [profile, verification] = await Promise.all([
    prisma.fitnessTrainerProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "FITNESS" } },
      include: { history: { orderBy: { createdAt: "desc" }, take: 12 } },
    }),
  ]);
  const data = mergeTrainerProfile(profile?.professionalData, { name: user.name, phone: user.phone || "" });
  if (!data.identity.fullName) data.identity.fullName = user.name;
  if (!data.identity.phone && user.phone) data.identity.phone = user.phone;
  const assessment = assessTrainerProfile(data);
  return {
    user: { name: user.name, email: user.email, phone: user.phone, emailVerified: user.emailVerified, phoneVerified: user.phoneVerified, status: user.status },
    onlineActive: profile?.onlineActive ?? false,
    verification: verification
      ? { status: verification.status, reviewNote: verification.reviewNote, submittedAt: verification.submittedAt, history: verification.history }
      : null,
    profile: data,
    completion: assessment,
    publicPreview: publicTrainerView(data),
  };
}

export async function saveTrainerSection(userId: string, section: string, patch: unknown) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "FITNESS_TRAINER") throw new AppError("Trainer access is required.", 403, "FORBIDDEN");
  const existing = await prisma.fitnessTrainerProfile.findUnique({ where: { userId } });
  const current = mergeTrainerProfile(existing?.professionalData, { name: user.name, phone: user.phone || "" });
  const incoming = patch && typeof patch === "object" ? (patch as Record<string, unknown>) : {};
  if (section === "identity") {
    const identity = (incoming.identity || incoming) as Record<string, unknown>;
    if (identity.email && String(identity.email).toLowerCase() !== user.email.toLowerCase()) {
      throw new AppError("The verified email address cannot be changed here.", 400, "EMAIL_LOCKED");
    }
    const nextPhone = String(identity.phone || current.identity.phone || "");
    if (user.phone && nextPhone.replace(/\s/g, "") !== user.phone.replace(/\s/g, "")) {
      throw new AppError("Changing the verified registration mobile number needs a separate contact verification. Keep the registered number, or contact support.", 400, "PHONE_VERIFICATION_REQUIRED");
    }
  }
  let payoutError: string | null = null;
  if (section === "payout") {
    const rawPayout = (incoming.payout && typeof incoming.payout === "object" ? incoming.payout : incoming) as Record<string, unknown>;
    const scrubbed = scrubIncomingPayout({ payout: rawPayout }, current.payout);
    payoutError = scrubbed.error;
    const mergedPayout = mergeTrainerProfile({
      ...current,
      payout: {
        ...current.payout,
        bankName: String(rawPayout.bankName ?? current.payout.bankName),
        accountHolder: String(rawPayout.accountHolder ?? current.payout.accountHolder),
        ifsc: String(rawPayout.ifsc ?? current.payout.ifsc),
        accountType: String(rawPayout.accountType ?? current.payout.accountType),
        upiId: String(rawPayout.upiId ?? current.payout.upiId),
        deferred: rawPayout.deferred !== false,
        accountLast4: scrubbed.payout.accountLast4,
      },
    }).payout;
    current.payout = mergedPayout;
  }
  if (payoutError) throw new AppError(payoutError, 400, "VALIDATION_ERROR");
  const mergedInput = {
    ...current,
    publicSnapshot: current.publicSnapshot,
    credentialReviewPending: current.credentialReviewPending,
    [section]: incoming[section] ?? incoming,
  };
  if (section === "payout") mergedInput.payout = current.payout;
  const data = mergeTrainerProfile(mergedInput, { name: user.name, phone: user.phone || "" });
  if (!data.identity.fullName) data.identity.fullName = user.name;
  if (section === "gallery") {
    const fileIds = data.gallery.images.map((img) => img.fileId).filter(Boolean);
    if (fileIds.length > 0) {
      const ownedFiles = await prisma.uploadedFile.findMany({
        where: {
          id: { in: fileIds },
          ownerId: userId,
          visibility: "PUBLIC",
          mimeType: { startsWith: "image/" },
        },
        select: { id: true },
      });
      const validIds = new Set(ownedFiles.map((f) => f.id));
      if (fileIds.some((id) => !validIds.has(id))) {
        throw new AppError("One or more gallery images are invalid or do not belong to your account.", 403, "INVALID_GALLERY_IMAGE");
      }
    }
    let coverAssigned = false;
    data.gallery.images = data.gallery.images.map((img) => {
      if (img.cover && img.authorized && !coverAssigned) {
        coverAssigned = true;
        return img;
      }
      return { ...img, cover: false };
    });
  }
  if (section === "availability") await assertAvailabilityKeepsBookings(userId, data);

  const verification = await prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "FITNESS" } } });
  const approved = verification?.status === "APPROVED";
  if (approved && MATERIAL_SECTIONS.has(section)) {
    data.credentialReviewPending = true;
    data.publicSnapshot = current.publicSnapshot ? snapshotOf(mergeTrainerProfile(current.publicSnapshot)) : snapshotOf(current);
    await notifyAdmins({
      type: "PROFILE_SUBMITTED",
      title: "Trainer credential update",
      body: `${user.name} updated professional credentials. Public profile stays on the last approved version until you review it.`,
      href: `/admin/trainer-application/${userId}`,
    });
  } else if (approved) {
    const published = snapshotOf(data);
    if (data.credentialReviewPending && current.publicSnapshot) {
      const previous = mergeTrainerProfile(current.publicSnapshot);
      published.identity = previous.identity;
      published.documents = previous.documents;
    }
    data.publicSnapshot = published;
  }

  const categories = [primaryCategory(data), ...data.categories.additional].filter(Boolean);
  const saved = await prisma.fitnessTrainerProfile.upsert({
    where: { userId },
    create: {
      userId,
      specializations: categories.join(", ") || "General Fitness",
      certifications: data.documents.certifications.map((cert) => cert.name).filter(Boolean).join(", ") || "Pending",
      experienceYears: Number.isInteger(data.identity.experienceYears) ? data.identity.experienceYears : 0,
      city: data.location.city || "Online",
      bio: data.bio.short || data.bio.detailed || "Draft profile",
      sessionFeeMinor: existing?.sessionFeeMinor ?? 0,
      modes: derivedModes(data),
      professionalData: data as unknown as Prisma.InputJsonValue,
    },
    update: {
      specializations: categories.join(", ") || "General Fitness",
      certifications: data.documents.certifications.map((cert) => cert.name).filter(Boolean).join(", ") || existing?.certifications || "Pending",
      experienceYears: Number.isInteger(data.identity.experienceYears) ? data.identity.experienceYears : 0,
      city: data.location.city || existing?.city || "Online",
      bio: data.bio.short || data.bio.detailed || existing?.bio || "Draft profile",
      modes: derivedModes(data),
      professionalData: data as unknown as Prisma.InputJsonValue,
    },
  });

  if (section === "availability") {
    const dayNumber = Object.fromEntries(WEEKDAYS.map((day) => [day.label, day.dayOfWeek]));
    const rules = Object.entries(data.availability.days).flatMap(([label, schedule]) => {
      if (!schedule.enabled) return [];
      return schedule.shifts.map((shift) => {
        const [sh, sm] = shift.start.split(":").map(Number);
        const [eh, em] = shift.end.split(":").map(Number);
        return {
          dayOfWeek: dayNumber[label] ?? 1,
          startMinute: sh * 60 + sm,
          endMinute: eh * 60 + em,
          slotMinutes: data.availability.sessionMinutes || 60,
        };
      });
    });
    if (rules.length) await replaceAvailability(userId, saved.id, rules);
  }

  const assessment = assessTrainerProfile(data);
  if (verification && ["DRAFT", "INCOMPLETE"].includes(verification.status) && assessment.percent > 0) {
    await prisma.verificationRequest.update({ where: { id: verification.id }, data: { status: "INCOMPLETE" } });
  }
  await invalidateMarketplace("fitness", userId);
  return { completion: assessment, credentialReviewPending: Boolean(data.credentialReviewPending) };
}

export async function submitTrainerApplication(userId: string) {
  const workspace = await getTrainerWorkspace(userId);
  if (!workspace.completion.readyToSubmit) {
    throw new AppError(`Complete the required profile details before submission. Missing: ${workspace.completion.missing.join(", ")}`, 400, "INCOMPLETE");
  }
  const submitted = await submitForReview(userId, "FITNESS");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
  if (user) {
    await sendFitnessEmail(user.email, "Coach profile submitted for review", [
      `Dear ${user.name},`,
      "Your Coach Studio profile has been submitted for administrative review.",
      "It is not public and it is not approved automatically. You can follow the status from your verification page.",
    ]);
  }
  await audit({ actorId: userId, action: "FITNESS_PROFILE_SUBMITTED", resourceType: "VerificationRequest", resourceId: submitted.id });
  return submitted;
}

export async function setTrainerOnline(userId: string, onlineActive: boolean) {
  const verification = await prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "FITNESS" } } });
  if (verification?.status !== "APPROVED") {
    throw new AppError("Active coaching availability is available after your profile is approved.", 403, "NOT_APPROVED");
  }
  const profile = await prisma.fitnessTrainerProfile.update({ where: { userId }, data: { onlineActive } });
  await audit({
    actorId: userId,
    action: onlineActive ? "TRAINER_ACTIVE" : "TRAINER_OFFLINE",
    resourceType: "FitnessTrainerProfile",
    resourceId: profile.id,
    reason: "Active means the coach is accepting new personal and upcoming-session requests. Existing bookings stay in place. The approved public profile remains visible.",
  });
  await invalidateMarketplace("fitness", userId);
  return { onlineActive: profile.onlineActive };
}

export async function assertTrainerOperational(userId: string) {
  const [user, verification, profile] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "FITNESS" } } }),
    prisma.fitnessTrainerProfile.findUnique({ where: { userId } }),
  ]);
  if (!user || user.role !== "FITNESS_TRAINER") throw new AppError("Trainer access is required.", 403, "FORBIDDEN");
  if (user.status === "SUSPENDED" || verification?.status === "SUSPENDED") {
    throw new AppError("This Coach Studio is suspended. Historical records remain available to administrators.", 403, "SUSPENDED");
  }
  if (verification?.status !== "APPROVED" || user.status !== "ACTIVE" || !profile) {
    throw new AppError("This action is available after your Coach Studio profile is approved.", 403, "NOT_APPROVED");
  }
  return { user, verification, profile, data: mergeTrainerProfile(profile.professionalData, { name: user.name, phone: user.phone || "" }) };
}

export function trainerColumnsFromProfile(data: TrainerProfessionalData, feeMinor: number) {
  const categories = [primaryCategory(data), ...data.categories.additional].filter(Boolean);
  return {
    specializations: categories.join(", ") || "General Fitness",
    certifications: data.documents.certifications.map((cert) => cert.name).join(", ") || "Pending",
    experienceYears: data.identity.experienceYears || 0,
    city: data.location.city || "Online",
    bio: data.bio.short || "Fitness coach",
    sessionFeeMinor: feeMinor,
    modes: derivedModes(data),
    professionalData: data as unknown as Prisma.InputJsonValue,
  };
}

export { emptyTrainerProfile, designationLabel };
