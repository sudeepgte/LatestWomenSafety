import { notFound } from "next/navigation";
import { getTrainer } from "@/server/services/fitness-service";
import { prisma } from "@/server/database/prisma";
import { requirePageUser } from "@/server/auth/page-guard";
import { AppError } from "@/lib/errors";
import { PremiumTrainerProfileClient } from "@/components/fitness/premium-trainer-profile-client";

export const dynamic = "force-dynamic";

export default async function PublicTrainerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ book?: string; packageId?: string }>;
}) {
  // Ensure authenticated member or provider
  const currentUser = await requirePageUser(["MEMBER"]);

  const { id } = await params;
  const sParams = await searchParams;

  let trainer;
  try {
    trainer = await getTrainer(id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  const [reviews, eligibleRaw, reviewedCount] = await Promise.all([
    prisma.review.findMany({
      where: { subjectUserId: trainer.userId, module: "FITNESS" },
      include: { author: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
    prisma.booking.findMany({
      where: {
        memberId: currentUser.id,
        providerId: trainer.userId,
        module: "FITNESS",
        status: "COMPLETED",
        review: null,
      },
      select: { id: true, resourceType: true, startsAt: true },
      orderBy: { startsAt: "desc" },
      take: 10,
    }),
    prisma.review.count({
      where: {
        authorId: currentUser.id,
        subjectUserId: trainer.userId,
        module: "FITNESS",
      },
    }),
  ]);

  const eligibleBookings = eligibleRaw.map((b) => ({
    id: b.id,
    resourceType: b.resourceType,
    startsAt: b.startsAt.toISOString(),
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PremiumTrainerProfileClient
        trainer={trainer}
        reviews={reviews}
        initialBookPackageId={sParams.packageId}
        eligibleBookings={eligibleBookings}
        hasReviewed={reviewedCount > 0}
      />
    </div>
  );
}
