import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { GradingBoard } from "@/components/martial/operations";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] },
      batch: { program: { centre: { ownerId: user.id } } },
    },
    include: {
      member: { select: { name: true } },
      batch: { include: { program: true } },
      attendanceMarks: { select: { status: true } },
    },
  });
  return (
    <GradingBoard
      trainees={enrollments.map((item) => {
        const recorded = item.attendanceMarks.length;
        const present = item.attendanceMarks.filter((m) => m.status === "PRESENT" || m.status === "LATE").length;
        const attendanceRate = recorded ? Math.round((present / recorded) * 100) : null;
        return {
          id: item.id,
          name: item.member.name,
          rank: item.currentRank,
          discipline: item.batch.program.discipline,
          attendanceCount: recorded,
          attendanceRate,
        };
      })}
    />
  );
}
