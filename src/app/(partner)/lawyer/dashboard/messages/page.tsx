import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { listConversations, openOrCreateDoctorConversation } from "@/server/services/chat-service";
import { ClinicalConnect } from "@/components/chat/clinical-connect";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Messages | Lawyer Portal | Fight D Fear",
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
      const conv = await openOrCreateDoctorConversation(user.id, resolved.with);
      initialActiveId = conv.id;
    } catch {
      // Fall back to existing list
    }
  }

  const items = await listConversations(user.id);
  const avatarFileId = null;

  return (
    <LawyerServerShell user={user} headerTitle="Messages">
      <ClinicalConnect
        currentUser={{
          id: user.id,
          name: user.name,
          role: user.role,
          avatarFileId,
        }}
        initialConversations={items}
        initialActiveId={initialActiveId}
      />
    </LawyerServerShell>
  );
}
