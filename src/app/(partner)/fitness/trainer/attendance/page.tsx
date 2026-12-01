import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { AttendanceRosterView } from "@/components/fitness/attendance-roster-view";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const profile = await prisma.fitnessTrainerProfile.findUnique({
    where: { userId: user.id },
    include: { classes: true, sessions: true, packages: true },
  });

  const options = [
    ...(profile?.packages || []).map((item) => ({ id: item.id, label: `Package · ${item.name}`, type: "PACKAGE" })),
    ...(profile?.classes || []).map((item) => ({ id: item.id, label: `Class · ${item.title}`, type: "CLASS" })),
    ...(profile?.sessions || []).map((item) => ({ id: item.id, label: `Session · ${item.title}`, type: "SESSION" })),
  ];

  return <AttendanceRosterView options={options} />;
}
