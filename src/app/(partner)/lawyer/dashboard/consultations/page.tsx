import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { providerConsultations } from "@/server/services/lawyer-service";
import { LawyerConsultationsView } from "@/components/lawyers/lawyer-consultations-view";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Consultations | Lawyer Portal | Fight D Fear",
};

export default async function LawyerConsultationsPage() {
  const user = await requireCompletedLawyerProfile();
  const consultations = await providerConsultations(user.id);

  return (
    <LawyerServerShell user={user} headerTitle="Consultations">
      <LawyerConsultationsView
        rows={consultations.map((c) => ({
          id: c.id,
          startsAtIso: c.startsAt.toISOString(),
          endsAtIso: c.endsAt.toISOString(),
          status: c.status,
          mode: c.mode,
          amountMinor: c.amountMinor,
          memberName: c.member.name,
          typeLabel: c.legalMatter?.category || "Legal Consultation",
          notesText: c.notes || c.legalMatter?.description || "No additional notes",
          matterId: c.legalMatter?.id || null,
        }))}
      />
    </LawyerServerShell>
  );
}
