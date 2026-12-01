import { requirePageUser } from "@/server/auth/page-guard";
import { centreSummary } from "@/server/services/martial-ops-service";
import { CentreDashboardView, type CentreSummaryData } from "@/components/martial/centre-dashboard-view";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const data = (await centreSummary(user.id)) as CentreSummaryData;
  return <CentreDashboardView data={data} ownerFallbackName={user.name} />;
}
