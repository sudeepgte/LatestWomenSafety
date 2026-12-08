import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { prisma } from "@/server/database/prisma";
import { localDateParts } from "@/lib/time";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { LawyerCalendarView } from "@/components/lawyers/lawyer-calendar-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Practice Calendar | Lawyer Portal | Fight D Fear",
};

export default async function LawyerCalendarPage() {
  const user = await requireCompletedLawyerProfile();
  const [summary, profile] = await Promise.all([
    lawyerPracticeSummary(user.id),
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const rules = profile
    ? await prisma.availabilityRule.findMany({ where: { ownerId: user.id, resourceId: profile.id } })
    : [];
  const workingDays = Array.from(new Set(rules.map((rule) => rule.dayOfWeek)));

  const today = localDateParts(new Date());
  const todayKey = `${today.year}-${String(today.month).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`;

  const events = summary.consultations.map((c) => {
    const parts = localDateParts(c.startsAt);
    const dateKey = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
    const timeLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(c.startsAt);
    return {
      id: c.id,
      dateKey,
      timeLabel,
      startsAtIso: c.startsAt.toISOString(),
      status: c.status,
      mode: c.mode,
      amountMinor: c.amountMinor,
      memberName: c.member.name,
      caseType: c.legalMatter?.category || c.legalMatter?.title || "Legal Consultation",
      matterId: c.legalMatter?.id || null,
    };
  });

  return (
    <LawyerServerShell user={user} headerTitle="Calendar">
      <LawyerCalendarView
        events={events}
        workingDays={workingDays}
        todayKey={todayKey}
        initialYear={today.year}
        initialMonth={today.month}
      />
    </LawyerServerShell>
  );
}
