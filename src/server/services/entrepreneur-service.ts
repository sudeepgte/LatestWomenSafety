import type { Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import {
  assessEntrepreneurProfile,
  maskAadhaar,
  mergeEntrepreneurProfile,
  sanitizeEntrepreneurProfileForClient,
  type EntrepreneurProfessionalData,
} from "@/lib/entrepreneur-profile";
import { decryptSensitive, encryptSensitive, maskAccountNumber } from "@/lib/secrets";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import {
  entrepreneurStep1Schema,
  entrepreneurStep2Schema,
  entrepreneurStep3Schema,
  entrepreneurStep4Schema,
  entrepreneurStep5Schema,
  entrepreneurStep6Schema,
} from "@/validations/entrepreneur";

export async function getEntrepreneurWorkspace(userId: string) {
  const [user, profile, verification, notifications] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, emailVerified: true, role: true, status: true },
    }),
    prisma.entrepreneurProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "ENTREPRENEURS" } },
      include: {
        documents: { include: { file: true } },
        history: { orderBy: { createdAt: "desc" }, take: 15 },
      },
    }),
    prisma.notification.findMany({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  if (!user) throw new AppError("User not found.", 404, "NOT_FOUND");

  const merged = mergeEntrepreneurProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  // Backfill legacy fields if professionalData was empty
  if (profile) {
    if (!merged.business.businessName && profile.businessName) {
      merged.business.businessName = profile.businessName;
    }
    if (!merged.business.category && profile.category) {
      merged.business.category = profile.category;
    }
    if (!merged.business.description && profile.description) {
      merged.business.description = profile.description;
    }
    if (!merged.personal.introduction && profile.bio) {
      merged.personal.introduction = profile.bio;
    }
  }

  const assessment = assessEntrepreneurProfile(merged);

  return {
    user,
    profile: sanitizeEntrepreneurProfileForClient(merged),
    assessment,
    verification: verification
      ? {
          id: verification.id,
          status: verification.status,
          reviewNote: verification.reviewNote,
          submittedAt: verification.submittedAt,
          reviewedAt: verification.reviewedAt,
          history: verification.history,
          documents: verification.documents.map((d) => ({
            id: d.id,
            kind: d.kind,
            fileId: d.fileId,
            fileName: d.file.fileName,
            mimeType: d.file.mimeType,
            sizeBytes: d.file.sizeBytes,
            createdAt: d.file.createdAt,
          })),
        }
      : {
          id: null,
          status: "INCOMPLETE" as VerificationStatus,
          reviewNote: null,
          submittedAt: null,
          reviewedAt: null,
          history: [],
          documents: [],
        },
    notifications,
  };
}

export async function saveEntrepreneurDraft(
  userId: string,
  input: {
    currentStep?: number;
    personal?: Record<string, unknown>;
    background?: Record<string, unknown>;
    business?: Record<string, unknown>;
    contact?: Record<string, unknown>;
    location?: Record<string, unknown>;
    financial?: Record<string, unknown>;
    documents?: Record<string, unknown>;
    declarations?: Record<string, unknown>;
  },
  options?: { submitReverification?: boolean },
) {
  const [user, existingProfile, existingVerification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true } }),
    prisma.entrepreneurProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "ENTREPRENEURS" } } }),
  ]);

  if (!user) throw new AppError("User not found.", 404, "NOT_FOUND");

  const next = mergeEntrepreneurProfile(existingProfile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  if (input.personal) {
    const p = input.personal;
    if (typeof p.portraitFileId === "string") next.personal.portraitFileId = p.portraitFileId.trim();
    if (typeof p.fullName === "string") next.personal.fullName = p.fullName.trim();
    if (typeof p.dob === "string") next.personal.dob = p.dob.trim();
    if (typeof p.designation === "string") next.personal.designation = p.designation.trim();
    if (typeof p.gender === "string" && p.gender.trim()) next.personal.gender = p.gender.trim();
    if (typeof p.introduction === "string") next.personal.introduction = p.introduction.trim();
  }

  if (input.background) {
    const bg = input.background;
    if (typeof bg.highestQualification === "string") next.background.highestQualification = bg.highestQualification.trim();
    if (typeof bg.customQualification === "string") next.background.customQualification = bg.customQualification.trim();
    if (typeof bg.degreeOrCourse === "string") next.background.degreeOrCourse = bg.degreeOrCourse.trim();
    if (typeof bg.institutionName === "string") next.background.institutionName = bg.institutionName.trim();
    if (typeof bg.graduationYear === "string") next.background.graduationYear = bg.graduationYear.trim();
    if (bg.experienceYears !== undefined && bg.experienceYears !== null && bg.experienceYears !== "") {
      const exp = Number(bg.experienceYears);
      if (Number.isFinite(exp)) next.background.experienceYears = Math.trunc(exp);
    }
    if (typeof bg.skills === "string") next.background.skills = bg.skills.trim();
    if (typeof bg.industryExperience === "string") next.background.industryExperience = bg.industryExperience.trim();
    if (typeof bg.previousEntrepreneurialExperience === "string") {
      next.background.previousEntrepreneurialExperience = bg.previousEntrepreneurialExperience.trim();
    }
  }

  if (input.business) {
    const b = input.business;
    if (typeof b.businessName === "string") next.business.businessName = b.businessName.trim();
    if (typeof b.category === "string") next.business.category = b.category.trim();
    if (typeof b.description === "string") next.business.description = b.description.trim();
    if (b.experienceYears !== undefined && b.experienceYears !== null && b.experienceYears !== "") {
      const exp = Number(b.experienceYears);
      if (Number.isFinite(exp)) next.business.experienceYears = Math.trunc(exp);
    }
  }

  if (input.contact) {
    const c = input.contact;
    if (typeof c.email === "string") next.contact.email = c.email.trim().toLowerCase();
    if (typeof c.phone === "string") next.contact.phone = c.phone.replace(/[\s()-]/g, "").trim();
    if (typeof c.alternatePhone === "string") next.contact.alternatePhone = c.alternatePhone.replace(/[\s()-]/g, "").trim();
    if (typeof c.whatsapp === "string") next.contact.whatsapp = c.whatsapp.replace(/[\s()-]/g, "").trim();
  }

  if (input.location) {
    const l = input.location;
    if (typeof l.country === "string") next.location.country = l.country.trim();
    if (typeof l.state === "string") next.location.state = l.state.trim();
    if (typeof l.city === "string") next.location.city = l.city.trim();
    if (typeof l.customCity === "string") next.location.customCity = l.customCity.trim();
    if (typeof l.pincode === "string") next.location.pincode = l.pincode.trim();
    if (l.latitude === null || typeof l.latitude === "number") next.location.latitude = l.latitude;
    if (l.longitude === null || typeof l.longitude === "number") next.location.longitude = l.longitude;
    if (typeof l.googleMapsUrl === "string") next.location.googleMapsUrl = l.googleMapsUrl.trim();
    if (typeof l.streetAddress === "string") next.location.streetAddress = l.streetAddress.trim();
  }

  if (input.financial) {
    const f = input.financial;
    if (f.capitalRequiredInr !== undefined && f.capitalRequiredInr !== null && f.capitalRequiredInr !== "") {
      const cap = Number(f.capitalRequiredInr);
      if (Number.isFinite(cap)) next.financial.capitalRequiredInr = cap;
    }
    if (
      f.expectedMonthlyRevenueInr !== undefined &&
      f.expectedMonthlyRevenueInr !== null &&
      f.expectedMonthlyRevenueInr !== ""
    ) {
      const rev = Number(f.expectedMonthlyRevenueInr);
      if (Number.isFinite(rev)) next.financial.expectedMonthlyRevenueInr = rev;
    }
    if (typeof f.upiId === "string") next.financial.upiId = f.upiId.trim();
    if (typeof f.bankName === "string") next.financial.bankName = f.bankName.trim();
    if (typeof f.accountHolderName === "string") next.financial.accountHolderName = f.accountHolderName.trim();
    if (typeof f.ifscCode === "string") next.financial.ifscCode = f.ifscCode.trim().toUpperCase();
    if (typeof f.branchName === "string") next.financial.branchName = f.branchName.trim();

    if (typeof f.accountNumber === "string" && f.accountNumber.trim().length > 0) {
      const cleanAcc = f.accountNumber.replace(/\s+/g, "");
      if (!/^\d{9,18}$/.test(cleanAcc)) {
        throw new AppError("Account number must be 9 to 18 digits.", 400, "INVALID_ACCOUNT_NUMBER");
      }
      if (typeof f.confirmAccountNumber === "string" && f.confirmAccountNumber.replace(/\s+/g, "") !== cleanAcc) {
        throw new AppError("Account number and Confirm Account Number do not match.", 400, "ACCOUNT_MISMATCH");
      }
      next.financial.accountNumberEncrypted = encryptSensitive(cleanAcc);
      next.financial.accountNumberMasked = maskAccountNumber(cleanAcc);
    }
  }

  if (input.documents) {
    const d = input.documents;
    if (typeof d.identityProofType === "string") next.documents.identityProofType = d.identityProofType.trim();
    if (typeof d.identityProofFileId === "string") next.documents.identityProofFileId = d.identityProofFileId.trim();
    if (typeof d.educationCertFileId === "string") next.documents.educationCertFileId = d.educationCertFileId.trim();
    if (typeof d.experienceCertFileId === "string") next.documents.experienceCertFileId = d.experienceCertFileId.trim();
    if (typeof d.certificationFileId === "string") next.documents.certificationFileId = d.certificationFileId.trim();
    if (typeof d.aadhaarNumber === "string" && d.aadhaarNumber.trim().length > 0) {
      const cleanAadhaar = d.aadhaarNumber.replace(/\s+/g, "");
      if (!/^\d{12}$/.test(cleanAadhaar)) {
        throw new AppError("Aadhaar number must be exactly 12 numeric digits.", 400, "INVALID_AADHAAR");
      }
      next.documents.aadhaarEncrypted = encryptSensitive(cleanAadhaar);
      next.documents.aadhaarMasked = maskAadhaar(cleanAadhaar);
    }
    if (typeof d.panNumber === "string") next.documents.panNumber = d.panNumber.trim().toUpperCase();
    if (typeof d.pitchDeckFileId === "string") next.documents.pitchDeckFileId = d.pitchDeckFileId.trim();
    if (typeof d.pitchDeckFileName === "string") next.documents.pitchDeckFileName = d.pitchDeckFileName.trim();
    if (typeof d.pitchDeckMimeType === "string") next.documents.pitchDeckMimeType = d.pitchDeckMimeType.trim();
    if (Array.isArray(d.showcaseFileIds)) {
      next.documents.showcaseFileIds = d.showcaseFileIds
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        .slice(0, 5);
    }
  }

  if (input.declarations) {
    const dec = input.declarations;
    if (typeof dec.accuracyConfirmed === "boolean") next.declarations.accuracyConfirmed = dec.accuracyConfirmed;
    if (typeof dec.documentsAuthentic === "boolean") next.declarations.documentsAuthentic = dec.documentsAuthentic;
    if (typeof dec.termsAccepted === "boolean") next.declarations.termsAccepted = dec.termsAccepted;
    if (typeof dec.privacyAccepted === "boolean") next.declarations.privacyAccepted = dec.privacyAccepted;
  }

  if (typeof input.currentStep === "number") {
    next.meta.currentStep = Math.min(7, Math.max(1, input.currentStep));
  }
  next.meta.lastSavedAt = new Date().toISOString();

  const profileBio =
    next.personal.introduction || next.personal.designation || next.business.description.slice(0, 200) || "";
  const profileBusinessName = next.business.businessName || "";
  const profileCategory = next.business.category || "";
  const profileDesc = next.business.description || next.personal.introduction || "";

  // If already approved and submitting an edit that requires re-verification, validate and trigger re-verification
  if (existingVerification?.status === "APPROVED" && options?.submitReverification) {
    assertAllStepsValid(next);
    await prisma.$transaction(async (tx) => {
      await tx.entrepreneurProfile.upsert({
        where: { userId },
        create: {
          userId,
          bio: profileBio,
          businessName: profileBusinessName,
          category: profileCategory,
          stage: "EARLY",
          description: profileDesc,
          registrationInfo: next.documents.panNumber || null,
          professionalData: { ...next, meta: { ...next.meta, requiresReverification: true } } as unknown as Prisma.InputJsonValue,
        },
        update: {
          bio: profileBio,
          businessName: profileBusinessName,
          category: profileCategory,
          description: profileDesc,
          registrationInfo: next.documents.panNumber || null,
          professionalData: { ...next, meta: { ...next.meta, requiresReverification: true } } as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.verificationRequest.update({
        where: { id: existingVerification.id },
        data: { status: "PENDING_REVIEW", submittedAt: new Date(), reviewNote: null },
      });
      await tx.verificationHistory.create({
        data: {
          requestId: existingVerification.id,
          actorId: userId,
          fromStatus: "APPROVED",
          toStatus: "PENDING_REVIEW",
          note: "Approved entrepreneur updated verified identity details; submitted for re-verification.",
        },
      });
    });

    await Promise.all([
      notify({
        userId,
        type: "PROFILE_SUBMITTED",
        title: "Profile resubmission received",
        body: "Your updated entrepreneur profile has been submitted for admin re-verification.",
        href: "/entrepreneur/profile-completion",
      }),
      notifyAdmins({
        type: "PROFILE_SUBMITTED",
        title: "Entrepreneur profile updated for re-verification",
        body: `${next.personal.fullName || user.name} updated verified profile details and requires re-verification.`,
        href: `/admin/entrepreneur-application/${userId}`,
      }),
    ]);

    await audit({
      actorId: userId,
      action: "ENTREPRENEUR_PROFILE_REVERIFICATION_SUBMITTED",
      resourceType: "VerificationRequest",
      resourceId: existingVerification.id,
    });

    return getEntrepreneurWorkspace(userId);
  }

  await prisma.entrepreneurProfile.upsert({
    where: { userId },
    create: {
      userId,
      bio: profileBio,
      businessName: profileBusinessName,
      category: profileCategory,
      stage: "EARLY",
      description: profileDesc,
      registrationInfo: next.documents.panNumber || null,
      professionalData: next as unknown as Prisma.InputJsonValue,
    },
    update: {
      bio: profileBio,
      businessName: profileBusinessName,
      category: profileCategory,
      description: profileDesc,
      registrationInfo: next.documents.panNumber || null,
      professionalData: next as unknown as Prisma.InputJsonValue,
    },
  });

  if (!existingVerification) {
    await prisma.verificationRequest.create({
      data: { userId, module: "ENTREPRENEURS", status: "INCOMPLETE" },
    });
  } else if (existingVerification.status === "INCOMPLETE") {
    const check = assessEntrepreneurProfile(next);
    if (check.readyToSubmit) {
      await prisma.verificationRequest.update({
        where: { id: existingVerification.id },
        data: { status: "DRAFT" },
      });
    }
  }

  return getEntrepreneurWorkspace(userId);
}

function assertAllStepsValid(data: EntrepreneurProfessionalData) {
  entrepreneurStep1Schema.parse(data.personal);
  entrepreneurStep2Schema.parse({
    ...data.background,
    experienceYears: data.background.experienceYears ?? data.business.experienceYears ?? -1,
  });
  entrepreneurStep3Schema.parse(data.contact);
  entrepreneurStep4Schema.parse(data.location);
  entrepreneurStep5Schema.parse({
    identityProofType: data.documents.identityProofType || "Aadhaar Card",
    identityProofFileId: data.documents.identityProofFileId || "",
    educationCertFileId: data.documents.educationCertFileId || "",
    experienceCertFileId: data.documents.experienceCertFileId || "",
    certificationFileId: data.documents.certificationFileId || "",
    hasLegacyIdentity: Boolean(data.documents.aadhaarEncrypted),
  });
  entrepreneurStep6Schema.parse(data.declarations);
}

export async function submitEntrepreneurProfile(userId: string) {
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true } }),
    prisma.entrepreneurProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "ENTREPRENEURS" } } }),
  ]);

  if (!user || !profile) {
    throw new AppError("Complete your entrepreneur profile before submitting.", 400, "INCOMPLETE");
  }

  if (verification?.status === "PENDING_REVIEW") {
    throw new AppError("Your profile is already submitted and waiting for admin verification.", 409, "INVALID_STATE");
  }
  if (verification?.status === "APPROVED") {
    throw new AppError("Your entrepreneur profile is already approved.", 409, "INVALID_STATE");
  }

  const data = mergeEntrepreneurProfile(profile.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  try {
    assertAllStepsValid(data);
  } catch (err: unknown) {
    const firstMsg =
      (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
      "Please complete all mandatory fields across all 6 steps.";
    throw new AppError(firstMsg, 400, "VALIDATION_ERROR");
  }

  const isResubmit = verification?.status === "REJECTED" || verification?.status === "CHANGES_REQUESTED";
  const now = new Date();
  data.meta.submittedAt = now.toISOString();
  data.meta.requiresReverification = false;

  const updatedReq = await prisma.$transaction(async (tx) => {
    await tx.entrepreneurProfile.update({
      where: { userId },
      data: { professionalData: data as unknown as Prisma.InputJsonValue },
    });

    const req = verification
      ? await tx.verificationRequest.update({
          where: { id: verification.id },
          data: { status: "PENDING_REVIEW", submittedAt: now, reviewNote: null },
        })
      : await tx.verificationRequest.create({
          data: { userId, module: "ENTREPRENEURS", status: "PENDING_REVIEW", submittedAt: now },
        });

    await tx.verificationHistory.create({
      data: {
        requestId: req.id,
        actorId: userId,
        fromStatus: verification?.status ?? "INCOMPLETE",
        toStatus: "PENDING_REVIEW",
        note: isResubmit ? "Resubmitted after admin feedback." : "Submitted for verification.",
      },
    });

    return req;
  });

  await Promise.all([
    notify({
      userId,
      type: "PROFILE_SUBMITTED",
      title: isResubmit ? "Profile resubmission received" : "Profile submitted for verification",
      body: "Your entrepreneur profile has been submitted and is waiting for admin verification.",
      href: "/entrepreneur/profile-completion",
    }),
    notifyAdmins({
      type: "PROFILE_SUBMITTED",
      title: isResubmit ? "Profile resubmitted after rejection" : "New profile submitted for verification",
      body: `${data.business.businessName || user.name} (${data.business.category}) submitted their entrepreneur profile for review.`,
      href: `/admin/entrepreneur-application/${userId}`,
    }),
  ]);

  await audit({
    actorId: userId,
    action: isResubmit ? "ENTREPRENEUR_PROFILE_RESUBMITTED" : "ENTREPRENEUR_PROFILE_SUBMITTED",
    resourceType: "VerificationRequest",
    resourceId: updatedReq.id,
  });

  return getEntrepreneurWorkspace(userId);
}

export async function listAdminEntrepreneurs(status?: string, q?: string) {
  const validStatuses: VerificationStatus[] = ["PENDING_REVIEW", "APPROVED", "REJECTED", "CHANGES_REQUESTED"];
  const isSuspendedFilter = status === "SUSPENDED";
  const filterStatus =
    !isSuspendedFilter && status && validStatuses.includes(status as VerificationStatus)
      ? (status as VerificationStatus)
      : undefined;

  const rows = await prisma.verificationRequest.findMany({
    where: {
      module: "ENTREPRENEURS",
      ...(filterStatus ? { status: filterStatus } : {}),
      user: {
        ...(isSuspendedFilter ? { status: "SUSPENDED" } : filterStatus === "APPROVED" ? { status: { not: "SUSPENDED" } } : {}),
        ...(q?.trim()
          ? {
              OR: [
                { name: { contains: q.trim(), mode: "insensitive" } },
                { email: { contains: q.trim(), mode: "insensitive" } },
                { phone: { contains: q.trim(), mode: "insensitive" } },
                { entrepreneurProfile: { businessName: { contains: q.trim(), mode: "insensitive" } } },
              ],
            }
          : {}),
      },
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
          entrepreneurProfile: true,
        },
      },
    },
    orderBy: [{ submittedAt: "desc" }, { updatedAt: "desc" }],
  });

  return rows.map((row) => {
    const merged = mergeEntrepreneurProfile(row.user.entrepreneurProfile?.professionalData, {
      fullName: row.user.name,
      email: row.user.email,
      phone: row.user.phone || "",
    });
    const assessment = assessEntrepreneurProfile(merged);
    const docsCount =
      (merged.documents.aadhaarMasked || merged.documents.aadhaarEncrypted ? 1 : 0) +
      (merged.documents.panNumber ? 1 : 0) +
      (merged.documents.pitchDeckFileId ? 1 : 0);
    return {
      requestId: row.id,
      userId: row.user.id,
      name: merged.personal.fullName || row.user.name,
      businessName: merged.business.businessName || row.user.entrepreneurProfile?.businessName || "—",
      email: merged.contact.email || row.user.email,
      phone: merged.contact.phone || row.user.phone || "—",
      category: merged.business.category || row.user.entrepreneurProfile?.category || "—",
      portraitFileId: merged.personal.portraitFileId || null,
      city: merged.location.city === "Other" ? merged.location.customCity : merged.location.city || "",
      state: merged.location.state || "",
      docsCount,
      completionPercentage: assessment.percentage,
      submittedAt: row.submittedAt,
      updatedAt: row.updatedAt,
      status: row.user.status === "SUSPENDED" ? "SUSPENDED" : row.status,
      userStatus: row.user.status,
      reviewNote: row.reviewNote,
    };
  });
}

