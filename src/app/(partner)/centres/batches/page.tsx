import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { asProfileData } from "@/lib/martial-arts";
import { BatchBoard } from "@/components/martial/operations";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const centre = await prisma.martialCentre.findUnique({ where: { ownerId: user.id } });
  const disciplines = asProfileData(centre?.profileData).disciplines;
  return <BatchBoard disciplines={disciplines} />;
}
