import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { listConversations, openOrCreateLawyerConversation } from "@/server/services/chat-service";
import { ClinicalConnect } from "@/components/chat/clinical-connect";
import { LawyerDashboardShell } from "@/components/lawyers/lawyer-dashboard-shell";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Client Messages | Fight D Fear",
};

export default async function LawyerMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string; conversationId?: string }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const resolved = await searchParams;
  let initialActiveId: string | null = resolved.conversationId || null;

  if (resolved.with) {
    try {
      const conv = await openOrCreateLawyerConversation(user.id, resolved.with);
      initialActiveId = conv.id;
    } catch {
      // Fall back to conversation list
    }
  }

  const [items, lawyerProfile] = await Promise.all([
    listConversations(user.id),
    prisma.lawyerProfile.findUnique({ where: { userId: user.id }, select: { professionalData: true } }),
  ]);
  const pd = (lawyerProfile?.professionalData as { personal?: { avatarFileId?: string } } | null) || null;

  return (
    <LawyerDashboardShell
      user={user}
      headerTitle="Client Messages"
      breadcrumbs={[{ label: "Lawyer Portal", href: "/lawyer/dashboard" }, { label: "Messages" }]}
    >
      <ClinicalConnect
        currentUser={{
          id: user.id,
          name: user.name,
          role: user.role,
          avatarFileId: pd?.personal?.avatarFileId || null,
        }}
        initialConversations={items}
        initialActiveId={initialActiveId}
      />
    </LawyerDashboardShell>
  );
}