export async function getAdminEntrepreneurOverview() {
  const [
    allRequests,
    suspendedCount,
    totalProposals,
    proposalsUnderReview,
    investorInterests,
    fundingTxCount,
    recentProposals,
  ] = await Promise.all([
    prisma.verificationRequest.groupBy({
      by: ["status"],
      where: { module: "ENTREPRENEURS" },
      _count: true,
    }),
    prisma.user.count({ where: { role: "ENTREPRENEUR", status: "SUSPENDED" } }),
    prisma.proposal.count(),
    prisma.proposal.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.investorInterest.count(),
    prisma.fundingTransaction.count(),
    prisma.proposal.findMany({
      take: 5,
      orderBy: { updatedAt: "desc" },
      include: { entrepreneur: { include: { user: { select: { name: true } } } } },
    }),
  ]);

  const statusMap: Record<string, number> = {};
  for (const r of allRequests) statusMap[r.status] = r._count;

  const recentApps = (await listAdminEntrepreneurs()).slice(0, 6);

  return {
    totalEntrepreneurs: Object.values(statusMap).reduce((a, b) => a + b, 0),
    pending: statusMap.PENDING_REVIEW || 0,
    verified: statusMap.APPROVED || 0,
    changesRequested: statusMap.CHANGES_REQUESTED || 0,
    rejected: statusMap.REJECTED || 0,
    suspended: suspendedCount,
    totalProposals,
    proposalsUnderReview,
    investorInterests,
    fundingTxCount,
    recentApps,
    recentProposals: recentProposals.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      entrepreneurName: p.entrepreneur.user.name,
      updatedAt: p.updatedAt,
    })),
  };
}

