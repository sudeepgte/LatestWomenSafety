import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorEarningsQuery } from "@/server/services/doctor-service";
import { DoctorEarningsView } from "@/components/doctors/doctor-earnings-view";

export const dynamic = "force-dynamic";

export default async function EarningsPage() {
  const user = await requireCompletedDoctorProfile();
  const initialData = await doctorEarningsQuery(user.id, {
    period: "all_time",
    page: 1,
    pageSize: 10,
    sort: "newest",
  });

  return <DoctorEarningsView initialData={initialData} />;
}
