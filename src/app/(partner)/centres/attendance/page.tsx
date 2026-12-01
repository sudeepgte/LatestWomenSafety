import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { AttendanceBoard } from "@/components/martial/operations";
export const dynamic = "force-dynamic";
export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const batches = await prisma.batch.findMany({ where: { active: true, program: { centre: { ownerId: user.id } } }, select: { id: true, name: true } });
  return <AttendanceBoard batches={batches} />;
}