export async function getAdminEntrepreneurDetail(userId: string) {
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, status: true, createdAt: true },
    }),
    prisma.entrepreneurProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "ENTREPRENEURS" } },
      include: {
        history: { orderBy: { createdAt: "desc" } },
        reviewer: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  if (!user) throw new AppError("Entrepreneur not found.", 404, "NOT_FOUND");

  const merged = mergeEntrepreneurProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });
  const assessment = assessEntrepreneurProfile(merged);

  return {
    user,
    profile: sanitizeEntrepreneurProfileForClient(merged),
    assessment,
    verification,
  };
}

export async function revealEntrepreneurSensitive(userId: string, actorId: string) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Entrepreneur profile not found.", 404, "NOT_FOUND");

  const merged = mergeEntrepreneurProfile(profile.professionalData);
  const aadhaarNumber = merged.documents.aadhaarEncrypted
    ? decryptSensitive(merged.documents.aadhaarEncrypted)
    : "";
  const accountNumber = merged.financial.accountNumberEncrypted
    ? decryptSensitive(merged.financial.accountNumberEncrypted)
    : "";

  await audit({
    actorId,
    action: "ENTREPRENEUR_SENSITIVE_VIEW",
    resourceType: "EntrepreneurProfile",
    resourceId: profile.id,
    metadata: { targetUserId: userId },
  });

  return {
    aadhaarNumber,
    accountNumber,
  };
}

