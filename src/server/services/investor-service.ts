import type { Prisma, VerificationStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";
import {
  assessInvestorProfile,
  maskTaxId,
  mergeInvestorProfile,
  sanitizeInvestorProfileForClient,
} from "@/lib/investor-profile";
import { decryptSensitive, encryptSensitive } from "@/lib/secrets";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import {
  investorStep1Schema,
  investorStep2Schema,
  investorStep3Schema,
  investorStep4Schema,
  investorStep5Schema,
  investorStep6Schema,
} from "@/validations/investor";

export async function getInvestorWorkspace(userId: string) {
  const [user, profile, verification, notifications] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true },
    }),
    prisma.investorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "INVESTORS" } },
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

  const merged = mergeInvestorProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  if (profile) {
    if (!merged.organization.introduction && profile.bio) {
      merged.organization.introduction = profile.bio;
    }
    if (merged.preferences.preferredCategories.length === 0 && profile.industries) {
      merged.preferences.preferredCategories = profile.industries
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  const assessment = assessInvestorProfile(merged);

  return {
    user,
    profile: sanitizeInvestorProfileForClient(merged),
    assessment,
    verification: verification
      ? {
          id: verification.id,
          status: verification.status,
          reviewNote: verification.reviewNote,
          submittedAt: verification.submittedAt,
          reviewedAt: verification.reviewedAt,
          history: verification.history,
        }
      : {
          id: null,
          status: "INCOMPLETE" as VerificationStatus,
          reviewNote: null,
          submittedAt: null,
          reviewedAt: null,
          history: [],
        },
    notifications,
  };
}

export async function saveInvestorDraft(
  userId: string,
  input: {
    currentStep?: number;
    personal?: Record<string, unknown>;
    organization?: Record<string, unknown>;
    contact?: Record<string, unknown>;
    location?: Record<string, unknown>;
    preferences?: Record<string, unknown>;
    documents?: Record<string, unknown>;
  },
) {
  const [user, existingProfile, existingVerification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true } }),
    prisma.investorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "INVESTORS" } } }),
  ]);

  if (!user) throw new AppError("User not found.", 404, "NOT_FOUND");

  const next = mergeInvestorProfile(existingProfile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  if (typeof input.currentStep === "number") {
    next.currentStep = Math.min(7, Math.max(1, input.currentStep));
  }
  if (input.personal) {
    const p = input.personal;
    next.personal = {
      portraitFileId: typeof p.portraitFileId === "string" ? p.portraitFileId : next.personal.portraitFileId,
      fullName: typeof p.fullName === "string" ? p.fullName.trim() : next.personal.fullName,
      dob: typeof p.dob === "string" ? p.dob.trim() : next.personal.dob,
      gender: typeof p.gender === "string" ? p.gender.trim() : next.personal.gender,
      designation: typeof p.designation === "string" ? p.designation.trim() : next.personal.designation,
    };
  }
  if (input.organization) {
    const o = input.organization;
    next.organization = {
      investorType: typeof o.investorType === "string" ? o.investorType.trim() : next.organization.investorType,
      organizationName: typeof o.organizationName === "string" ? o.organizationName.trim() : next.organization.organizationName,
      registrationNumber: typeof o.registrationNumber === "string" ? o.registrationNumber.trim() : next.organization.registrationNumber,
      website: typeof o.website === "string" ? o.website.trim() : next.organization.website,
      introduction: typeof o.introduction === "string" ? o.introduction.trim() : next.organization.introduction,
    };
  }
  if (input.contact) {
    const c = input.contact;
    next.contact = {
      officialEmail: typeof c.officialEmail === "string" ? c.officialEmail.trim().toLowerCase() : next.contact.officialEmail,
      primaryMobile: typeof c.primaryMobile === "string" ? c.primaryMobile.trim() : next.contact.primaryMobile,
      whatsappNumber: typeof c.whatsappNumber === "string" ? c.whatsappNumber.trim() : next.contact.whatsappNumber,
      preferredCommunication:
        typeof c.preferredCommunication === "string" ? c.preferredCommunication.trim() : next.contact.preferredCommunication,
    };
  }
  if (input.location) {
    const l = input.location;
    next.location = {
      country: typeof l.country === "string" ? l.country.trim() : next.location.country,
      state: typeof l.state === "string" ? l.state.trim() : next.location.state,
      city: typeof l.city === "string" ? l.city.trim() : next.location.city,
      pincode: typeof l.pincode === "string" ? l.pincode.trim() : next.location.pincode,
      streetAddress: typeof l.streetAddress === "string" ? l.streetAddress.trim() : next.location.streetAddress,
      mapLat: typeof l.mapLat === "string" ? l.mapLat.trim() : next.location.mapLat,
      mapLng: typeof l.mapLng === "string" ? l.mapLng.trim() : next.location.mapLng,
    };
  }
  if (input.preferences) {
    const pr = input.preferences;
    next.preferences = {
      minInvestmentInr:
        pr.minInvestmentInr !== undefined && pr.minInvestmentInr !== null && pr.minInvestmentInr !== ""
          ? Number(pr.minInvestmentInr)
          : next.preferences.minInvestmentInr,
      maxInvestmentInr:
        pr.maxInvestmentInr !== undefined && pr.maxInvestmentInr !== null && pr.maxInvestmentInr !== ""
          ? Number(pr.maxInvestmentInr)
          : next.preferences.maxInvestmentInr,
      preferredCategories: Array.isArray(pr.preferredCategories)
        ? pr.preferredCategories.map(String).filter(Boolean)
        : next.preferences.preferredCategories,
      preferredLocations: Array.isArray(pr.preferredLocations)
        ? pr.preferredLocations.map(String).filter(Boolean)
        : next.preferences.preferredLocations,
      preferredStages: Array.isArray(pr.preferredStages)
        ? pr.preferredStages.map(String).filter(Boolean)
        : next.preferences.preferredStages,
      investmentExperienceYears:
        pr.investmentExperienceYears !== undefined && pr.investmentExperienceYears !== null && pr.investmentExperienceYears !== ""
          ? Number(pr.investmentExperienceYears)
          : next.preferences.investmentExperienceYears,
      investmentApproach:
        typeof pr.investmentApproach === "string" ? pr.investmentApproach.trim() : next.preferences.investmentApproach,
    };
  }
  if (input.documents) {
    const d = input.documents;
    if (typeof d.taxIdNumber === "string" && d.taxIdNumber.trim()) {
      const cleanTax = d.taxIdNumber.trim().toUpperCase();
      next.documents.taxIdEncrypted = encryptSensitive(cleanTax);
      next.documents.taxIdNumber = "";
    }
    if (typeof d.identityProofFileId === "string") next.documents.identityProofFileId = d.identityProofFileId;
    if (typeof d.companyRegistrationFileId === "string") next.documents.companyRegistrationFileId = d.companyRegistrationFileId;
    if (Array.isArray(d.supportingDocFileIds)) {
      next.documents.supportingDocFileIds = d.supportingDocFileIds.map(String).filter(Boolean).slice(0, 5);
    }
  }

  const INT32_MAX = 2_147_483_647;
  const minMinor = Math.min(INT32_MAX, Math.round((next.preferences.minInvestmentInr || 1000) * 100));
  const maxMinor = Math.min(INT32_MAX, Math.round((next.preferences.maxInvestmentInr || 100000) * 100));

  await prisma.$transaction(async (tx) => {
    await tx.investorProfile.upsert({
      where: { userId },
      create: {
        userId,
        background: `${next.organization.investorType || "Investor"} · ${next.personal.designation || ""}`.trim(),
        industries: next.preferences.preferredCategories.join(", "),
        minMinor,
        maxMinor: Math.max(minMinor, maxMinor),
        bio: next.organization.introduction || "",
        professionalData: next as unknown as Prisma.InputJsonValue,
      },
      update: {
        background: `${next.organization.investorType || "Investor"} · ${next.personal.designation || ""}`.trim(),
        industries: next.preferences.preferredCategories.join(", "),
        minMinor,
        maxMinor: Math.max(minMinor, maxMinor),
        bio: next.organization.introduction || "",
        professionalData: next as unknown as Prisma.InputJsonValue,
      },
    });

    if (!existingVerification) {
      await tx.verificationRequest.create({
        data: { userId, module: "INVESTORS", status: "DRAFT" },
      });
    }
  });

  return getInvestorWorkspace(userId);
}

