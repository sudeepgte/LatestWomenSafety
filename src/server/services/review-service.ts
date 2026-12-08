import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { invalidateModuleRecord } from "@/server/redis/invalidate";
import { publishUserEvent } from "@/server/redis/pubsub";
import { notify } from "@/server/services/notification-service";

function containsUnsafeMarkup(text: string): boolean {
  return /<\s*script\b|javascript:|on\w+\s*=|<\s*iframe\b/i.test(text);
}

function assertOptionalRating(value: number | undefined, label: string) {
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new AppError(`${label} must be between 1 and 5.`, 400, "VALIDATION_ERROR");
  }
  return value;
}

export async function createReview(
  authorId: string,
  bookingId: string,
  rating: number,
  comment: string,
  extras?: {
    communicationRating?: number;
    professionalismRating?: number;
    listeningRating?: number;
    experienceRating?: number;
    title?: string;
    wouldRecommend?: boolean;
  },
) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError("Choose an overall rating from 1 to 5.", 400, "VALIDATION_ERROR");
  }
  const cleanComment = comment.trim();
  if (cleanComment.length < 10 || cleanComment.length > 1000) {
    throw new AppError("Written feedback must be between 10 and 1000 characters.", 400, "VALIDATION_ERROR");
  }
  if (containsUnsafeMarkup(cleanComment)) {
    throw new AppError("Review text contains unsupported HTML or script content.", 400, "VALIDATION_ERROR");
  }
  const cleanTitle = extras?.title?.trim() || null;
  if (cleanTitle && cleanTitle.length > 100) {
    throw new AppError("Review title must be 100 characters or fewer.", 400, "VALIDATION_ERROR");
  }
  if (cleanTitle && containsUnsafeMarkup(cleanTitle)) {
    throw new AppError("Review title contains unsupported HTML or script content.", 400, "VALIDATION_ERROR");
  }

  const communicationRating = assertOptionalRating(extras?.communicationRating, "Communication rating");
  const professionalismRating = assertOptionalRating(extras?.professionalismRating, "Professionalism rating");
  const listeningRating = assertOptionalRating(extras?.listeningRating, "Listening rating");
  const experienceRating = assertOptionalRating(extras?.experienceRating, "Experience rating");

  const { booking, review } = await prisma.$transaction(async (tx) => {
    const foundBooking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!foundBooking || foundBooking.memberId !== authorId) {
      throw new AppError("Booking not found.", 404, "NOT_FOUND");
    }
    if (foundBooking.providerId === authorId) {
      throw new AppError("You cannot review your own consultation.", 403, "FORBIDDEN");
    }
    if (foundBooking.status !== "COMPLETED") {
      throw new AppError("Reviews open after the appointment is completed.", 409, "INVALID_STATE");
    }
    const existing = await tx.review.findUnique({ where: { bookingId } });
    if (existing) {
      throw new AppError("A review has already been submitted for this appointment.", 409, "ALREADY_EXISTS");
    }

    try {
      const created = await tx.review.create({
        data: {
          bookingId,
          module: foundBooking.module,
          authorId,
          subjectUserId: foundBooking.providerId,
          rating,
          communicationRating,
          professionalismRating,
          listeningRating,
          experienceRating,
          title: cleanTitle,
          comment: cleanComment,
          wouldRecommend: extras?.wouldRecommend ?? true,
        },
      });
      return { booking: foundBooking, review: created };
    } catch (err: unknown) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "P2002"
      ) {
        throw new AppError("A review has already been submitted for this appointment.", 409, "ALREADY_EXISTS");
      }
      throw err;
    }
  });

  await notify({
    userId: booking.providerId,
    type: "GENERAL",
    title:
      booking.module === "FITNESS"
        ? "You have received a new fitness review."
        : booking.module === "LAWYERS"
          ? "New client review received"
          : "New Patient Review",
    body:
      booking.module === "DOCTORS"
        ? "You have received a new patient review for a completed consultation."
        : `You received a ${rating}/5 rating for ${booking.module === "FITNESS" ? "training session" : "appointment"} ${booking.id.slice(0, 10)}.`,
    href:
      booking.module === "DOCTORS"
        ? "/doctors/dashboard/reviews"
        : booking.module === "LAWYERS"
          ? "/lawyer/dashboard/reviews"
          : booking.module === "FITNESS"
            ? "/fitness/trainer/reviews"
            : "/partner",
  }).catch(() => {});

  await publishUserEvent(booking.providerId, {
    kind: "booking",
    module: booking.module,
    id: booking.id,
    status: "REVIEWED",
  }).catch(() => {});

  await invalidateModuleRecord(booking.module, booking.providerId).catch(() => {});

  return review;
}