export async function reviewEntrepreneurProfile(input: {
  actorId: string;
  userId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  const request = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: input.userId, module: "ENTREPRENEURS" } },
    include: { user: true },
  });
  if (!request) throw new AppError("Verification request not found.", 404, "NOT_FOUND");

  if (request.status === input.decision) {
    throw new AppError(`This profile is already ${input.decision.toLowerCase()}.`, 409, "DUPLICATE_REVIEW");
  }

  if (input.decision === "REJECTED" && (!input.note || input.note.trim().length < 3)) {
    throw new AppError("Provide an admin feedback reason when rejecting a profile.", 400, "REASON_REQUIRED");
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const req = await tx.verificationRequest.update({
      where: { id: request.id },
      data: {
        status: input.decision,
        reviewerId: input.actorId,
        reviewedAt: now,
        reviewNote: input.note?.trim() || null,
      },
    });

    await tx.verificationHistory.create({
      data: {
        requestId: request.id,
        actorId: input.actorId,
        fromStatus: request.status,
        toStatus: input.decision,
        note: input.note?.trim() || null,
      },
    });

    await tx.user.update({
      where: { id: input.userId },
      data: { status: input.decision === "APPROVED" ? "ACTIVE" : "PENDING_VERIFICATION" },
    });

    return req;
  });

  await audit({
    actorId: input.actorId,
    action: `ENTREPRENEUR_PROFILE_${input.decision}`,
    resourceType: "VerificationRequest",
    resourceId: request.id,
    metadata: { targetUserId: input.userId, note: input.note?.trim() || null },
  });

  await notify({
    userId: input.userId,
    type: input.decision === "APPROVED" ? "APPROVED" : "REJECTED",
    title: input.decision === "APPROVED" ? "Profile approved" : "Profile rejected",
    body:
      input.decision === "APPROVED"
        ? "Your entrepreneur profile has been verified successfully. You can now access your dashboard features."
        : `Your entrepreneur profile requires changes: ${input.note?.trim()}`,
    href: input.decision === "APPROVED" ? "/entrepreneur/dashboard" : "/entrepreneur/profile-completion",
  });

  return updated;
}