export async function submitInvestorProfile(userId: string) {
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true } }),
    prisma.investorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "INVESTORS" } } }),
  ]);

  if (!user || !profile) throw new AppError("Complete your investor profile before submitting.", 400, "INCOMPLETE");

  const data = mergeInvestorProfile(profile.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });

  const taxPlain = data.documents.taxIdEncrypted
    ? decryptSensitive(data.documents.taxIdEncrypted)
    : data.documents.taxIdNumber;

  const s1 = investorStep1Schema.safeParse(data.personal);
  if (!s1.success) throw new AppError(s1.error.issues[0]?.message || "Step 1 is incomplete.", 400, "VALIDATION_ERROR");
  const s2 = investorStep2Schema.safeParse(data.organization);
  if (!s2.success) throw new AppError(s2.error.issues[0]?.message || "Step 2 is incomplete.", 400, "VALIDATION_ERROR");
  const s3 = investorStep3Schema.safeParse(data.contact);
  if (!s3.success) throw new AppError(s3.error.issues[0]?.message || "Step 3 is incomplete.", 400, "VALIDATION_ERROR");
  const s4 = investorStep4Schema.safeParse(data.location);
  if (!s4.success) throw new AppError(s4.error.issues[0]?.message || "Step 4 is incomplete.", 400, "VALIDATION_ERROR");
  const s5 = investorStep5Schema.safeParse(data.preferences);
  if (!s5.success) throw new AppError(s5.error.issues[0]?.message || "Step 5 is incomplete.", 400, "VALIDATION_ERROR");
  const s6 = investorStep6Schema.safeParse({ ...data.documents, taxIdNumber: taxPlain });
  if (!s6.success) throw new AppError(s6.error.issues[0]?.message || "Step 6 is incomplete.", 400, "VALIDATION_ERROR");

  if (
    ["Venture Capital Firm", "Investment Company"].includes(data.organization.investorType) &&
    !data.documents.companyRegistrationFileId
  ) {
    throw new AppError("Company registration proof is required for firms/companies.", 400, "VALIDATION_ERROR");
  }

  const verificationRef = data.verificationRef || `INV-${Date.now().toString(36).toUpperCase()}-${userId.slice(-4).toUpperCase()}`;
  data.verificationRef = verificationRef;

  const reqRow = await prisma.$transaction(async (tx) => {
    await tx.investorProfile.update({
      where: { userId },
      data: { verificationRef, professionalData: data as unknown as Prisma.InputJsonValue },
    });

    const req = verification
      ? await tx.verificationRequest.update({
          where: { id: verification.id },
          data: { status: "PENDING_REVIEW", submittedAt: new Date(), reviewNote: null },
        })
      : await tx.verificationRequest.create({
          data: { userId, module: "INVESTORS", status: "PENDING_REVIEW", submittedAt: new Date() },
        });

    await tx.verificationHistory.create({
      data: {
        requestId: req.id,
        actorId: userId,
        fromStatus: verification?.status || "INCOMPLETE",
        toStatus: "PENDING_REVIEW",
        note: `Submitted for verification (Ref: ${verificationRef})`,
      },
    });

    return req;
  });

  await Promise.all([
    notify({
      userId,
      type: "PROFILE_SUBMITTED",
      title: "Investor profile submitted",
      body: `Your profile (${verificationRef}) is under admin review.`,
      href: "/investor/complete-profile",
    }),
    notifyAdmins({
      type: "PROFILE_SUBMITTED",
      title: "Investor profile submitted for review",
      body: `${user.name} submitted investor profile ${verificationRef} for verification.`,
      href: `/admin/investor-application/${userId}`,
    }),
  ]);

  await audit({ actorId: userId, action: "SUBMIT_INVESTOR_PROFILE", resourceType: "VerificationRequest", resourceId: reqRow.id });

  return { submitted: true, verificationRef, status: "PENDING_REVIEW" };
}

