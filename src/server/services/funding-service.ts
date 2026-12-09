import { createHmac, randomUUID } from "node:crypto";
import type { InterestStatus, Prisma, ProposalStatus } from "@prisma/client";
import { LIVE_INVESTMENT_ENABLED } from "@/config/features";
import { mergeEntrepreneurProfile } from "@/lib/entrepreneur-profile";
import { AppError } from "@/lib/errors";
import { mergeInvestorProfile } from "@/lib/investor-profile";
import { pageMeta, pageParams } from "@/lib/pagination";
import { signaturesMatch } from "@/lib/signatures";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import type { z } from "zod";
import type {
  agreementCreateSchema,
  expressInterestSchema,
  fullProposalSchema,
  refundDisputeSchema,
} from "@/validations/entrepreneur";

function genRef(prefix: string) {
  const rand = randomUUID().split("-")[0].toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

async function requireApprovedRole(userId: string, module: "ENTREPRENEURS" | "INVESTORS") {
  const req = await prisma.verificationRequest.findFirst({
    where: { userId, module, status: "APPROVED", user: { status: "ACTIVE" } },
  });
  if (!req) {
    throw new AppError(
      `Your ${module === "ENTREPRENEURS" ? "entrepreneur" : "investor"} profile must be approved by Admin first.`,
      403,
      "APPROVAL_REQUIRED",
    );
  }
  return req;
}

// ---------------------------------------------------------------------------
// 1. ENTREPRENEUR PROPOSALS & DASHBOARD
// ---------------------------------------------------------------------------

export async function saveEntrepreneurProposal(
  userId: string,
  input: z.input<typeof fullProposalSchema>,
) {
  await requireApprovedRole(userId, "ENTREPRENEURS");
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  if (!profile) throw new AppError("Complete your entrepreneur profile first.", 400, "INCOMPLETE");

  const status: ProposalStatus = input.submit ? "SUBMITTED" : "DRAFT";
  const overviewParts = [
    input.overview?.trim(),
    input.businessLocation ? `Location: ${input.businessLocation.trim()}` : "",
    input.yearEstablished ? `Established: ${input.yearEstablished.trim()}` : "",
    input.website ? `Website: ${input.website.trim()}` : "",
  ].filter(Boolean);

  const purposesText =
    Array.isArray(input.fundingPurposes) && input.fundingPurposes.length > 0
      ? `Purposes: ${input.fundingPurposes.join(", ")}. `
      : "";
  const existingCapText =
    input.existingInvestmentInr && Number(input.existingInvestmentInr) > 0
      ? `Existing Capital: ₹${Number(input.existingInvestmentInr).toLocaleString("en-IN")}. `
      : "";

  const data = {
    title: input.title,
    businessName: input.businessName,
    category: input.category,
    summary: input.summary,
    overview: overviewParts.join(" · ") || input.summary,
    problem: input.problem,
    solution: input.solution,
    productService: input.productService?.trim() || input.solution,
    targetMarket: input.targetMarket,
    businessModel: input.businessModel,
    revenueModel: input.revenueModel?.trim() || `${input.investmentApproach ?? "Equity"} arrangement`,
    stage: input.stage,
    fundingMinor: Math.round(Number(input.fundingInr) * 100),
    currentRevenueMinor: Math.round(Number(input.currentRevenueInr ?? 0) * 100),
    expectedMonthlyRevenueMinor: Math.round(Number(input.expectedMonthlyRevenueInr ?? 0) * 100),
    investmentApproach: input.investmentApproach ?? "Equity",
    allowMultipleInvestors: input.allowMultipleInvestors ?? true,
    useOfFunds: `${purposesText}${existingCapText}${input.useOfFunds}`.trim(),
    projections: input.projections?.trim() || "To be discussed during review",
    team: input.team?.trim() || (input.teamSize ? `Team size: ${input.teamSize}` : "Founder-led"),
    pitchDeckFileId: input.pitchDeckFileId || null,
    supportingDocIds: input.supportingDocIds || [],
    imageFileIds: input.imageFileIds || [],
    videoUrl: input.videoUrl || null,
    visibility: input.visibility ?? "PUBLIC",
    status,
  };

  let proposal;
  if (input.id) {
    const existing = await prisma.proposal.findFirst({
      where: { id: input.id, entrepreneurId: profile.id },
    });
    if (!existing) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
    if (!["DRAFT", "CHANGES_REQUESTED"].includes(existing.status)) {
      throw new AppError("Only draft or changes-requested proposals can be edited.", 409, "INVALID_STATE");
    }
    proposal = await prisma.proposal.update({
      where: { id: existing.id },
      data: { ...data, reviewNote: input.submit ? null : existing.reviewNote },
    });
  } else {
    proposal = await prisma.proposal.create({
      data: { ...data, entrepreneurId: profile.id },
    });
  }

  await prisma.fundingActivity.create({
    data: {
      proposalId: proposal.id,
      actorId: userId,
      action: input.submit ? "PROPOSAL_SUBMITTED" : "PROPOSAL_DRAFT_SAVED",
      toStatus: status,
      note: input.submit ? "Proposal submitted for admin review." : "Draft saved.",
    },
  });

  if (input.submit) {
    await Promise.all([
      notify({
        userId,
        type: "GENERAL",
        title: "Proposal submitted",
        body: `Your proposal "${proposal.title}" has been submitted for admin review.`,
        href: "/entrepreneur/proposals",
      }),
      notifyAdmins({
        type: "GENERAL",
        title: "New business proposal submitted",
        body: `${input.businessName} submitted "${proposal.title}" for review.`,
        href: `/admin/pending-proposals?id=${proposal.id}`,
      }),
    ]);
  }

  return proposal;
}

export async function getEntrepreneurDashboardData(userId: string) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  if (!profile) {
    return {
      stats: {
        totalProposals: 0,
        approvedProposals: 0,
        pendingProposals: 0,
        totalFundingRequiredMinor: 0,
        totalVerifiedFundingMinor: 0,
        pendingFundingMinor: 0,
        completedTransactions: 0,
      },
      proposals: [],
      interests: [],
      transactions: [],
    };
  }

  const [proposals, interests, transactions] = await Promise.all([
    prisma.proposal.findMany({
      where: { entrepreneurId: profile.id },
      include: {
        _count: { select: { interests: true } },
        fundingTransactions: true,
        agreements: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.investorInterest.findMany({
      where: { proposal: { entrepreneurId: profile.id } },
      include: {
        proposal: { select: { id: true, title: true, businessName: true, fundingMinor: true } },
        investor: { select: { id: true } },
        agreement: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.fundingTransaction.findMany({
      where: { entrepreneurId: userId },
      include: {
        proposal: { select: { id: true, title: true, businessName: true } },
        agreement: { select: { id: true, referenceCode: true, status: true } },
        refundsAndDisputes: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const approvedStatuses = new Set(["APPROVED", "PUBLISHED", "FUNDED"]);
  const pendingStatuses = new Set(["SUBMITTED", "UNDER_REVIEW", "CHANGES_REQUESTED"]);

  const totalProposals = proposals.length;
  const approvedProposals = proposals.filter((p) => approvedStatuses.has(p.status)).length;
  const pendingProposals = proposals.filter((p) => pendingStatuses.has(p.status)).length;
  const totalFundingRequiredMinor = proposals.reduce((s, p) => s + p.fundingMinor, 0);
  const totalVerifiedFundingMinor = transactions
    .filter((t) => ["ESCROW_FUNDED", "SETTLEMENT_PENDING", "PARTIALLY_RELEASED", "SETTLED"].includes(t.status))
    .reduce((s, t) => s + (t.settlementAmountMinor ?? t.amountMinor), 0);
  const pendingFundingMinor = transactions
    .filter((t) => ["FUNDING_APPROVED", "PAYMENT_INITIATED", "PAYMENT_PENDING"].includes(t.status))
    .reduce((s, t) => s + t.amountMinor, 0);
  const completedTransactions = transactions.filter((t) => t.status === "SETTLED").length;

  // Mask investor identity until admin has approved introduction & consent
  const sanitizedInterests = interests.map((item) => {
    const unlocked = Boolean(item.introductionApprovedAt) && item.consentEntrepreneur && item.consentInvestor;
    return {
      ...item,
      investor: unlocked ? item.investor : { id: "hidden", name: "Verified Investor (Admin Mediated)" },
      identityDisclosed: unlocked,
    };
  });

  return {
    stats: {
      totalProposals,
      approvedProposals,
      pendingProposals,
      totalFundingRequiredMinor,
      totalVerifiedFundingMinor,
      pendingFundingMinor,
      completedTransactions,
    },
    proposals,
    interests: sanitizedInterests,
    transactions,
  };
}

// ---------------------------------------------------------------------------
// 2. ADMIN PROPOSAL MANAGEMENT
// ---------------------------------------------------------------------------

export async function listAdminProposals(statusFilter?: string) {
  const rows = await prisma.proposal.findMany({
    where: statusFilter && statusFilter !== "ALL" ? { status: statusFilter as ProposalStatus } : undefined,
    include: {
      entrepreneur: {
        include: {
          user: { select: { id: true, name: true, email: true, status: true } },
        },
      },
      _count: { select: { interests: true, fundingTransactions: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return rows.map((p) => {
    const ep = mergeEntrepreneurProfile(p.entrepreneur.professionalData);
    return {
      ...p,
      entrepreneurPortraitFileId: ep.personal.portraitFileId || null,
    };
  });
}

export async function getAdminProposalDetail(proposalId: string) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      entrepreneur: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              verificationRequests: {
                where: { module: "ENTREPRENEURS" },
                select: { status: true, reviewedAt: true },
              },
            },
          },
        },
      },
      activities: {
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { interests: true, fundingTransactions: true } },
    },
  });

  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");

  const ep = mergeEntrepreneurProfile(proposal.entrepreneur.professionalData);
  const qualification =
    ep.background.highestQualification === "Other"
      ? ep.background.customQualification || "Other"
      : ep.background.highestQualification;
  const expYears = ep.background.experienceYears ?? ep.business.experienceYears;

  const supportingIds = Array.isArray(proposal.supportingDocIds)
    ? (proposal.supportingDocIds as string[]).filter(Boolean)
    : [];
  const allFileIds = [
    ...(proposal.pitchDeckFileId ? [proposal.pitchDeckFileId] : []),
    ...supportingIds,
  ];
  const actorIds = Array.from(new Set(proposal.activities.map((a) => a.actorId).filter(Boolean))) as string[];

  const [files, actors] = await Promise.all([
    allFileIds.length > 0
      ? prisma.uploadedFile.findMany({
          where: { id: { in: allFileIds } },
          select: { id: true, fileName: true, mimeType: true, sizeBytes: true, createdAt: true },
        })
      : Promise.resolve([]),
    actorIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, role: true },
        })
      : Promise.resolve([]),
  ]);

  const fileMap = new Map(files.map((f) => [f.id, f]));
  const actorMap = new Map(actors.map((a) => [a.id, a]));

  const resolvedCity = ep.location.city === "Other" ? ep.location.customCity : ep.location.city;
  const locationSummary = [resolvedCity, ep.location.state, ep.location.country].filter(Boolean).join(", ");

  return {
    id: proposal.id,
    title: proposal.title,
    businessName: proposal.businessName || proposal.entrepreneur.businessName,
    category: proposal.category || proposal.entrepreneur.category,
    summary: proposal.summary,
    overview: proposal.overview,
    problem: proposal.problem,
    solution: proposal.solution,
    productService: proposal.productService,
    targetMarket: proposal.targetMarket,
    businessModel: proposal.businessModel,
    revenueModel: proposal.revenueModel,
    stage: proposal.stage,
    fundingMinor: proposal.fundingMinor,
    fundedMinor: proposal.fundedMinor,
    remainingMinor: Math.max(0, proposal.fundingMinor - proposal.fundedMinor),
    currentRevenueMinor: proposal.currentRevenueMinor,
    expectedMonthlyRevenueMinor: proposal.expectedMonthlyRevenueMinor,
    investmentApproach: proposal.investmentApproach,
    allowMultipleInvestors: proposal.allowMultipleInvestors,
    useOfFunds: proposal.useOfFunds,
    projections: proposal.projections,
    team: proposal.team,
    videoUrl: proposal.videoUrl,
    status: proposal.status,
    reviewNote: proposal.reviewNote,
    approvedAt: proposal.approvedAt,
    publishedAt: proposal.publishedAt,
    closedAt: proposal.closedAt,
    createdAt: proposal.createdAt,
    updatedAt: proposal.updatedAt,
    interestsCount: proposal._count.interests,
    transactionsCount: proposal._count.fundingTransactions,
    entrepreneur: {
      userId: proposal.entrepreneur.user.id,
      fullName: ep.personal.fullName || proposal.entrepreneur.user.name,
      portraitFileId: ep.personal.portraitFileId || null,
      designation: ep.personal.designation || "Entrepreneur",
      introduction: ep.personal.introduction || null,
      highestQualification: qualification || null,
      degreeOrCourse: ep.background.degreeOrCourse || null,
      institutionName: ep.background.institutionName || null,
      graduationYear: ep.background.graduationYear || null,
      experienceYears: expYears,
      skills: ep.background.skills || null,
      industryExperience: ep.background.industryExperience || null,
      previousEntrepreneurialExperience: ep.background.previousEntrepreneurialExperience || null,
      locationSummary: locationSummary || null,
      verificationStatus: proposal.entrepreneur.user.verificationRequests[0]?.status || "INCOMPLETE",
    },
    pitchDeck: proposal.pitchDeckFileId
      ? fileMap.get(proposal.pitchDeckFileId) || {
          id: proposal.pitchDeckFileId,
          fileName: "Pitch Deck",
          mimeType: "application/pdf",
          sizeBytes: 0,
          createdAt: proposal.createdAt,
        }
      : null,
    supportingDocs: supportingIds.map(
      (fid) =>
        fileMap.get(fid) || {
          id: fid,
          fileName: "Supporting Document",
          mimeType: "application/pdf",
          sizeBytes: 0,
          createdAt: proposal.createdAt,
        },
    ),
    imageFileIds: Array.isArray(proposal.imageFileIds) ? (proposal.imageFileIds as string[]) : [],
    activities: proposal.activities.map((a) => ({
      id: a.id,
      action: a.action,
      fromStatus: a.fromStatus,
      toStatus: a.toStatus,
      note: a.note,
      createdAt: a.createdAt,
      actorName: a.actorId ? actorMap.get(a.actorId)?.name || "System" : "System",
      actorRole: a.actorId ? actorMap.get(a.actorId)?.role || null : null,
    })),
  };
}

export async function adminReviewProposal(
  adminId: string,
  proposalId: string,
  decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "PUBLISHED" | "UNPUBLISHED" | "CLOSED",
  note?: string,
) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: { entrepreneur: true },
  });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");

  if ((decision === "REJECTED" || decision === "CHANGES_REQUESTED") && (!note || note.trim().length < 5)) {
    throw new AppError("Please provide a reason (at least 5 characters).", 400, "REASON_REQUIRED");
  }

  let nextStatus: ProposalStatus;
  if (decision === "UNPUBLISHED") nextStatus = "APPROVED";
  else nextStatus = decision;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.proposal.update({
      where: { id: proposal.id },
      data: {
        status: nextStatus,
        reviewNote: note?.trim() || proposal.reviewNote,
        ...(decision === "APPROVED" || decision === "PUBLISHED"
          ? { approvedById: adminId, approvedAt: proposal.approvedAt || new Date() }
          : {}),
        ...(decision === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        ...(decision === "CLOSED" ? { closedAt: new Date() } : {}),
      },
    });

    await tx.fundingActivity.create({
      data: {
        proposalId: proposal.id,
        actorId: adminId,
        action: `PROPOSAL_${decision}`,
        fromStatus: proposal.status,
        toStatus: nextStatus,
        note: note?.trim() || `Admin marked proposal ${decision.toLowerCase()}`,
      },
    });

    return row;
  });

  const notifType =
    decision === "PUBLISHED" || decision === "APPROVED"
      ? "PROPOSAL_APPROVED"
      : decision === "REJECTED"
        ? "REJECTED"
        : "CHANGES_REQUESTED";

  await notify({
    userId: proposal.entrepreneur.userId,
    type: notifType,
    title: `Proposal ${decision.toLowerCase().replaceAll("_", " ")}`,
    body: note?.trim() || `Your proposal "${proposal.title}" is now ${nextStatus.toLowerCase().replaceAll("_", " ")}.`,
    href: "/entrepreneur/proposals",
  });

  await audit({
    actorId: adminId,
    action: `ADMIN_PROPOSAL_${decision}`,
    resourceType: "Proposal",
    resourceId: proposal.id,
    metadata: { note },
  });

  return updated;
}

// ---------------------------------------------------------------------------
// 3. INVESTOR EXPLORE OPPORTUNITIES, SHORTLIST & EXPRESS INTEREST
// ---------------------------------------------------------------------------

export async function exploreOpportunities(investorId: string, search: URLSearchParams) {
  await requireApprovedRole(investorId, "INVESTORS");
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const category = search.get("category")?.trim();
  const stage = search.get("stage")?.trim();
  const approach = search.get("approach")?.trim();
  const locationFilter = search.get("location")?.trim().toLowerCase();
  const fundingMin = search.get("fundingMin") ? Number(search.get("fundingMin")) * 100 : undefined;
  const fundingMax = search.get("fundingMax") ? Number(search.get("fundingMax")) * 100 : undefined;
  const dateFrom = search.get("dateFrom")?.trim();

  const where: Record<string, unknown> = {
    status: { in: ["PUBLISHED", "APPROVED"] },
    entrepreneur: {
      user: {
        status: "ACTIVE",
        verificationRequests: { some: { module: "ENTREPRENEURS", status: "APPROVED" } },
      },
    },
    ...(stage ? { stage } : {}),
    ...(category ? { OR: [{ category }, { entrepreneur: { category } }] } : {}),
    ...(approach ? { investmentApproach: approach } : {}),
    ...(fundingMin || fundingMax
      ? {
          fundingMinor: {
            ...(fundingMin ? { gte: fundingMin } : {}),
            ...(fundingMax ? { lte: fundingMax } : {}),
          },
        }
      : {}),
    ...(dateFrom ? { publishedAt: { gte: new Date(dateFrom) } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { businessName: { contains: q, mode: "insensitive" as const } },
            { summary: { contains: q, mode: "insensitive" as const } },
            { entrepreneur: { businessName: { contains: q, mode: "insensitive" as const } } },
            { entrepreneur: { category: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [allItems, investorProfile] = await Promise.all([
    prisma.proposal.findMany({
      where: where as Prisma.ProposalWhereInput,
      include: {
        entrepreneur: {
          select: {
            id: true,
            businessName: true,
            category: true,
            professionalData: true,
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.investorProfile.findUnique({
      where: { userId: investorId },
      include: { saved: true },
    }),
  ]);

  const savedSet = new Set((investorProfile?.saved || []).map((s) => s.proposalId));

  // Filter by location safely from professionalData without exposing private fields
  const mapped = allItems
    .map((p) => {
      const ep = mergeEntrepreneurProfile(p.entrepreneur.professionalData);
      const city = ep.location.city === "Other" ? ep.location.customCity : ep.location.city;
      const state = ep.location.state;
      const country = ep.location.country;
      const locationDisplay = [city, state, country].filter(Boolean).join(", ") || "India";
      const imageIds = Array.isArray(p.imageFileIds) ? p.imageFileIds : ep.documents.showcaseFileIds || [];
      const qualification =
        ep.background.highestQualification === "Other"
          ? ep.background.customQualification || "Other"
          : ep.background.highestQualification;
      const expYears = ep.background.experienceYears ?? ep.business.experienceYears;
      return {
        id: p.id,
        title: p.title,
        businessName: p.businessName || p.entrepreneur.businessName,
        category: p.category || p.entrepreneur.category,
        summary: p.summary,
        stage: p.stage,
        location: locationDisplay,
        fundingMinor: p.fundingMinor,
        fundedMinor: p.fundedMinor,
        expectedMonthlyRevenueMinor: p.expectedMonthlyRevenueMinor,
        investmentApproach: p.investmentApproach,
        allowMultipleInvestors: p.allowMultipleInvestors,
        publishedAt: p.publishedAt || p.createdAt,
        status: p.status,
        coverImageFileId: typeof imageIds[0] === "string" ? imageIds[0] : null,
        isShortlisted: savedSet.has(p.id),
        entrepreneurName: ep.personal.fullName || p.entrepreneur.user.name,
        portraitFileId: ep.personal.portraitFileId || null,
        educationSummary: qualification || null,
        experienceYears: expYears,
      };
    })
    .filter((item) => !locationFilter || item.location.toLowerCase().includes(locationFilter));

  const total = mapped.length;
  const items = mapped.slice(paging.skip, paging.skip + paging.take);
  return { items, ...pageMeta(total, paging.page, paging.take) };
}

export async function getProposalForInvestor(investorId: string, proposalId: string) {
  await requireApprovedRole(investorId, "INVESTORS");
  const proposal = await prisma.proposal.findFirst({
    where: {
      id: proposalId,
      status: { in: ["PUBLISHED", "APPROVED", "FUNDED"] },
      entrepreneur: {
        user: {
          status: "ACTIVE",
          verificationRequests: { some: { module: "ENTREPRENEURS", status: "APPROVED" } },
        },
      },
    },
    include: {
      entrepreneur: {
        select: {
          id: true,
          businessName: true,
          category: true,
          professionalData: true,
          user: { select: { name: true } },
        },
      },
      interests: {
        where: { investorId },
        include: { agreement: true, fundingTransactions: true },
      },
    },
  });
  if (!proposal) throw new AppError("Proposal not found or not published.", 404, "NOT_FOUND");

  const ep = mergeEntrepreneurProfile(proposal.entrepreneur.professionalData);
  const resolvedCity = ep.location.city === "Other" ? ep.location.customCity : ep.location.city;
  const locationDisplay = [resolvedCity, ep.location.state, ep.location.country].filter(Boolean).join(", ");
  const myInterest = proposal.interests[0] || null;
  const investorProfile = await prisma.investorProfile.findUnique({ where: { userId: investorId } });
  const saved = investorProfile
    ? await prisma.savedProposal.findUnique({
        where: { investorId_proposalId: { investorId: investorProfile.id, proposalId } },
      })
    : null;
  const qualification =
    ep.background.highestQualification === "Other"
      ? ep.background.customQualification || "Other"
      : ep.background.highestQualification;
  const expYears = ep.background.experienceYears ?? ep.business.experienceYears;

  // NEVER expose Aadhaar, PAN, bank details, identity docs, or private contact info
  return {
    id: proposal.id,
    title: proposal.title,
    businessName: proposal.businessName || proposal.entrepreneur.businessName,
    category: proposal.category || proposal.entrepreneur.category,
    summary: proposal.summary,
    overview: proposal.overview,
    problem: proposal.problem,
    solution: proposal.solution,
    productService: proposal.productService,
    targetMarket: proposal.targetMarket,
    businessModel: proposal.businessModel,
    revenueModel: proposal.revenueModel,
    stage: proposal.stage,
    location: locationDisplay || "India",
    fundingMinor: proposal.fundingMinor,
    fundedMinor: proposal.fundedMinor,
    remainingMinor: Math.max(0, proposal.fundingMinor - proposal.fundedMinor),
    currentRevenueMinor: proposal.currentRevenueMinor,
    expectedMonthlyRevenueMinor: proposal.expectedMonthlyRevenueMinor,
    investmentApproach: proposal.investmentApproach,
    allowMultipleInvestors: proposal.allowMultipleInvestors,
    useOfFunds: proposal.useOfFunds,
    projections: proposal.projections,
    team: proposal.team,
    videoUrl: proposal.videoUrl,
    pitchDeckFileId: proposal.pitchDeckFileId || null,
    imageFileIds: Array.isArray(proposal.imageFileIds) ? proposal.imageFileIds : ep.documents.showcaseFileIds || [],
    publishedAt: proposal.publishedAt || proposal.createdAt,
    status: proposal.status,
    isShortlisted: Boolean(saved),
    myInterest,
    entrepreneurSummary: {
      fullName: ep.personal.fullName || proposal.entrepreneur.user.name,
      portraitFileId: ep.personal.portraitFileId || null,
      designation: ep.personal.designation || "Entrepreneur",
      qualification: qualification || null,
      experienceYears: expYears,
      introduction: ep.personal.introduction || null,
    },
  };
}

export async function toggleShortlistProposal(investorId: string, proposalId: string) {
  await requireApprovedRole(investorId, "INVESTORS");
  const profile = await prisma.investorProfile.findUnique({ where: { userId: investorId } });
  if (!profile) throw new AppError("Investor profile not found.", 404, "NOT_FOUND");

  const existing = await prisma.savedProposal.findUnique({
    where: { investorId_proposalId: { investorId: profile.id, proposalId } },
  });
  if (existing) {
    await prisma.savedProposal.delete({
      where: { investorId_proposalId: { investorId: profile.id, proposalId } },
    });
    return { shortlisted: false };
  }
  await prisma.savedProposal.create({ data: { investorId: profile.id, proposalId } });
  return { shortlisted: true };
}

export async function submitInvestorInterest(
  investorId: string,
  proposalId: string,
  input: z.input<typeof expressInterestSchema>,
) {
  await requireApprovedRole(investorId, "INVESTORS");
  const [investorProfile, proposal] = await Promise.all([
    prisma.investorProfile.findUnique({ where: { userId: investorId } }),
    prisma.proposal.findFirst({
      where: {
        id: proposalId,
        status: { in: ["PUBLISHED", "APPROVED"] },
        entrepreneur: {
          user: {
            status: "ACTIVE",
            verificationRequests: { some: { module: "ENTREPRENEURS", status: "APPROVED" } },
          },
        },
      },
      include: { entrepreneur: true },
    }),
  ]);

  if (!investorProfile) throw new AppError("Complete your investor profile first.", 400, "INCOMPLETE");
  if (!proposal) throw new AppError("Proposal not found or not published.", 404, "NOT_FOUND");

  const investorData = mergeInvestorProfile(investorProfile.professionalData);
  const minInr = investorData.preferences.minInvestmentInr ?? investorProfile.minMinor / 100;
  const maxInr = investorData.preferences.maxInvestmentInr ?? investorProfile.maxMinor / 100;
  const hasProposedAmount =
    input.proposedAmountInr !== undefined && input.proposedAmountInr !== null && Number(input.proposedAmountInr) > 0;
  let amountMinor: number | null = null;
  if (hasProposedAmount) {
    const proposedInr = Number(input.proposedAmountInr);
    amountMinor = Math.round(proposedInr * 100);
    if (minInr > 0 && maxInr > 0 && (proposedInr < minInr || proposedInr > maxInr)) {
      throw new AppError(
        `Proposed amount must be within your approved investment range (₹${minInr} – ₹${maxInr}).`,
        400,
        "AMOUNT_OUT_OF_RANGE",
      );
    }
    const remainingMinor = Math.max(0, proposal.fundingMinor - proposal.fundedMinor);
    if (amountMinor > remainingMinor) {
      throw new AppError(
        `Proposed amount exceeds remaining funding required (₹${remainingMinor / 100}).`,
        400,
        "EXCEEDS_REMAINING_FUNDING",
      );
    }
  }

  const existing = await prisma.investorInterest.findUnique({
    where: { investorId_proposalId: { investorId, proposalId } },
  });
  if (existing && !["WITHDRAWN", "REJECTED", "CLOSED", "DECLINED"].includes(existing.status)) {
    throw new AppError("You already have an active interest submitted for this proposal.", 409, "DUPLICATE_INTEREST");
  }

  const referenceCode = genRef("INT");
  const messageText = (input.message || "").trim() || "Interested in exploring this business proposal.";
  const approachText = input.investmentApproach || proposal.investmentApproach || "Other / To Be Discussed";
  const methodText = input.preferredDiscussionMethod || "In-Person (Admin Mediated)";

  const interest = await prisma.investorInterest.upsert({
    where: { investorId_proposalId: { investorId, proposalId } },
    create: {
      referenceCode,
      investorId,
      proposalId,
      status: "INTEREST_SUBMITTED",
      proposedAmountMinor: amountMinor,
      investmentApproach: approachText,
      preferredDiscussionMethod: methodText,
      message: messageText,
      additionalMessage: input.additionalMessage || null,
      consentInvestor: true,
    },
    update: {
      referenceCode,
      status: "INTEREST_SUBMITTED",
      proposedAmountMinor: amountMinor,
      investmentApproach: approachText,
      preferredDiscussionMethod: methodText,
      message: messageText,
      additionalMessage: input.additionalMessage || null,
      consentInvestor: true,
      consentEntrepreneur: false,
      introductionApprovedAt: null,
    },
  });

  await prisma.fundingActivity.create({
    data: {
      interestId: interest.id,
      proposalId,
      actorId: investorId,
      action: "INTEREST_SUBMITTED",
      toStatus: "INTEREST_SUBMITTED",
      note: hasProposedAmount ? `Proposed ₹${input.proposedAmountInr} via ${approachText}` : "Expressed interest for Admin review",
    },
  });

  await Promise.all([
    notify({
      userId: investorId,
      type: "INVESTOR_INTEREST",
      title: "Interest submitted",
      body: `Your interest (${referenceCode}) in "${proposal.title}" has been sent to the Fight D Fear administration team.`,
      href: "/investor/interests",
    }),
    notifyAdmins({
      type: "INVESTOR_INTEREST",
      title: "New investor interest for review",
      body: `Interest ${referenceCode} submitted for "${proposal.title}".`,
      href: "/admin/investor-interests",
    }),
  ]);

  return interest;
}

// ---------------------------------------------------------------------------
// 4. ADMIN-MEDIATED INTRODUCTION & AGREEMENT WORKFLOW
// ---------------------------------------------------------------------------

export async function adminUpdateInterestWorkflow(
  adminId: string,
  interestId: string,
  input: {
    status: InterestStatus;
    adminNote?: string;
    scheduledDiscussionAt?: string;
    dueDiligenceNotes?: string;
  },
) {
  const interest = await prisma.investorInterest.findUnique({
    where: { id: interestId },
    include: { proposal: { include: { entrepreneur: true } } },
  });
  if (!interest) throw new AppError("Interest record not found.", 404, "NOT_FOUND");

  if (input.status === "INTRODUCTION_APPROVED") {
    await requireApprovedRole(interest.investorId, "INVESTORS");
    await requireApprovedRole(interest.proposal.entrepreneur.userId, "ENTREPRENEURS");
    if (interest.proposal.status !== "PUBLISHED") {
      throw new AppError("Proposal must remain published to approve introduction.", 409, "INVALID_STATE");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.investorInterest.update({
      where: { id: interestId },
      data: {
        status: input.status,
        adminNote: input.adminNote?.trim() || interest.adminNote,
        reviewedById: adminId,
        reviewedAt: new Date(),
        ...(input.status === "INTRODUCTION_APPROVED"
          ? { introductionApprovedAt: new Date() }
          : {}),
        ...(input.scheduledDiscussionAt
          ? { scheduledDiscussionAt: new Date(input.scheduledDiscussionAt) }
          : {}),
        ...(input.dueDiligenceNotes !== undefined ? { dueDiligenceNotes: input.dueDiligenceNotes } : {}),
      },
    });

    await tx.fundingActivity.create({
      data: {
        interestId,
        proposalId: interest.proposalId,
        actorId: adminId,
        action: `INTEREST_${input.status}`,
        fromStatus: interest.status,
        toStatus: input.status,
        note: input.adminNote?.trim() || undefined,
      },
    });

    return row;
  });

  await Promise.all([
    notify({
      userId: interest.investorId,
      type: "INVESTOR_INTEREST",
      title: `Interest ${input.status.toLowerCase().replaceAll("_", " ")}`,
      body: input.adminNote?.trim() || `Admin updated your interest ${interest.referenceCode || ""} status.`,
      href: "/investor/interests",
    }),
    notify({
      userId: interest.proposal.entrepreneur.userId,
      type: "INVESTOR_INTEREST",
      title: `Introduction update: ${input.status.toLowerCase().replaceAll("_", " ")}`,
      body: input.adminNote?.trim() || `Admin updated interest ${interest.referenceCode || ""} for "${interest.proposal.title}".`,
      href: "/entrepreneur/interests",
    }),
  ]);

  await audit({
    actorId: adminId,
    action: `ADMIN_INTEREST_${input.status}`,
    resourceType: "InvestorInterest",
    resourceId: interestId,
  });

  return updated;
}

export async function respondIntroductionConsent(userId: string, role: "ENTREPRENEUR" | "INVESTOR", interestId: string, consent: boolean) {
  const interest = await prisma.investorInterest.findUnique({
    where: { id: interestId },
    include: { proposal: { include: { entrepreneur: true } } },
  });
  if (!interest) throw new AppError("Interest record not found.", 404, "NOT_FOUND");
  if (role === "INVESTOR" && interest.investorId !== userId) throw new AppError("Forbidden.", 403, "FORBIDDEN");
  if (role === "ENTREPRENEUR" && interest.proposal.entrepreneur.userId !== userId) {
    throw new AppError("Forbidden.", 403, "FORBIDDEN");
  }

  const updated = await prisma.investorInterest.update({
    where: { id: interestId },
    data: role === "ENTREPRENEUR" ? { consentEntrepreneur: consent } : { consentInvestor: consent },
  });

  await prisma.fundingActivity.create({
    data: {
      interestId,
      proposalId: interest.proposalId,
      actorId: userId,
      action: `${role}_CONSENT_${consent ? "GRANTED" : "REVOKED"}`,
    },
  });

  return updated;
}

export async function createOrUpdateAgreement(
  adminId: string,
  interestId: string,
  input: z.infer<typeof agreementCreateSchema>,
) {
  const interest = await prisma.investorInterest.findUnique({
    where: { id: interestId },
    include: { proposal: { include: { entrepreneur: true } }, agreement: true },
  });
  if (!interest) throw new AppError("Interest record not found.", 404, "NOT_FOUND");

  const referenceCode = interest.agreement?.referenceCode || genRef("AGR");
  const agreement = await prisma.$transaction(async (tx) => {
    const row = await tx.investmentAgreement.upsert({
      where: { interestId },
      create: {
        referenceCode,
        proposalId: interest.proposalId,
        interestId,
        investorId: interest.investorId,
        entrepreneurId: interest.proposal.entrepreneur.userId,
        agreedAmountMinor: Math.round(input.agreedAmountInr * 100),
        investmentType: input.investmentType,
        termsSummary: input.termsSummary,
        documentFileId: input.documentFileId || null,
        status: "PENDING_SIGNATURES",
      },
      update: {
        agreedAmountMinor: Math.round(input.agreedAmountInr * 100),
        investmentType: input.investmentType,
        termsSummary: input.termsSummary,
        documentFileId: input.documentFileId || interest.agreement?.documentFileId || null,
      },
    });

    await tx.investorInterest.update({
      where: { id: interestId },
      data: { status: "AGREEMENT_PENDING" },
    });

    await tx.fundingActivity.create({
      data: {
        interestId,
        proposalId: interest.proposalId,
        actorId: adminId,
        action: "AGREEMENT_ISSUED",
        toStatus: "AGREEMENT_PENDING",
        note: `Agreement ${referenceCode} issued for signatures.`,
      },
    });

    return row;
  });

  await Promise.all([
    notify({
      userId: interest.investorId,
      type: "GENERAL",
      title: "Investment agreement ready for signature",
      body: `Agreement ${referenceCode} is pending your signature.`,
      href: "/investor/interests",
    }),
    notify({
      userId: interest.proposal.entrepreneur.userId,
      type: "GENERAL",
      title: "Investment agreement ready for signature",
      body: `Agreement ${referenceCode} is pending your signature.`,
      href: "/entrepreneur/interests",
    }),
  ]);

  return agreement;
}

export async function signAgreement(userId: string, role: "ENTREPRENEUR" | "INVESTOR", agreementId: string) {
  const agreement = await prisma.investmentAgreement.findUnique({ where: { id: agreementId } });
  if (!agreement) throw new AppError("Agreement not found.", 404, "NOT_FOUND");

  if (role === "INVESTOR" && agreement.investorId !== userId) throw new AppError("Forbidden.", 403, "FORBIDDEN");
  if (role === "ENTREPRENEUR" && agreement.entrepreneurId !== userId) throw new AppError("Forbidden.", 403, "FORBIDDEN");

  const now = new Date();
  const entrepreneurSignedAt = role === "ENTREPRENEUR" ? now : agreement.entrepreneurSignedAt;
  const investorSignedAt = role === "INVESTOR" ? now : agreement.investorSignedAt;
  const bothSigned = Boolean(entrepreneurSignedAt && investorSignedAt);
  const nextStatus = bothSigned
    ? "SIGNED"
    : entrepreneurSignedAt
      ? "ENTREPRENEUR_SIGNED"
      : "INVESTOR_SIGNED";

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.investmentAgreement.update({
      where: { id: agreementId },
      data: { entrepreneurSignedAt, investorSignedAt, status: nextStatus },
    });
    if (bothSigned) {
      await tx.investorInterest.update({
        where: { id: agreement.interestId },
        data: { status: "AGREEMENT_SIGNED" },
      });
    }
    await tx.fundingActivity.create({
      data: {
        interestId: agreement.interestId,
        proposalId: agreement.proposalId,
        actorId: userId,
        action: `${role}_SIGNED_AGREEMENT`,
        toStatus: nextStatus,
      },
    });
    return row;
  });

  if (bothSigned) {
    await notifyAdmins({
      type: "GENERAL",
      title: "Agreement signed by both parties",
      body: `Agreement ${agreement.referenceCode} is signed and ready for funding authorization.`,
      href: "/admin/funding-coordination",
    });
  }

  return updated;
}

// ---------------------------------------------------------------------------
// 5. FUNDING AUTHORIZATION, PAYMENT VERIFICATION, ESCROW, SETTLEMENT & REFUNDS
// ---------------------------------------------------------------------------

export async function authorizeFundingTransaction(
  adminId: string,
  agreementId: string,
  input: { paymentMethod?: "ESCROW_GATEWAY" | "DIRECT_BANK_TRANSFER" | "SANDBOX"; feeInr?: number },
) {
  const agreement = await prisma.investmentAgreement.findUnique({
    where: { id: agreementId },
    include: {
      proposal: { include: { entrepreneur: true } },
      interest: true,
    },
  });
  if (!agreement) throw new AppError("Agreement not found.", 404, "NOT_FOUND");
  if (agreement.status !== "SIGNED") {
    throw new AppError("Agreement must be signed by both parties before authorizing funding.", 409, "AGREEMENT_NOT_SIGNED");
  }

  await requireApprovedRole(agreement.investorId, "INVESTORS");
  await requireApprovedRole(agreement.entrepreneurId, "ENTREPRENEURS");

  const ep = mergeEntrepreneurProfile(agreement.proposal.entrepreneur.professionalData);
  const hasPayout = Boolean(ep.financial.upiId || (ep.financial.bankName && ep.financial.ifscCode && ep.financial.accountNumberEncrypted));
  if (!hasPayout) {
    throw new AppError("Entrepreneur payout details are not verified.", 400, "PAYOUT_MISSING");
  }

  if (!agreement.proposal.allowMultipleInvestors) {
    const otherActive = await prisma.fundingTransaction.count({
      where: {
        proposalId: agreement.proposalId,
        status: { notIn: ["CANCELLED", "PAYMENT_FAILED", "REFUNDED"] },
      },
    });
    if (otherActive > 0) {
      throw new AppError("This proposal does not allow multiple investors.", 409, "SINGLE_INVESTOR_ONLY");
    }
  }

  const remainingMinor = Math.max(0, agreement.proposal.fundingMinor - agreement.proposal.fundedMinor);
  if (agreement.agreedAmountMinor > remainingMinor) {
    throw new AppError("Agreed amount exceeds remaining proposal funding limit.", 409, "OVERFUNDING_BLOCKED");
  }

  const feeMinor = Math.round((input.feeInr || 0) * 100);
  const totalPayableMinor = agreement.agreedAmountMinor + feeMinor;
  const transactionRef = genRef("TXN");
  const fundingRef = genRef("FND");
  const paymentMethod = input.paymentMethod || (LIVE_INVESTMENT_ENABLED ? "ESCROW_GATEWAY" : "SANDBOX");

  const txn = await prisma.$transaction(async (tx) => {
    const row = await tx.fundingTransaction.create({
      data: {
        transactionRef,
        fundingRef,
        proposalId: agreement.proposalId,
        interestId: agreement.interestId,
        agreementId: agreement.id,
        investorId: agreement.investorId,
        entrepreneurId: agreement.entrepreneurId,
        amountMinor: agreement.agreedAmountMinor,
        feeMinor,
        totalPayableMinor,
        currency: agreement.currency,
        paymentMethod,
        paymentProvider: LIVE_INVESTMENT_ENABLED ? "RAZORPAY_ESCROW" : "SANDBOX_ESCROW",
        idempotencyKey: `fund:${agreement.id}:${randomUUID()}`,
        status: "FUNDING_APPROVED",
        escrowStatus: "AWAITING_PAYMENT",
        authorizedById: adminId,
        authorizedAt: new Date(),
      },
    });

    await tx.fundingActivity.create({
      data: {
        transactionId: row.id,
        interestId: agreement.interestId,
        proposalId: agreement.proposalId,
        actorId: adminId,
        action: "FUNDING_AUTHORIZED",
        toStatus: "FUNDING_APPROVED",
        note: `Authorized ${transactionRef} (${paymentMethod})`,
      },
    });

    return row;
  });

  await notify({
    userId: agreement.investorId,
    type: "GENERAL",
    title: "Funding authorized — Ready to proceed",
    body: `Transaction ${transactionRef} is authorized. You can initiate payment from My Investments.`,
    href: "/investor/investments",
  });

  return txn;
}

export async function initiateInvestorPayment(investorId: string, transactionId: string) {
  const txn = await prisma.fundingTransaction.findUnique({ where: { id: transactionId } });
  if (!txn || txn.investorId !== investorId) throw new AppError("Transaction not found.", 404, "NOT_FOUND");
  if (!["FUNDING_APPROVED", "PAYMENT_FAILED"].includes(txn.status)) {
    throw new AppError("Payment cannot be initiated in the current state.", 409, "INVALID_STATE");
  }

  const providerOrderId = `ord_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.fundingTransaction.update({
      where: { id: txn.id },
      data: {
        status: "PAYMENT_PENDING",
        providerOrderId,
        escrowStatus: "PAYMENT_INITIATED",
      },
    });
    await tx.fundingActivity.create({
      data: {
        transactionId: txn.id,
        proposalId: txn.proposalId,
        actorId: investorId,
        action: "PAYMENT_INITIATED",
        fromStatus: txn.status,
        toStatus: "PAYMENT_PENDING",
        note: `Provider Order ${providerOrderId} created`,
      },
    });
    return row;
  });

  return {
    transaction: updated,
    providerOrderId,
    liveMode: LIVE_INVESTMENT_ENABLED,
    callbackToken: createHmac("sha256", process.env.AUTH_SECRET || "dev-secret")
      .update(`${txn.transactionRef}:${providerOrderId}`)
      .digest("hex"),
  };
}

export async function verifyFundingPaymentCallback(input: {
  transactionRef: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
  success: boolean;
  bankReference?: string;
  failureReason?: string;
}) {
  const txn = await prisma.fundingTransaction.findUnique({
    where: { transactionRef: input.transactionRef },
    include: { proposal: true },
  });
  if (!txn) throw new AppError("Transaction not found.", 404, "NOT_FOUND");

  // Idempotency: if already verified/funded, return cleanly
  if (["PAYMENT_SUCCESS", "ESCROW_FUNDED", "SETTLEMENT_PENDING", "SETTLED"].includes(txn.status)) {
    return { alreadyProcessed: true, transaction: txn };
  }

  if (txn.providerOrderId && txn.providerOrderId !== input.providerOrderId) {
    throw new AppError("Order reference mismatch.", 400, "ORDER_MISMATCH");
  }

  // Verify HMAC signature
  const expectedSig = createHmac("sha256", process.env.AUTH_SECRET || "dev-secret")
    .update(`${txn.transactionRef}:${input.providerOrderId}`)
    .digest("hex");
  if (!signaturesMatch(expectedSig, input.signature)) {
    throw new AppError("Invalid payment callback signature.", 403, "INVALID_SIGNATURE");
  }

  const nextStatus = input.success ? "ESCROW_FUNDED" : "PAYMENT_FAILED";
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.fundingTransaction.update({
      where: { id: txn.id },
      data: {
        status: nextStatus,
        providerPaymentId: input.providerPaymentId,
        bankReference: input.bankReference || null,
        escrowStatus: input.success ? "HELD_IN_ESCROW" : "FAILED",
        failureReason: input.success ? null : input.failureReason || "Payment verification failed.",
      },
    });
    await tx.fundingActivity.create({
      data: {
        transactionId: txn.id,
        proposalId: txn.proposalId,
        actorId: txn.investorId,
        action: input.success ? "PAYMENT_VERIFIED_ESCROW_FUNDED" : "PAYMENT_FAILED",
        fromStatus: txn.status,
        toStatus: nextStatus,
        note: input.success
          ? `Verified payment ${input.providerPaymentId} held in escrow.`
          : input.failureReason || "Payment failed.",
      },
    });
    return row;
  });

  await Promise.all([
    notify({
      userId: txn.investorId,
      type: input.success ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED",
      title: input.success ? "Investment payment verified" : "Investment payment failed",
      body: input.success
        ? `Payment for ${txn.transactionRef} is verified and held in escrow pending settlement.`
        : `Payment for ${txn.transactionRef} failed.`,
      href: "/investor/transactions",
    }),
    notify({
      userId: txn.entrepreneurId,
      type: input.success ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED",
      title: input.success ? "Investor payment verified in escrow" : "Investor payment failed",
      body: input.success
        ? `Funding ${txn.fundingRef} is verified in escrow. Admin will coordinate settlement.`
        : `Payment attempt for ${txn.fundingRef} failed.`,
      href: "/entrepreneur/funding",
    }),
    notifyAdmins({
      type: input.success ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED",
      title: input.success ? `Escrow funded: ${txn.transactionRef}` : `Payment failed: ${txn.transactionRef}`,
      body: `Proposal "${txn.proposal.title}" — ${txn.transactionRef}`,
      href: "/admin/funding-coordination",
    }),
  ]);

  return { alreadyProcessed: false, transaction: updated };
}

export async function adminReleaseSettlement(
  adminId: string,
  transactionId: string,
  input: { settlementRef: string; settlementAmountInr?: number; partial?: boolean; note?: string },
) {
  if (!input.settlementRef || input.settlementRef.trim().length < 4) {
    throw new AppError("A valid bank/provider settlement reference is required.", 400, "SETTLEMENT_REF_REQUIRED");
  }
  const txn = await prisma.fundingTransaction.findUnique({
    where: { id: transactionId },
    include: { proposal: true },
  });
  if (!txn) throw new AppError("Transaction not found.", 404, "NOT_FOUND");
  if (!["ESCROW_FUNDED", "SETTLEMENT_PENDING", "PARTIALLY_RELEASED"].includes(txn.status)) {
    throw new AppError("Only escrow-funded transactions can be settled.", 409, "INVALID_STATE");
  }

  const releaseMinor = input.settlementAmountInr
    ? Math.round(input.settlementAmountInr * 100)
    : txn.amountMinor;
  const totalReleased = (txn.settlementAmountMinor || 0) + releaseMinor;
  if (totalReleased > txn.amountMinor) {
    throw new AppError("Settlement amount exceeds escrowed principal.", 400, "EXCEEDS_ESCROW");
  }

  const nextStatus = totalReleased < txn.amountMinor || input.partial ? "PARTIALLY_RELEASED" : "SETTLED";

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.fundingTransaction.update({
      where: { id: txn.id },
      data: {
        status: nextStatus,
        escrowStatus: nextStatus === "SETTLED" ? "RELEASED" : "PARTIALLY_RELEASED",
        settlementRef: input.settlementRef.trim(),
        settlementAmountMinor: totalReleased,
        settledAt: new Date(),
      },
    });

    const newProposalFunded = txn.proposal.fundedMinor + releaseMinor;
    await tx.proposal.update({
      where: { id: txn.proposalId },
      data: {
        fundedMinor: newProposalFunded,
        ...(newProposalFunded >= txn.proposal.fundingMinor ? { status: "FUNDED" } : {}),
      },
    });

    await tx.fundingActivity.create({
      data: {
        transactionId: txn.id,
        proposalId: txn.proposalId,
        actorId: adminId,
        action: `SETTLEMENT_${nextStatus}`,
        fromStatus: txn.status,
        toStatus: nextStatus,
        note: input.note || `Settlement Ref: ${input.settlementRef.trim()}`,
      },
    });

    return row;
  });

  await Promise.all([
    notify({
      userId: txn.entrepreneurId,
      type: "SETTLEMENT",
      title: "Funds settled to your account",
      body: `Settlement ${input.settlementRef} for ${txn.fundingRef} has been confirmed.`,
      href: "/entrepreneur/funding",
    }),
    notify({
      userId: txn.investorId,
      type: "SETTLEMENT",
      title: "Investment settled",
      body: `Your investment ${txn.transactionRef} has been settled (${input.settlementRef}).`,
      href: "/investor/investments",
    }),
  ]);

  await audit({
    actorId: adminId,
    action: "ADMIN_SETTLEMENT_RELEASED",
    resourceType: "FundingTransaction",
    resourceId: txn.id,
    metadata: { settlementRef: input.settlementRef, releaseMinor },
  });

  return updated;
}

export async function requestRefundOrDispute(
  userId: string,
  transactionId: string,
  input: z.infer<typeof refundDisputeSchema>,
) {
  const txn = await prisma.fundingTransaction.findUnique({ where: { id: transactionId } });
  if (!txn) throw new AppError("Transaction not found.", 404, "NOT_FOUND");
  if (txn.investorId !== userId && txn.entrepreneurId !== userId) {
    throw new AppError("Forbidden.", 403, "FORBIDDEN");
  }

  const amountMinor = input.amountInr ? Math.round(input.amountInr * 100) : txn.amountMinor;
  if (amountMinor > txn.amountMinor) {
    throw new AppError("Requested amount cannot exceed transaction amount.", 400, "INVALID_AMOUNT");
  }

  const referenceCode = genRef(input.type === "REFUND" ? "RFD" : "DSP");
  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.fundingRefundDispute.create({
      data: {
        referenceCode,
        transactionId: txn.id,
        requestedById: userId,
        type: input.type,
        reason: input.reason,
        amountMinor,
        status: "OPEN",
      },
    });

    await tx.fundingTransaction.update({
      where: { id: txn.id },
      data: { status: input.type === "REFUND" ? "REFUND_PENDING" : "DISPUTED" },
    });

    await tx.fundingActivity.create({
      data: {
        transactionId: txn.id,
        proposalId: txn.proposalId,
        actorId: userId,
        action: `${input.type}_REQUESTED`,
        fromStatus: txn.status,
        toStatus: input.type === "REFUND" ? "REFUND_PENDING" : "DISPUTED",
        note: `${referenceCode}: ${input.reason}`,
      },
    });

    return created;
  });

  await notifyAdmins({
    type: "REFUND",
    title: `${input.type === "REFUND" ? "Refund request" : "Dispute raised"}: ${referenceCode}`,
    body: `${txn.transactionRef} — ${input.reason.slice(0, 120)}`,
    href: "/admin/refunds-disputes",
  });

  return row;
}

export async function makerCheckerRefundAction(
  adminId: string,
  disputeId: string,
  action: "MAKER_APPROVE" | "CHECKER_CONFIRM" | "REJECT",
  note: string,
  providerRefundRef?: string,
) {
  const row = await prisma.fundingRefundDispute.findUnique({
    where: { id: disputeId },
    include: { transaction: true },
  });
  if (!row) throw new AppError("Refund/Dispute record not found.", 404, "NOT_FOUND");

  if (action === "MAKER_APPROVE") {
    const updated = await prisma.fundingRefundDispute.update({
      where: { id: disputeId },
      data: {
        status: "MAKER_APPROVED",
        makerAdminId: adminId,
        makerAt: new Date(),
        resolutionNote: note,
      },
    });
    await audit({ actorId: adminId, action: "REFUND_MAKER_APPROVED", resourceType: "FundingRefundDispute", resourceId: disputeId });
    return updated;
  }

  if (action === "CHECKER_CONFIRM") {
    if (row.makerAdminId === adminId) {
      throw new AppError("Maker-Checker rule: a different admin must confirm this refund/resolution.", 403, "MAKER_CHECKER_VIOLATION");
    }
    if (row.type === "REFUND" && (!providerRefundRef || providerRefundRef.trim().length < 4)) {
      throw new AppError("Provider refund reference is required before marking refund completed.", 400, "REFUND_REF_REQUIRED");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.fundingRefundDispute.update({
        where: { id: disputeId },
        data: {
          status: "RESOLVED",
          checkerAdminId: adminId,
          checkerAt: new Date(),
          resolvedAt: new Date(),
          providerRefundRef: providerRefundRef?.trim() || null,
          resolutionNote: note,
        },
      });

      if (row.type === "REFUND") {
        await tx.fundingTransaction.update({
          where: { id: row.transactionId },
          data: { status: "REFUNDED", escrowStatus: "REFUNDED" },
        });
      }

      await tx.fundingActivity.create({
        data: {
          transactionId: row.transactionId,
          proposalId: row.transaction.proposalId,
          actorId: adminId,
          action: `${row.type}_RESOLVED`,
          toStatus: row.type === "REFUND" ? "REFUNDED" : "RESOLVED",
          note: `${note}${providerRefundRef ? ` (Ref: ${providerRefundRef})` : ""}`,
        },
      });

      return res;
    });

    await Promise.all([
      notify({
        userId: row.transaction.investorId,
        type: "REFUND",
        title: `${row.type === "REFUND" ? "Refund completed" : "Dispute resolved"}`,
        body: `${row.referenceCode}: ${note}`,
        href: "/investor/transactions",
      }),
      notify({
        userId: row.transaction.entrepreneurId,
        type: "REFUND",
        title: `${row.type === "REFUND" ? "Refund update" : "Dispute resolved"}`,
        body: `${row.referenceCode}: ${note}`,
        href: "/entrepreneur/transactions",
      }),
    ]);

    return updated;
  }

  // REJECT
  const rejected = await prisma.fundingRefundDispute.update({
    where: { id: disputeId },
    data: { status: "REJECTED", checkerAdminId: adminId, resolvedAt: new Date(), resolutionNote: note },
  });
  return rejected;
}

// ---------------------------------------------------------------------------
// 6. INVESTOR & ADMIN DASHBOARD QUERIES
// ---------------------------------------------------------------------------

export async function getInvestorDashboardData(investorId: string) {
  await requireApprovedRole(investorId, "INVESTORS");
  const profile = await prisma.investorProfile.findUnique({ where: { userId: investorId } });

  const eligibleProposalWhere = {
    status: { in: ["PUBLISHED", "APPROVED"] as ProposalStatus[] },
    entrepreneur: {
      user: {
        status: "ACTIVE" as const,
        verificationRequests: { some: { module: "ENTREPRENEURS" as const, status: "APPROVED" as const } },
      },
    },
  };

  const [interests, transactions, saved, recentPublished, availableCount] = await Promise.all([
    prisma.investorInterest.findMany({
      where: { investorId },
      include: {
        proposal: {
          include: { entrepreneur: { select: { businessName: true, category: true } } },
        },
        agreement: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.fundingTransaction.findMany({
      where: { investorId },
      include: {
        proposal: { include: { entrepreneur: { select: { businessName: true } } } },
        agreement: true,
        refundsAndDisputes: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    profile
      ? prisma.savedProposal.findMany({ where: { investorId: profile.id } })
      : Promise.resolve([]),
    prisma.proposal.findMany({
      where: eligibleProposalWhere,
      include: {
        entrepreneur: {
          select: {
            businessName: true,
            category: true,
            user: { select: { name: true } },
          },
        },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 6,
    }),
    prisma.proposal.count({ where: eligibleProposalWhere }),
  ]);

  const stats = {
    availableProposals: availableCount,
    savedOpportunities: saved.length,
    interestsSubmitted: interests.length,
    interestsUnderReview: interests.filter((i) =>
      ["INTEREST_SUBMITTED", "UNDER_ADMIN_REVIEW", "MORE_INFORMATION_REQUIRED"].includes(i.status),
    ).length,
    approvedIntroductions: interests.filter((i) => Boolean(i.introductionApprovedAt)).length,
    activeDiscussions: interests.filter((i) =>
      ["DISCUSSION_SCHEDULED", "DUE_DILIGENCE", "NEGOTIATION", "AGREEMENT_PENDING"].includes(i.status),
    ).length,
    totalInitiatedMinor: transactions.reduce((s, t) => s + t.amountMinor, 0),
    totalVerifiedMinor: transactions
      .filter((t) => ["ESCROW_FUNDED", "SETTLEMENT_PENDING", "PARTIALLY_RELEASED", "SETTLED"].includes(t.status))
      .reduce((s, t) => s + t.amountMinor, 0),
    completedInvestments: transactions.filter((t) => t.status === "SETTLED").length,
  };

  return { stats, interests, transactions, savedIds: saved.map((s) => s.proposalId), recentPublished };
}

export async function getAdminFundingOverview() {
  const [
    totalEntrepreneurs,
    totalInvestors,
    pendingEntrepreneurVerifications,
    pendingInvestorVerifications,
    pendingProposals,
    publishedProposals,
    interests,
    agreements,
    transactions,
    refundsAndDisputes,
    auditLogs,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "ENTREPRENEUR" } }),
    prisma.user.count({ where: { role: "INVESTOR" } }),
    prisma.verificationRequest.count({ where: { module: "ENTREPRENEURS", status: "PENDING_REVIEW" } }),
    prisma.verificationRequest.count({ where: { module: "INVESTORS", status: "PENDING_REVIEW" } }),
    prisma.proposal.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.proposal.count({ where: { status: "PUBLISHED" } }),
    prisma.investorInterest.findMany({
      include: {
        investor: { select: { id: true, name: true, email: true } },
        proposal: { include: { entrepreneur: { include: { user: { select: { id: true, name: true, email: true } } } } } },
        agreement: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.investmentAgreement.findMany({
      include: {
        proposal: { select: { id: true, title: true, businessName: true } },
        investor: { select: { id: true, name: true } },
        entrepreneur: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.fundingTransaction.findMany({
      include: {
        proposal: { select: { id: true, title: true, businessName: true } },
        investor: { select: { id: true, name: true, email: true } },
        entrepreneur: { select: { id: true, name: true, email: true } },
        agreement: true,
        refundsAndDisputes: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.fundingRefundDispute.findMany({
      include: {
        transaction: {
          include: {
            proposal: { select: { title: true } },
            investor: { select: { name: true } },
            entrepreneur: { select: { name: true } },
          },
        },
        requestedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.fundingActivity.findMany({
      include: { actor: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return {
    summary: {
      totalEntrepreneurs,
      totalInvestors,
      pendingEntrepreneurVerifications,
      pendingInvestorVerifications,
      pendingProposals,
      publishedProposals,
      investorInterests: interests.length,
      agreementsPending: agreements.filter((a) => a.status !== "SIGNED" && a.status !== "CANCELLED").length,
      paymentsInitiated: transactions.filter((t) => t.status === "PAYMENT_INITIATED").length,
      paymentsPending: transactions.filter((t) => t.status === "PAYMENT_PENDING").length,
      settlementsPending: transactions.filter((t) => ["ESCROW_FUNDED", "SETTLEMENT_PENDING"].includes(t.status)).length,
      completedFunding: transactions.filter((t) => t.status === "SETTLED").length,
      refundsAndDisputes: refundsAndDisputes.filter((r) => r.status !== "RESOLVED" && r.status !== "REJECTED").length,
    },
    interests,
    agreements,
    transactions,
    refundsAndDisputes,
    auditLogs,
  };
}
