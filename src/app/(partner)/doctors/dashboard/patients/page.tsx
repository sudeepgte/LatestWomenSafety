import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPatientsQuery } from "@/server/services/doctor-service";
import { DoctorPatientsView } from "@/components/doctors/doctor-patients-view";

export const dynamic = "force-dynamic";

export default async function PatientsPage() {
  const user = await requireCompletedDoctorProfile();
  const initialData = await doctorPatientsQuery(user.id, {
    page: 1,
    pageSize: 10,
    sort: "recently_booked",
  });
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return <DoctorPatientsView initialData={initialData} todayLabel={todayLabel} />;
}
