import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { getLawyerLegalMatters } from "@/server/services/lawyer-service";
import { LawyerMattersView } from "@/components/lawyers/lawyer-matters-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal Matters | Lawyer Portal | Fight D Fear",
};

export default async function LawyerLegalMattersPage() {
  const user = await requireCompletedLawyerProfile();
  const matters = await getLawyerLegalMatters(user.id).catch(() => []);

  return (
    <LawyerServerShell user={user} headerTitle="Legal Matters">
      <LawyerMattersView
        matters={matters.map((m) => ({
          id: m.id,
          matterNumber: m.matterNumber,
          title: m.title,
          category: m.category,
          status: m.status,
          conflictStatus: m.conflictStatus,
          jurisdiction: m.jurisdiction,
          description: m.description,
          clientName: m.clientUser.name,
          documentsCount: m.documents.length,
          createdAtIso: m.createdAt.toISOString(),
          updatedAtIso: m.updatedAt.toISOString(),
        }))}
      />
    </LawyerServerShell>
  );
}
