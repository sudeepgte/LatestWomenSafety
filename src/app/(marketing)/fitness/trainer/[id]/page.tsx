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
  await requirePageUser(["MEMBER"]);

  const { id } = await params;
  const sParams = await searchParams;

  let trainer;
  try {
    trainer = await getTrainer(id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  const reviews = await prisma.review.findMany({
    where: { subjectUserId: trainer.userId, module: "FITNESS" },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 12,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PremiumTrainerProfileClient
        trainer={trainer}
        reviews={reviews}
        initialBookPackageId={sParams.packageId}
      />
    </div>
  );
}