export async function listAdminInvestors(statusFilter?: string) {
  const isSuspendedFilter = statusFilter === "SUSPENDED";
  const requests = await prisma.verificationRequest.findMany({
    where: {
      module: "INVESTORS",
      ...(isSuspendedFilter
        ? { user: { status: "SUSPENDED" } }
        : statusFilter && statusFilter !== "ALL"
          ? { status: statusFilter as VerificationStatus }
          : {}),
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
          investorProfile: true,
        },
      },
      history: { orderBy: { createdAt: "desc" }, take: 3 },
    },
    orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
  });

  return requests.map((req) => {
    const merged = mergeInvestorProfile(req.user.investorProfile?.professionalData, {
      fullName: req.user.name,
      email: req.user.email,
      phone: req.user.phone || "",
    });
    const assessment = assessInvestorProfile(merged);
    return {
      userId: req.user.id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      userStatus: req.user.status,
      portraitFileId: merged.personal.portraitFileId || null,
      city: merged.location.city || "",
      state: merged.location.state || "",
      registeredAt: req.user.createdAt,
      verificationId: req.id,
      verificationStatus: req.user.status === "SUSPENDED" ? "SUSPENDED" : req.status,
      submittedAt: req.submittedAt,
      reviewedAt: req.reviewedAt,
      reviewNote: req.reviewNote,
      verificationRef: req.user.investorProfile?.verificationRef || merged.verificationRef || "",
      investorType: merged.organization.investorType || "Not set",
      organizationName: merged.organization.organizationName || "",
      introduction: merged.organization.introduction || "",
      completionPercentage: assessment.percentage,
    };
  });
}

