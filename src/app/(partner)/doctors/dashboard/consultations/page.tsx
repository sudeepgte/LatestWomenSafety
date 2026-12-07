import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorConsultationsQuery } from "@/server/services/doctor-service";
import { DoctorConsultationsView } from "@/components/doctors/doctor-consultations-view";

export const dynamic = "force-dynamic";

export default async function ConsultationsPage() {
  const user = await requireCompletedDoctorProfile();
  const initialData = await doctorConsultationsQuery(user.id, { page: 1, pageSize: 10, sort: "newest" });
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return <DoctorConsultationsView initialData={initialData} todayLabel={todayLabel} />;
}
