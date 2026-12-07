import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorReviewsDashboardQuery } from "@/server/services/review-service";
import { DoctorReviewsView } from "@/components/doctors/doctor-reviews-view";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const user = await requireCompletedDoctorProfile();
  const initialData = await doctorReviewsDashboardQuery(user.id, {
    page: 1,
    pageSize: 10,
    sort: "recent",
    mode: "ALL",
  });

  return <DoctorReviewsView initialData={initialData} />;
}