export async function replyToReview(providerId: string, reviewId: string, replyText: string) {
  const cleanReply = replyText.trim();
  if (cleanReply.length < 5 || cleanReply.length > 1000) {
    throw new AppError("Reply must be between 5 and 1000 characters.", 400, "VALIDATION_ERROR");
  }

  const review = await prisma.review.findUnique({ where: { id: reviewId } });
  if (!review || review.subjectUserId !== providerId) {
    throw new AppError("Review not found.", 404, "NOT_FOUND");
  }

  const updated = await prisma.review.update({
    where: { id: reviewId },
    data: {
      doctorReply: cleanReply,
      doctorRepliedAt: new Date(),
    },
  });

  const isLawyer = review.module === "LAWYERS";
  await notify({
    userId: review.authorId,
    type: "GENERAL",
    title: review.module === "GLOW_SPACE" ? "Your stylist replied to your review" : isLawyer ? "Lawyer replied to your review" : "Doctor replied to your review",
    body: isLawyer
      ? "Your lawyer responded to your consultation review."
      : "Your doctor responded to your consultation review.",
    href: isLawyer ? "/lawyers/consultations" : "/reviews",
  }).catch(() => {});

  return updated;
}

export async function listReviews(subjectUserId: string, module?: ModuleKey) {
  return prisma.review.findMany({
    where: { subjectUserId, ...(module ? { module } : {}) },
    include: {
      author: { select: { name: true } },
      booking: { select: { id: true, startsAt: true, mode: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function providerReviewsQuery(
  providerId: string,
  module: ModuleKey,
  filters?: {
    rating?: number;
    mode?: string;
    from?: string;
    to?: string;
    sort?: string;
  },
) {
  const fromDate = filters?.from ? new Date(`${filters.from}T00:00:00`) : null;
  const toDate = filters?.to ? new Date(`${filters.to}T23:59:59`) : null;

  const orderBy =
    filters?.sort === "highest"
      ? [{ rating: "desc" as const }, { createdAt: "desc" as const }]
      : filters?.sort === "lowest"
        ? [{ rating: "asc" as const }, { createdAt: "desc" as const }]
        : [{ createdAt: "desc" as const }];

  return prisma.review.findMany({
    where: {
      subjectUserId: providerId,
      module,
      ...(filters?.rating && filters.rating >= 1 && filters.rating <= 5 ? { rating: filters.rating } : {}),
      ...(filters?.mode && filters.mode !== "ALL" ? { booking: { mode: filters.mode } } : {}),
      ...((fromDate || toDate)
        ? {
            createdAt: {
              ...(fromDate && !Number.isNaN(fromDate.getTime()) ? { gte: fromDate } : {}),
              ...(toDate && !Number.isNaN(toDate.getTime()) ? { lte: toDate } : {}),
            },
          }
        : {}),
    },
    include: {
      author: { select: { id: true, name: true } },
      booking: { select: { id: true, startsAt: true, mode: true } },
    },
    orderBy,
  });
}

export function doctorReviewsQuery(
  providerId: string,
  filters?: {
    rating?: number;
    mode?: string;
    from?: string;
    to?: string;
    sort?: string;
  },
) {
  return providerReviewsQuery(providerId, "DOCTORS", filters);
}

const ALLOWED_PAGE_SIZES = new Set([10, 25, 50, 100]);

export async function doctorReviewsDashboardQuery(
  providerId: string,
  filters?: {
    q?: string;
    rating?: number;
    mode?: string;
    from?: string;
    to?: string;
    sort?: string;
    page?: number;
    pageSize?: number;
  },
) {
  const fromDate = filters?.from ? new Date(`${filters.from}T00:00:00`) : null;
  const toDate = filters?.to ? new Date(`${filters.to}T23:59:59.999`) : null;

  if (fromDate && Number.isNaN(fromDate.getTime())) {
    throw new AppError("Invalid 'From' date.", 400, "VALIDATION_ERROR");
  }
  if (toDate && Number.isNaN(toDate.getTime())) {
    throw new AppError("Invalid 'To' date.", 400, "VALIDATION_ERROR");
  }
  if (fromDate && toDate && fromDate > toDate) {
    throw new AppError("'From' date cannot be after 'To' date.", 400, "VALIDATION_ERROR");
  }

  const rawPageSize = Number(filters?.pageSize || 10);
  const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 10;
  const requestedPage = Math.max(1, Math.floor(Number(filters?.page || 1)) || 1);
  const queryText = filters?.q?.trim() || "";

  const baseWhere = {
    subjectUserId: providerId,
    module: "DOCTORS" as ModuleKey,
  };

  const filteredWhere = {
    ...baseWhere,
    ...(filters?.rating && filters.rating >= 1 && filters.rating <= 5 ? { rating: filters.rating } : {}),
    ...(filters?.mode && filters.mode !== "ALL" ? { booking: { mode: filters.mode } } : {}),
    ...((fromDate || toDate)
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(queryText
      ? {
          OR: [
            { comment: { contains: queryText, mode: "insensitive" as const } },
            { title: { contains: queryText, mode: "insensitive" as const } },
            { author: { name: { contains: queryText, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const orderBy =
    filters?.sort === "oldest"
      ? [{ createdAt: "asc" as const }]
      : filters?.sort === "highest"
        ? [{ rating: "desc" as const }, { createdAt: "desc" as const }]
        : filters?.sort === "lowest"
          ? [{ rating: "asc" as const }, { createdAt: "desc" as const }]
          : [{ createdAt: "desc" as const }];

  const [allMeta, filteredTotal] = await Promise.all([
    prisma.review.findMany({
      where: baseWhere,
      select: {
        rating: true,
        wouldRecommend: true,
        doctorReply: true,
        createdAt: true,
        booking: { select: { mode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.review.count({ where: filteredWhere }),
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredTotal / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const skip = (page - 1) * pageSize;

  const rows = await prisma.review.findMany({
    where: filteredWhere,
    select: {
      id: true,
      bookingId: true,
      rating: true,
      communicationRating: true,
      professionalismRating: true,
      listeningRating: true,
      experienceRating: true,
      title: true,
      comment: true,
      wouldRecommend: true,
      doctorReply: true,
      doctorRepliedAt: true,
      createdAt: true,
      author: { select: { id: true, name: true } },
      booking: { select: { id: true, startsAt: true, mode: true } },
    },
    orderBy,
    skip,
    take: pageSize,
  });

  const totalReviews = allMeta.length;
  const ratingSum = allMeta.reduce((acc, r) => acc + r.rating, 0);
  const averageRating = totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(2)) : 0;
  const positiveReviewsCount = allMeta.filter((r) => r.rating >= 4).length;
  const positivePct = totalReviews > 0 ? Math.round((positiveReviewsCount / totalReviews) * 100) : 0;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const reviewsThisMonth = allMeta.filter((r) => r.createdAt >= monthStart).length;

  const recommendTracked = allMeta.filter((r) => r.wouldRecommend !== null);
  const recommendCount = recommendTracked.filter((r) => r.wouldRecommend === true).length;
  const recommendPct =
    recommendTracked.length > 0 ? Math.round((recommendCount / recommendTracked.length) * 100) : null;

  const repliedCount = allMeta.filter((r) => Boolean(r.doctorReply)).length;
  const latestFeedbackAt = allMeta[0]?.createdAt ? allMeta[0].createdAt.toISOString() : null;

  const distribution = [5, 4, 3, 2, 1].map((star) => {
    const count = allMeta.filter((r) => r.rating === star).length;
    const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
    return { rating: star, count, pct };
  });

  const modeCounts = new Map<string, number>();
  for (const item of allMeta) {
    const mode = item.booking?.mode || "OTHER";
    modeCounts.set(mode, (modeCounts.get(mode) || 0) + 1);
  }
  const byMode = Array.from(modeCounts.entries())
    .map(([mode, count]) => ({ mode, count }))
    .sort((a, b) => b.count - a.count);

  return {
    analytics: {
      totalReviews,
      averageRating,
      positiveReviewsCount,
      positivePct,
      reviewsThisMonth,
      recommendCount,
      recommendPct,
      repliedCount,
      latestFeedbackAt,
      distribution,
      byMode,
    },
    reviews: rows.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      rating: r.rating,
      communicationRating: r.communicationRating,
      professionalismRating: r.professionalismRating,
      listeningRating: r.listeningRating,
      experienceRating: r.experienceRating,
      title: r.title,
      comment: r.comment,
      wouldRecommend: r.wouldRecommend,
      doctorReply: r.doctorReply,
      doctorRepliedAt: r.doctorRepliedAt ? r.doctorRepliedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      author: {
        id: r.author.id,
        name: r.author.name,
      },
      booking: r.booking
        ? {
            id: r.booking.id,
            startsAt: r.booking.startsAt.toISOString(),
            mode: r.booking.mode,
          }
        : null,
    })),
    pagination: {
      page,
      pageSize,
      total: filteredTotal,
      pageCount,
    },
  };
}

export function lawyerReviewsQuery(
  providerId: string,
  filters?: {
    rating?: number;
    mode?: string;
    from?: string;
    to?: string;
    sort?: string;
  },
) {
  return providerReviewsQuery(providerId, "LAWYERS", filters);
}

export async function myReviews(authorId: string) {
  return prisma.review.findMany({
    where: { authorId },
    include: {
      subject: {
        select: {
          id: true,
          name: true,
          doctorProfile: { select: { specialization: true, professionalData: true } },
          lawyerProfile: { select: { practiceAreas: true, professionalData: true } },
        },
      },
      booking: { select: { id: true, startsAt: true, mode: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function myReviewsDashboard(authorId: string) {
  const [submitted, pendingBookings] = await Promise.all([
    myReviews(authorId),
    prisma.booking.findMany({
      where: {
        memberId: authorId,
        module: "DOCTORS",
        status: "COMPLETED",
        review: { is: null },
      },
      include: {
        provider: {
          select: {
            id: true,
            name: true,
            doctorProfile: { select: { specialization: true, professionalData: true } },
          },
        },
      },
      orderBy: { startsAt: "desc" },
    }),
  ]);

  return {
    submittedReviews: submitted.map((r) => {
      const isLawyer = r.module === "LAWYERS";
      const docPd = r.subject.doctorProfile?.professionalData as { personal?: { avatarFileId?: string } } | null;
      const lawPd = r.subject.lawyerProfile?.professionalData as { personal?: { avatarFileId?: string } } | null;
      return {
        id: r.id,
        bookingId: r.bookingId,
        module: r.module,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        doctorReply: r.doctorReply,
        doctorRepliedAt: r.doctorRepliedAt ? r.doctorRepliedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        providerName: r.subject.name,
        specialization: isLawyer
          ? r.subject.lawyerProfile?.practiceAreas || "Legal Advocate"
          : r.subject.doctorProfile?.specialization || "Specialist",
        avatarFileId: (isLawyer ? lawPd : docPd)?.personal?.avatarFileId || null,
        mode: r.booking?.mode || null,
        appointmentStartsAt: r.booking?.startsAt ? r.booking.startsAt.toISOString() : null,
      };
    }),
    pendingReviews: pendingBookings.map((b) => {
      const docPd = b.provider.doctorProfile?.professionalData as { personal?: { avatarFileId?: string } } | null;
      return {
        bookingId: b.id,
        doctorName: b.provider.name,
        specialization: b.provider.doctorProfile?.specialization || "Specialist",
        avatarFileId: docPd?.personal?.avatarFileId || null,
        mode: b.mode,
        startsAt: b.startsAt.toISOString(),
      };
    }),
  };
}
