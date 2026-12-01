import { requirePageUser } from "@/server/auth/page-guard";
import { pastSessions } from "@/server/services/martial-ops-service";
import { PastSessionsBoard, type PastSessionsData } from "@/components/martial/past-sessions-board";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const data = (await pastSessions(user.id)) as unknown as PastSessionsData;
  return <PastSessionsBoard data={data} />;
}
