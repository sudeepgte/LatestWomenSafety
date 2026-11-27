import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";

export async function createReview(authorId: string, bookingId: string, rating: number, comment: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AppError("Choose a rating from 1 to 5.", 400, "VALIDATION_ERROR");
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.memberId !== authorId) throw new AppError("Booking not found.", 404, "NOT_FOUND");
  if (booking.status !== "COMPLETED") throw new AppError("Reviews open after the booking is completed.", 409, "INVALID_STATE");
  return prisma.review.create({
    data: {
      bookingId,
      module: booking.module,
      authorId,
      subjectUserId: booking.providerId,
      rating,
      comment: comment.trim(),
    },
  });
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
