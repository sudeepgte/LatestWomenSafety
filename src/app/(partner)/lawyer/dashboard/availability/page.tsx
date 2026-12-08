import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { DoctorScheduleForm } from "@/components/doctors/schedule-form";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Practice Availability | Lawyer Portal | Fight D Fear",
};

export default async function LawyerAvailabilityPage() {
  const user = await requireCompletedLawyerProfile();
  const profile = await prisma.lawyerProfile.findUnique({ where: { userId: user.id } });

  const [rules, activeBookings] = profile
    ? await Promise.all([
        prisma.availabilityRule.findMany({
          where: { ownerId: user.id, resourceId: profile.id },
          orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
        }),
        prisma.booking.findMany({
          where: {
            providerId: user.id,
            module: "LAWYERS",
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

  const pd = (profile?.professionalData as Record<string, Record<string, unknown>> | null) || null;
  const consultation = pd?.consultation || {};

  return (
    <LawyerServerShell user={user} headerTitle="Availability">
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Calendar Rules</p>
          <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Consultation Availability</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Configure your weekly schedule (Monday through Sunday), time slots, and consultation intervals.
          </p>
        </div>

        <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/60 px-4 py-3 text-xs text-[#334155]">
          Weekly working days, time slots, and slot duration save directly below. Break times, buffer intervals, and blocked dates are managed in{" "}
          <Link href="/lawyer/profile-completion" className="font-bold text-[#E11D48] hover:underline">
            My Profile → Availability &amp; Timings
          </Link>
          .
        </div>

        <DoctorScheduleForm
          endpoint="/api/lawyer/provider/availability"
          initialRules={rules.map((rule) => ({
            dayOfWeek: rule.dayOfWeek,
            startMinute: rule.startMinute,
            endMinute: rule.endMinute,
            slotMinutes: rule.slotMinutes,
          }))}
          initialDuration={typeof consultation.durationMinutes === "number" ? consultation.durationMinutes : undefined}
          initialBuffer={typeof consultation.bufferMinutes === "number" ? consultation.bufferMinutes : 0}
          initialBreakStart={typeof consultation.breakStart === "string" ? consultation.breakStart : ""}
          initialBreakEnd={typeof consultation.breakEnd === "string" ? consultation.breakEnd : ""}
          initialBlockedDates={Array.isArray(consultation.blockedDates) ? (consultation.blockedDates as string[]) : []}
          bookedDates={bookedDates}
        />
      </div>
    </LawyerServerShell>
  );
}
