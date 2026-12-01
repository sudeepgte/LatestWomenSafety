import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";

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
  const cleanTitle = extras?.title?.trim() || null;
  if (cleanTitle && cleanTitle.length > 100) {
    throw new AppError("Review title must be 100 characters or fewer.", 400, "VALIDATION_ERROR");
  }

  const communicationRating = assertOptionalRating(extras?.communicationRating, "Communication rating");
  const professionalismRating = assertOptionalRating(extras?.professionalismRating, "Professionalism rating");
  const listeningRating = assertOptionalRating(extras?.listeningRating, "Listening rating");
  const experienceRating = assertOptionalRating(extras?.experienceRating, "Experience rating");

  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.memberId !== authorId) {
    throw new AppError("Booking not found.", 404, "NOT_FOUND");
  }
  if (booking.providerId === authorId) {
    throw new AppError("You cannot review your own consultation.", 403, "FORBIDDEN");
  }
  if (booking.status !== "COMPLETED") {
    throw new AppError("Reviews open after the appointment is completed.", 409, "INVALID_STATE");
  }
  const existing = await prisma.review.findUnique({ where: { bookingId } });
  if (existing) {
    throw new AppError("A review has already been submitted for this appointment.", 409, "ALREADY_EXISTS");
  }

  const review = await prisma.review.create({
    data: {
      bookingId,
      module: booking.module,
      authorId,
      subjectUserId: booking.providerId,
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

  await notify({
    userId: booking.providerId,
    type: "GENERAL",
    title:
      booking.module === "FITNESS"
        ? "You have received a new fitness review."
        : booking.module === "LAWYERS"
          ? "New client review received"
          : "New patient review received",
    body: `You received a ${rating}/5 rating for ${booking.module === "FITNESS" ? "training session" : "appointment"} ${booking.id.slice(0, 10)}.`,
    href:
      booking.module === "DOCTORS"
        ? "/doctors/dashboard/reviews"
        : booking.module === "LAWYERS"
          ? "/lawyer/dashboard/reviews"
          : booking.module === "FITNESS"
            ? "/fitness/trainer/reviews"
            : "/partner",
  }).catch(() => {});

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
    title: isLawyer ? "Lawyer replied to your review" : "Doctor replied to your review",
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
