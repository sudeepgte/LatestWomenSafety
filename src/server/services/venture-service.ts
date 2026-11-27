import { LIVE_INVESTMENT_ENABLED } from "@/config/features";
import { AppError } from "@/lib/errors";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { ensureConversation } from "@/server/services/booking-service";
import { attachProviderOrder, createPaymentOrder } from "@/server/services/payment-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import { notify } from "@/server/services/notification-service";
import type { entrepreneurProfileSchema, investorProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

async function approved(userId: string, module: "ENTREPRENEURS" | "INVESTORS") {
  const request = await prisma.verificationRequest.findFirst({
    where: { userId, module, status: "APPROVED", user: { status: "ACTIVE" } },
  });
  if (!request) throw new AppError("This profile is not available.", 404, "NOT_FOUND");
}

export async function saveEntrepreneur(userId: string, input: z.infer<typeof entrepreneurProfileSchema>) {
  const data = {
    bio: input.bio,
    businessName: input.businessName,
    category: input.category,
    stage: input.stage,
    description: input.description,
    registrationInfo: input.registrationInfo || null,
  };
  const profile = await prisma.entrepreneurProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  await ensureDraft(userId, "ENTREPRENEURS");
  return profile;
}

export async function saveProposal(userId: string, input: {
  id?: string;
  title: string;
  summary: string;
  problem: string;
  solution: string;
  targetMarket: string;
  businessModel: string;
  revenueModel: string;
  stage: string;
  funding: string;
  useOfFunds: string;
  projections: string;
  team: string;
  visibility: "PUBLIC" | "RESTRICTED";
  submit?: boolean;
}) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  await approved(userId, "ENTREPRENEURS");
  if (!profile) throw new AppError("Complete your founder profile first.", 400, "INCOMPLETE");
  const data = {
    title: input.title,
    summary: input.summary,
    problem: input.problem,
    solution: input.solution,
    targetMarket: input.targetMarket,
    businessModel: input.businessModel,
    revenueModel: input.revenueModel,
    stage: input.stage,
    fundingMinor: parseFee(input.funding),
    useOfFunds: input.useOfFunds,
    projections: input.projections,
    team: input.team,
    visibility: input.visibility,
    status: input.submit ? "SUBMITTED" as const : "DRAFT" as const,
  };
  if (input.id) {
    const existing = await prisma.proposal.findFirst({ where: { id: input.id, entrepreneurId: profile.id } });
    if (!existing) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
    if (["PUBLISHED", "CLOSED"].includes(existing.status)) {
      throw new AppError("This proposal can no longer be edited.", 409, "INVALID_STATE");
    }
    return prisma.proposal.update({ where: { id: existing.id }, data });
  }
  return prisma.proposal.create({ data: { ...data, entrepreneurId: profile.id } });
}