export async function getAdminInvestorOverview() {
  const [
    allRequests,
    interests,
    approvedProposalsCount,
    fundingTxCount,
    recentActivities,
  ] = await Promise.all([
    prisma.verificationRequest.findMany({
      where: { module: "INVESTORS" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            investorProfile: true,
          },
        },
      },
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.investorInterest.findMany({
      include: {
        investor: { select: { id: true, name: true } },
        proposal: {
          select: {
            id: true,
            title: true,
            businessName: true,
            fundingMinor: true,
            entrepreneur: {
              select: {
                businessName: true,
                user: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.proposal.count({ where: { status: { in: ["APPROVED", "PUBLISHED"] } } }),
    prisma.fundingTransaction.count(),
    prisma.fundingActivity.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        proposal: { select: { title: true } },
      },
    }),
  ]);

  let pending = 0;
  let verified = 0;
  let changesRequested = 0;
  let rejected = 0;
  let suspended = 0;

  const recentApps = allRequests.slice(0, 5).map((req) => {
    const merged = mergeInvestorProfile(req.user.investorProfile?.professionalData, {
      fullName: req.user.name,
      email: req.user.email,
      phone: req.user.phone || "",
    });
    const assessment = assessInvestorProfile(merged);
    return {
      userId: req.user.id,
      name: req.user.name,
      portraitFileId: merged.personal.portraitFileId || null,
      investorType: merged.organization.investorType || "Investor",
      organizationName: merged.organization.organizationName || "",
      submittedAt: req.submittedAt,
      completionPercentage: assessment.percentage,
      verificationStatus: req.user.status === "SUSPENDED" ? "SUSPENDED" : req.status,
    };
  });

  for (const r of allRequests) {
    if (r.user.status === "SUSPENDED") suspended++;
    else if (r.status === "PENDING_REVIEW") pending++;
    else if (r.status === "APPROVED") verified++;
    else if (r.status === "CHANGES_REQUESTED") changesRequested++;
    else if (r.status === "REJECTED") rejected++;
  }

  const activeInterests = interests.filter(
    (i) => !["WITHDRAWN", "REJECTED", "CLOSED", "DECLINED"].includes(i.status),
  ).length;
  const awaitingAdminReview = interests.filter((i) =>
    ["INTEREST_SUBMITTED", "UNDER_ADMIN_REVIEW", "MORE_INFORMATION_REQUIRED"].includes(i.status),
  ).length;
  const introductionsCoordinated = interests.filter((i) => Boolean(i.introductionApprovedAt)).length;

  return {
    stats: {
      totalInvestors: allRequests.length,
      verified,
      pending,
      changesRequested,
      rejected,
      suspended,
      activeInterests,
      awaitingAdminReview,
      introductionsCoordinated,
      approvedProposalsCount,
      fundingTxCount,
    },
    recentApps,
    recentInterests: interests.slice(0, 5).map((i) => ({
      id: i.id,
      referenceCode: i.referenceCode,
      investorName: i.investor.name,
      entrepreneurName: i.proposal.entrepreneur.user.name,
      proposalTitle: i.proposal.title,
      businessName: i.proposal.businessName || i.proposal.entrepreneur.businessName,
      fundingMinor: i.proposal.fundingMinor,
      status: i.status,
      createdAt: i.createdAt,
    })),
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      action: a.action,
      note: a.note,
      proposalTitle: a.proposal?.title || null,
      createdAt: a.createdAt,
    })),
  };
}

export async function getAdminInvestorDetail(userId: string) {
  const [user, profile, verification] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true },
    }),
    prisma.investorProfile.findUnique({ where: { userId } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId, module: "INVESTORS" } },
      include: { history: { orderBy: { createdAt: "desc" } } },
    }),
  ]);
  if (!user || user.role !== "INVESTOR") throw new AppError("Investor not found.", 404, "NOT_FOUND");

  const merged = mergeInvestorProfile(profile?.professionalData, {
    fullName: user.name,
    email: user.email,
    phone: user.phone || "",
  });
  const assessment = assessInvestorProfile(merged);

  return {
    user,
    profile: sanitizeInvestorProfileForClient(merged),
    assessment,
    verification,
  };
}

