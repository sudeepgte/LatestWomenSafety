import { requirePageUser } from "@/server/auth/page-guard";
import { listTrainerPackages } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { PackagesClientView } from "@/components/fitness/packages-client-view";
import { prisma } from "@/server/database/prisma";
import { mergeTrainerProfile } from "@/lib/fitness-profile";

export const dynamic = "force-dynamic";

export default async function PackagesPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const [rawPackages, profile] = await Promise.all([
    listTrainerPackages(user.id),
    prisma.fitnessTrainerProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const data = profile ? mergeTrainerProfile(profile.professionalData) : null;
  const trainerModes = data?.audience?.delivery || ["STUDIO", "ONLINE"];

  const packages = rawPackages.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    deliveryMode: p.deliveryMode,
    meetingLink: p.meetingLink ?? null,
    priceMinor: p.priceMinor,
    sessions: p.sessions,
    validityDays: p.validityDays,
    reference: p.reference || `PKG-${p.id.slice(0, 8).toUpperCase()}`,
    active: p.active,
    qrEnabled: p.qrEnabled,
    benefits: p.benefits,
    cancellationPolicy: p.cancellationPolicy,
    refundPolicy: p.refundPolicy,
    archivedAt: p.archivedAt?.toISOString() || null,
    _count: {
      purchases: p._count.purchases,
    },
  }));

  return (
    <PackagesClientView
      initialPackages={packages}
      trainerModes={trainerModes}
    />
  );
}
