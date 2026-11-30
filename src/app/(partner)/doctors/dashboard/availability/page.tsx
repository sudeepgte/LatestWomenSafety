import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorVerification } from "@/server/services/doctor-service";
import { prisma } from "@/server/database/prisma";
import { DoctorScheduleForm } from "@/components/doctors/schedule-form";
import { VerificationBanner } from "@/components/common/status-badge";
import { PageHeader } from "@/components/doctors/ui";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function AvailabilityPage() {
  const user = await requireCompletedDoctorProfile();
  const [verification, profile] = await Promise.all([
    doctorVerification(user.id),
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
  ]);
  const [rules, activeBookings] = profile
    ? await Promise.all([
        prisma.availabilityRule.findMany({
          where: { ownerId: user.id, resourceId: profile.id },
          orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
        }),
        prisma.booking.findMany({
          where: {
            providerId: user.id,
            module: "DOCTORS",
            status: { in: ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"] },
            startsAt: { gt: new Date() },
          },
          select: { startsAt: true },
        }),
      ])
    : [[], []];

  const bookedDates = Array.from(
    new Set(
      activeBookings.map((b) =>
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(b.startsAt),
      ),
    ),
  );

  const pData = profile?.professionalData as DoctorProfessionalData | null;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Practice"
        title="Availability"
        description="Configure working hours for Monday through Sunday, appointment duration, buffer time, breaks, and blocked dates."
      />
      {verification?.status === "APPROVED" ? (
        <DoctorScheduleForm
          endpoint="/api/doctors/provider/availability"
          initialRules={rules.map((rule) => ({
            dayOfWeek: rule.dayOfWeek,
            startMinute: rule.startMinute,
            endMinute: rule.endMinute,
            slotMinutes: rule.slotMinutes,
          }))}
          initialDuration={pData?.consultation?.durationMinutes || rules[0]?.slotMinutes || 30}
          initialBuffer={pData?.consultation?.bufferMinutes || 0}
          initialBreakStart={pData?.consultation?.breakStart || ""}
          initialBreakEnd={pData?.consultation?.breakEnd || ""}
          initialBlockedDates={pData?.consultation?.blockedDates || []}
          bookedDates={bookedDates}
        />
      ) : (
        <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
      )}
    </section>
  );
}
