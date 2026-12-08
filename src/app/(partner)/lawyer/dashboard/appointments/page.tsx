import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { LawyerAppointmentsView } from "@/components/lawyers/lawyer-appointments-view";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Appointments | Lawyer Portal | Fight D Fear",
};

export default async function LawyerAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const summary = await lawyerPracticeSummary(user.id);

  const rows = summary.consultations.map((item) => ({
    id: item.id,
    startsAtIso: item.startsAt.toISOString(),
    status: item.status,
    mode: item.mode,
    amountMinor: item.amountMinor,
    paymentStatus: item.amountMinor === 0 ? "Free (₹0)" : item.paymentOrder?.status || "UNPAID",
    caseType: item.legalMatter?.category || item.legalMatter?.title || "Legal Consultation",
    notes: item.notes || item.legalMatter?.description || "No client notes provided",
    cancelReason: item.cancelReason,
    matterId: item.legalMatter?.id || null,
    memberName: item.member.name,
    memberEmail: item.member.email,
    memberPhone: item.member.phone,
  }));

  return (
    <LawyerServerShell user={user} headerTitle="Appointments">
      <LawyerAppointmentsView
        rows={rows}
        initialTab={params.status || "ALL"}
        initialQuery={params.q || ""}
        counts={{
          total: summary.consultations.length,
          pending: summary.pending.length,
          confirmed: summary.confirmed.length,
          completed: summary.completed.length,
          cancelled: summary.cancelled.length,
        }}
      />
    </LawyerServerShell>
  );
}
