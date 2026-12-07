import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import {
  doctorPrescriptionsQuery,
  doctorVerification,
  providerAppointments,
} from "@/server/services/doctor-service";
import { DoctorPrescriptionsView } from "@/components/doctors/doctor-prescriptions-view";

export const dynamic = "force-dynamic";

export default async function PrescriptionsPage() {
  const user = await requireCompletedDoctorProfile();
  const [verification, profile, appointments, initialSaved, existingNotes] = await Promise.all([
    doctorVerification(user.id),
    prisma.doctorProfile.findUnique({
      where: { userId: user.id },
      select: { specialization: true, registrationNumber: true },
    }),
    providerAppointments(user.id),
    doctorPrescriptionsQuery(user.id, { page: 1, pageSize: 10, sort: "newest" }),
    prisma.prescription.findMany({ where: { doctorId: user.id }, select: { bookingId: true } }),
  ]);

  const prescribedBookingIds = new Set(existingNotes.map((n) => n.bookingId));
  const eligibleAppointments = appointments
    .filter((item) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status) && !prescribedBookingIds.has(item.id))
    .map((item) => ({
      id: item.id,
      startsAt: item.startsAt.toISOString(),
      endsAt: item.endsAt.toISOString(),
      mode: item.mode,
      status: item.status,
      memberName: item.member.name,
    }));

  return (
    <DoctorPrescriptionsView
      doctorInfo={{
        name: user.name,
        specialization: profile?.specialization || "Women's Health",
        registrationNumber: profile?.registrationNumber || "",
      }}
      approved={verification?.status === "APPROVED"}
      initialAppointments={eligibleAppointments}
      initialSaved={initialSaved}
    />
  );
}
