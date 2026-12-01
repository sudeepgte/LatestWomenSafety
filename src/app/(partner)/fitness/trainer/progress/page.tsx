import { requirePageUser } from "@/server/auth/page-guard";
import { listClientMetrics } from "@/server/services/fitness-ops-service";
import { prisma } from "@/server/database/prisma";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { ClientProgressView } from "@/components/fitness/client-progress-view";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const [rawMetrics, enrolledPurchases, bookings] = await Promise.all([
    listClientMetrics(user.id),
    prisma.packagePurchase.findMany({
      where: { trainerUserId: user.id },
      include: { member: { select: { id: true, name: true } } },
      distinct: ["memberId"],
    }),
    prisma.booking.findMany({
      where: { providerId: user.id, module: "FITNESS" },
      include: { member: { select: { id: true, name: true } } },
      distinct: ["memberId"],
    }),
  ]);

  const clientMap = new Map<string, string>();
  enrolledPurchases.forEach((p) => clientMap.set(p.member.id, p.member.name));
  bookings.forEach((b) => clientMap.set(b.member.id, b.member.name));

  const clients = Array.from(clientMap.entries()).map(([id, name]) => ({ id, name }));

  const metrics = rawMetrics.map((m) => ({
    id: m.id,
    member: {
      id: m.member.id,
      name: m.member.name,
    },
    assessedAt: m.assessedAt.toISOString(),
    weightGrams: m.weightGrams,
    bodyFatBps: m.bodyFatBps,
    chestMm: m.chestMm,
    waistMm: m.waistMm,
    hipMm: m.hipMm,
    muscleMassGrams: m.muscleMassGrams,
    notes: m.notes,
  }));

  return <ClientProgressView initialMetrics={metrics} clients={clients} />;
}
