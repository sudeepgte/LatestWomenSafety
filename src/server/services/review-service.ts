import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { notify } from "@/server/services/notification-service";

export async function createReview(
  authorId: string,
  bookingId: string,
  rating: number,
  comment: string,
  extras?: {
    communicationRating?: number;
    professionalismRating?: number;
    experienceRating?: number;
    title?: string;
  },
) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError("Choose an overall rating from 1 to 5.", 400, "VALIDATION_ERROR");
  }
  const cleanComment = comment.trim();
  if (cleanComment.length < 10 || cleanComment.length > 1000) {
    throw new AppError("Written feedback must be between 10 and 1000 characters.", 400, "VALIDATION_ERROR");
  }
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.memberId !== authorId) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  if (booking.status !== "COMPLETED") {
    throw new AppError("Reviews open after the appointment is completed.", 409, "INVALID_STATE");
  }
  const existing = await prisma.review.findUnique({ where: { bookingId } });
  if (existing) {
    throw new AppError("A review has already been submitted for this appointment.", 409, "ALREADY_EXISTS");
  }

  const formattedComment = extras?.title?.trim()
    ? `${extras.title.trim()} — ${cleanComment}`
    : cleanComment;

  const review = await prisma.review.create({
    data: {
      bookingId,
      module: booking.module,
      authorId,
      subjectUserId: booking.providerId,
      rating,
      comment: formattedComment,
    },
  });

  await notify({
    userId: booking.providerId,
    type: "GENERAL",
    title: "New patient review received",
    body: `You received a ${rating}/5 rating for appointment ${booking.id.slice(0, 10)}.`,
    href: booking.module === "DOCTORS" ? "/doctors/dashboard/reviews" : "/partner",
  }).catch(() => {});

  return review;
}

export async function listReviews(subjectUserId: string, module?: ModuleKey) {
  return prisma.review.findMany({
    where: { subjectUserId, ...(module ? { module } : {}) },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function myReviews(authorId: string) {
  return prisma.review.findMany({
    where: { authorId },
    include: { subject: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
}
