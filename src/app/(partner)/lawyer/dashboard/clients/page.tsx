import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { LawyerClientsView } from "@/components/lawyers/lawyer-clients-view";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Clients | Lawyer Portal | Fight D Fear",
};

export default async function LawyerClientsPage() {
  const user = await requireCompletedLawyerProfile();
  const summary = await lawyerPracticeSummary(user.id);

  const nowMs = Date.now();
  const directory = summary.clients.map((c) => {
    const clientBookings = summary.consultations.filter((b) => b.memberId === c.id);
    const past = clientBookings
      .filter((b) => b.startsAt.getTime() <= nowMs)
      .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
    const future = clientBookings
      .filter((b) => b.startsAt.getTime() > nowMs && ["CONFIRMED", "PENDING", "PENDING_PAYMENT"].includes(b.status))
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const activeMattersCount = summary.matters.filter((m) => m.clientUserId === c.id && m.status === "ACTIVE").length;

    return {
      id: c.id,
      name: c.name,
      email: c.email,
      totalConsultations: c.totalConsultations,
      lastConsultationIso: past[0]?.startsAt.toISOString() || c.latestRequestDate.toISOString(),
      nextConsultationIso: future[0]?.startsAt.toISOString() || null,
      activeMattersCount,
      latestCaseType: c.latestCaseType,
      latestStatus: c.latestStatus,
      latestBookingId: c.latestBookingId,
    };
  });

  return (
    <LawyerServerShell user={user} headerTitle="My Clients">
      <LawyerClientsView clients={directory} />
    </LawyerServerShell>
  );
}
