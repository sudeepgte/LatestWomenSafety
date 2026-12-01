import { requirePageUser } from "@/server/auth/page-guard";
import { getTrainerStudioDashboard } from "@/server/services/fitness-trainer-dashboard-service";
import { TrainerStudioDashboardView } from "@/components/fitness/trainer-studio-dashboard-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coach Studio Dashboard | Fight D Fear" };

export default async function TrainerDashboardPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const dashboardData = await getTrainerStudioDashboard(user.id);

  return <TrainerStudioDashboardView initialData={dashboardData} />;
}
