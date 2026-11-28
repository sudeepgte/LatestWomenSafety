import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorVerification } from "@/server/services/doctor-service";
import { prisma } from "@/server/database/prisma";
import { DoctorScheduleForm } from "@/components/doctors/schedule-form";
import { VerificationBanner } from "@/components/common/status-badge";
import { PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function AvailabilityPage() {
  const user = await requireCompletedDoctorProfile();
  const verification = await doctorVerification(user.id);
  const profile = await prisma.doctorProfile.findUnique({ where: { userId: user.id } });
  const rules = profile
    ? await prisma.availabilityRule.findMany({ where: { ownerId: user.id, resourceId: profile.id }, orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }] })
    : [];
  return (
    <section>
      <PageHeader eyebrow="Practice" title="Availability" description="Weekly working intervals are what members see when they book. A gap between two intervals on the same day is a break." />
      {verification?.status === "APPROVED" ? (
        <div className="mt-6">
          <DoctorScheduleForm endpoint="/api/doctors/provider/availability" initialRules={rules.map((rule) => ({ dayOfWeek: rule.dayOfWeek, startMinute: rule.startMinute, endMinute: rule.endMinute, slotMinutes: rule.slotMinutes }))} />
        </div>
      ) : <div className="mt-4"><VerificationBanner status={verification?.status} note={verification?.reviewNote} /></div>}
    </section>
  );
}
