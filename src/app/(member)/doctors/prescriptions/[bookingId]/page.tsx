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
    const pd = dp?.professionalData as { clinic?: { phone?: string; email?: string } } | null | undefined;
    const dob = booking.member.memberProfile?.dateOfBirth;
    const ageYears = dob ? Math.max(0, Math.floor((Date.now() - dob.getTime()) / (365.25 * 86_400_000))) : null;

    return (
      <PrescriptionDetailView
        bookingId={booking.id}
        prescriptionRef={
          booking.prescription ? `RX-${booking.prescription.id.slice(-8).toUpperCase()}` : null
        }
        isDoctor={isDoctor}
        patientName={booking.member.name}
        patientRef={booking.member.id.slice(0, 10).toUpperCase()}
        patientAge={ageYears !== null ? `${ageYears} yrs` : null}
        patientGender={booking.member.memberProfile?.gender || null}
        doctorName={booking.provider.name}
        specialization={dp?.specialization}
        qualifications={dp?.qualifications}
        registrationNumber={dp?.registrationNumber}
        clinicName={dp?.clinicName}
        clinicAddress={dp ? `${dp.clinicAddress}, ${dp.city}` : null}
        clinicPhone={pd?.clinic?.phone || null}
        clinicEmail={pd?.clinic?.email || null}
        appointmentDate={formatWhen(booking.startsAt)}
        mode={booking.mode}
        existingContent={booking.prescription?.content ?? null}
        issuedAt={booking.prescription ? formatWhen(booking.prescription.createdAt) : null}
      />
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