export async function myProposals(userId: string) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  if (!profile) return [];
  return prisma.proposal.findMany({
    where: { entrepreneurId: profile.id },
    include: { interests: true, questions: true, meetings: true, investments: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function listInvestorsForFounder(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const where = {
    user: { status: "ACTIVE" as const, verificationRequests: { some: { module: "INVESTORS" as const, status: "APPROVED" as const } } },
  };
  const [total, items] = await prisma.$transaction([
    prisma.investorProfile.count({ where }),
    prisma.investorProfile.findMany({
      where,
      include: { user: { select: { id: true, name: true, isDemo: true } } },
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function saveInvestor(userId: string, input: z.infer<typeof investorProfileSchema>) {
  const minMinor = parseFee(input.minTicket);
  const maxMinor = parseFee(input.maxTicket);
  if (maxMinor < minMinor) throw new AppError("The maximum ticket must be at least the minimum.", 400, "INVALID_AMOUNT");
  const data = { background: input.background, industries: input.industries, minMinor, maxMinor, bio: input.bio };
  const profile = await prisma.investorProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  await ensureDraft(userId, "INVESTORS");
  return profile;
}

export async function marketplace(investorId: string, search: URLSearchParams) {
  await approved(investorId, "INVESTORS");
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const where = {
    status: "PUBLISHED" as const,
    ...(search.get("stage") ? { stage: search.get("stage")! } : {}),
    ...(search.get("fundingMax") ? { fundingMinor: { lte: Number(search.get("fundingMax")) } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { entrepreneur: { businessName: { contains: q, mode: "insensitive" as const } } },
            { entrepreneur: { category: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.proposal.count({ where }),
    prisma.proposal.findMany({
      where,
      include: { entrepreneur: { include: { user: { select: { name: true, isDemo: true } } } } },
      skip: paging.skip,
      take: paging.take,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function proposalForInvestor(investorId: string, proposalId: string) {
  await approved(investorId, "INVESTORS");
  const proposal = await prisma.proposal.findFirst({
    where: { id: proposalId, status: "PUBLISHED" },
    include: {
      entrepreneur: { include: { user: { select: { id: true, name: true, isDemo: true } } } },
      questions: { where: { investorId }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  const unlock = await prisma.proposalUnlock.findUnique({
    where: { proposalId_investorId: { proposalId, investorId } },
  });
  const restricted = proposal.visibility === "RESTRICTED" && !unlock;
  return {
    ...proposal,
    problem: restricted ? null : proposal.problem,
    projections: restricted ? null : proposal.projections,
    useOfFunds: restricted ? null : proposal.useOfFunds,
    restricted,
  };
}

export async function expressInterest(investorId: string, proposalId: string, message: string) {
  const proposal = await prisma.proposal.findFirst({
    where: { id: proposalId, status: "PUBLISHED" },
    include: { entrepreneur: true },
  });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  await approved(investorId, "INVESTORS");
  const interest = await prisma.investorInterest.upsert({
    where: { investorId_proposalId: { investorId, proposalId } },
    create: { investorId, proposalId, message, status: "EXPRESSED" },
    update: { message, status: "EXPRESSED" },
  });
  await ensureConversation(`${proposalId}:${investorId}`, "ENTREPRENEURS", investorId, proposal.entrepreneur.userId, "PROPOSAL");
  await notify({
    userId: proposal.entrepreneur.userId,
    type: "INVESTOR_INTEREST",
    title: "An investor is interested",
    body: "An investor expressed interest in one of your proposals.",
    href: "/entrepreneur/dashboard",
  });
  return interest;
}

export async function askQuestion(investorId: string, proposalId: string, question: string) {
  const proposal = await prisma.proposal.findFirst({ where: { id: proposalId, status: "PUBLISHED" }, include: { entrepreneur: true } });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  await approved(investorId, "INVESTORS");
  const row = await prisma.proposalQuestion.create({ data: { proposalId, investorId, question } });
  await notify({
    userId: proposal.entrepreneur.userId,
    type: "GENERAL",
    title: "New investor question",
    body: "An investor asked a question about your proposal.",
    href: "/entrepreneur/dashboard",
  });
  return row;
}

export async function answerQuestion(founderId: string, questionId: string, answer: string) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId: founderId } });
  const question = await prisma.proposalQuestion.findFirst({
    where: { id: questionId, proposal: { entrepreneurId: profile?.id || "" } },
  });
  if (!question) throw new AppError("Question not found.", 404, "NOT_FOUND");
  const updated = await prisma.proposalQuestion.update({
    where: { id: question.id },
    data: { answer, answeredAt: new Date() },
  });
  await notify({
    userId: question.investorId,
    type: "GENERAL",
    title: "Your question was answered",
    body: "The founder replied to your question.",
    href: `/investor/proposal/${question.proposalId}`,
  });
  return updated;
}

export async function requestMeeting(investorId: string, proposalId: string, startsAt: string, note?: string) {
  const proposal = await prisma.proposal.findFirst({ where: { id: proposalId, status: "PUBLISHED" }, include: { entrepreneur: true } });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  await approved(investorId, "INVESTORS");
  const meeting = await prisma.meetingRequest.create({
    data: {
      proposalId,
      investorId,
      entrepreneurId: proposal.entrepreneur.userId,
      startsAt: new Date(startsAt),
      note,
    },
  });
  await notify({
    userId: proposal.entrepreneur.userId,
    type: "MEETING_REQUEST",
    title: "Meeting requested",
    body: "An investor requested a meeting.",
    href: "/entrepreneur/dashboard",
  });
  return meeting;
}

export async function respondMeeting(userId: string, meetingId: string, status: "ACCEPTED" | "DECLINED" | "CANCELLED") {
  const meeting = await prisma.meetingRequest.findFirst({
    where: { id: meetingId, OR: [{ investorId: userId }, { entrepreneurId: userId }] },
  });
  if (!meeting) throw new AppError("Meeting not found.", 404, "NOT_FOUND");
  const updated = await prisma.meetingRequest.update({ where: { id: meeting.id }, data: { status } });
  const other = meeting.investorId === userId ? meeting.entrepreneurId : meeting.investorId;
  await notify({ userId: other, type: "MEETING_REQUEST", title: "Meeting updated", body: `A meeting is now ${status.toLowerCase()}.`, href: "/notifications" });
  return updated;
}

export async function sandboxInvest(investorId: string, proposalId: string, amount: string, note: string) {
  if (LIVE_INVESTMENT_ENABLED) {
    throw new AppError("Live investment is not enabled.", 403, "LIVE_INVESTMENT_DISABLED");
  }
  const proposal = await prisma.proposal.findFirst({ where: { id: proposalId, status: "PUBLISHED" }, include: { entrepreneur: true } });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  const investor = await prisma.investorProfile.findUnique({ where: { userId: investorId } });
  if (!investor) throw new AppError("Complete your investor profile first.", 400, "INCOMPLETE");
  await approved(investorId, "INVESTORS");
  const amountMinor = parseFee(amount);
  if (amountMinor < investor.minMinor || amountMinor > investor.maxMinor) {
    throw new AppError("The amount is outside your saved investment range.", 400, "INVALID_AMOUNT");
  }
  const record = await prisma.investmentRecord.create({
    data: {
      proposalId,
      investorId,
      amountMinor,
      status: "SANDBOX_PLEDGE",
      note: `${note} This is a non-binding sandbox pledge and does not move money.`,
    },
  });
  await notify({
    userId: proposal.entrepreneur.userId,
    type: "GENERAL",
    title: "Sandbox pledge recorded",
    body: "An investor recorded a non-binding sandbox pledge. No money has moved.",
    href: "/entrepreneur/wallet",
  });
  return record;
}

export async function createUnlockOrder(investorId: string, proposalId: string) {
  const proposal = await prisma.proposal.findFirst({ where: { id: proposalId, status: "PUBLISHED", visibility: "RESTRICTED" } });
  if (!proposal) throw new AppError("This proposal does not require an unlock payment.", 404, "NOT_FOUND");
  await approved(investorId, "INVESTORS");
  const order = await prisma.$transaction(async (tx) =>
    createPaymentOrder(tx, {
      userId: investorId,
      module: "INVESTORS",
      referenceType: "PROPOSAL_UNLOCK",
      amountMinor: 49900,
      proposalId,
      idempotencyKey: `unlock:${investorId}:${proposalId}`,
    }),
  );
  return attachProviderOrder(order);
}

export async function portfolio(investorId: string) {
  const profile = await prisma.investorProfile.findUnique({ where: { userId: investorId } });
  const [investments, interests, saved] = await Promise.all([
    prisma.investmentRecord.findMany({ where: { investorId }, include: { proposal: { include: { entrepreneur: true } } } }),
    prisma.investorInterest.findMany({ where: { investorId }, include: { proposal: true } }),
    profile ? prisma.savedProposal.findMany({ where: { investorId: profile.id } }) : Promise.resolve([]),
  ]);
  const sandboxTotal = investments
    .filter((item) => item.status === "SANDBOX_PLEDGE")
    .reduce((sum, item) => sum + item.amountMinor, 0);
  return { investments, interests, saved, sandboxTotal, liveMoneyMovement: false };
}

export async function saveProposalBookmark(investorId: string, proposalId: string) {
  const profile = await prisma.investorProfile.findUnique({ where: { userId: investorId } });
  if (!profile) throw new AppError("Complete your investor profile first.", 400, "INCOMPLETE");
  return prisma.savedProposal.upsert({
    where: { investorId_proposalId: { investorId: profile.id, proposalId } },
    create: { investorId: profile.id, proposalId },
    update: {},
  });
}

export async function founderWallet(userId: string) {
  const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId } });
  const interests = profile
    ? await prisma.investorInterest.findMany({ where: { proposal: { entrepreneurId: profile.id } }, include: { proposal: true, investor: { select: { name: true } } } })
    : [];
  const pledges = profile
    ? await prisma.investmentRecord.findMany({ where: { proposal: { entrepreneurId: profile.id } }, include: { proposal: true } })
    : [];
  return {
    interests,
    pledges,
    notice: "Figures are non-binding sandbox records. Fight D Fear does not move investment funds.",
  };
}

export async function reviewProposal(actorId: string, proposalId: string, decision: "PUBLISHED" | "REJECTED" | "CHANGES_REQUESTED", note?: string) {
  const proposal = await prisma.proposal.findUnique({ where: { id: proposalId }, include: { entrepreneur: true } });
  if (!proposal) throw new AppError("Proposal not found.", 404, "NOT_FOUND");
  const status = decision === "PUBLISHED" ? "PUBLISHED" : decision === "REJECTED" ? "REJECTED" : "CHANGES_REQUESTED";
  const updated = await prisma.proposal.update({ where: { id: proposal.id }, data: { status, reviewNote: note } });
  await notify({
    userId: proposal.entrepreneur.userId,
    type: decision === "PUBLISHED" ? "PROPOSAL_APPROVED" : "REJECTED",
    title: `Proposal ${status.replaceAll("_", " ").toLowerCase()}`,
    body: note || "Your proposal review status changed.",
    href: "/entrepreneur/dashboard",
  });
  return { updated, actorId };
}
