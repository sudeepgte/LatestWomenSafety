import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { getPrescriptionWorkspace } from "@/server/services/doctor-service";
import { AppError } from "@/lib/errors";
import { formatWhen } from "@/lib/time";
import { PrescriptionDetailView } from "@/components/doctors/prescription-detail-view";

export const dynamic = "force-dynamic";

export default async function MemberPrescriptionPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const user = await requirePageUser();
  try {
    const booking = await getPrescriptionWorkspace(user.id, (await params).bookingId);
    const isDoctor = user.role === "DOCTOR" && booking.providerId === user.id;
    const dp = booking.provider.doctorProfile;

    return (
      <PrescriptionDetailView
        bookingId={booking.id}
        isDoctor={isDoctor}
        patientName={booking.member.name}
        patientPhone={booking.member.phone}
        doctorName={booking.provider.name}
        specialization={dp?.specialization}
        qualifications={dp?.qualifications}
        registrationNumber={dp?.registrationNumber}
        clinicName={dp?.clinicName}
        clinicAddress={dp ? `${dp.clinicAddress}, ${dp.city}` : null}
        appointmentDate={formatWhen(booking.startsAt)}
        mode={booking.mode}
        existingContent={booking.prescription?.content ?? null}
        issuedAt={
          booking.prescription ? booking.prescription.createdAt.toLocaleString("en-IN") : null
        }
      />
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