export async function revealInvestorSensitive(adminId: string, userId: string) {
  const profile = await prisma.investorProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Investor profile not found.", 404, "NOT_FOUND");
  const merged = mergeInvestorProfile(profile.professionalData);
  const taxPlain = merged.documents.taxIdEncrypted
    ? decryptSensitive(merged.documents.taxIdEncrypted)
    : merged.documents.taxIdNumber;
  await audit({
    actorId: adminId,
    action: "REVEAL_INVESTOR_SENSITIVE",
    resourceType: "InvestorProfile",
    resourceId: profile.id,
  });
  return {
    taxIdNumber: taxPlain || "Not provided",
    taxIdMasked: maskTaxId(taxPlain || ""),
  };
}

export async function reviewInvestorProfile(
  adminId: string,
  userId: string,
  decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED",
  note?: string,
) {
  if ((decision === "REJECTED" || decision === "CHANGES_REQUESTED") && (!note || note.trim().length < 5)) {
    throw new AppError("Please provide a clear reason (at least 5 characters).", 400, "REASON_REQUIRED");
  }

  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module: "INVESTORS" } },
  });
  if (!verification) throw new AppError("Verification request not found.", 404, "NOT_FOUND");

  const updated = await prisma.$transaction(async (tx) => {
    const req = await tx.verificationRequest.update({
      where: { id: verification.id },
      data: {
        status: decision,
        reviewerId: adminId,
        reviewedAt: new Date(),
        reviewNote: note?.trim() || null,
      },
    });

    await tx.verificationHistory.create({
      data: {
        requestId: req.id,
        actorId: adminId,
        fromStatus: verification.status,
        toStatus: decision,
        note: note?.trim() || `Admin ${decision.toLowerCase()}`,
      },
    });

    if (decision === "APPROVED") {
      await tx.user.update({ where: { id: userId }, data: { status: "ACTIVE" } });
    }

    return req;
  });

  const notifType =
    decision === "APPROVED" ? "APPROVED" : decision === "REJECTED" ? "REJECTED" : "CHANGES_REQUESTED";
  await notify({
    userId,
    type: notifType,
    title:
      decision === "APPROVED"
        ? "Investor profile approved"
        : decision === "REJECTED"
          ? "Investor profile rejected"
          : "Corrections requested on your investor profile",
    body:
      decision === "APPROVED"
        ? "Your investor profile is verified. Explore Opportunities and investment workflows are now unlocked."
        : note?.trim() || "Please review admin feedback.",
    href: decision === "APPROVED" ? "/investor/dashboard" : "/investor/complete-profile",
  });

  await audit({
    actorId: adminId,
    action: `INVESTOR_${decision}`,
    resourceType: "VerificationRequest",
    resourceId: updated.id,
    metadata: { userId, note },
  });

  return updated;
}
