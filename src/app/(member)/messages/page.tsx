import { requirePageUser } from "@/server/auth/page-guard";
import { listConversations, openOrCreateDoctorConversation } from "@/server/services/chat-service";
import { ClinicalConnect } from "@/components/chat/clinical-connect";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Clinical Connect | Fight D Fear",
};

export default async function MemberMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string; conversationId?: string }>;
}) {
  const user = await requirePageUser();
  const resolved = await searchParams;
  let initialActiveId: string | null = resolved.conversationId || null;

  if (resolved.with) {
    try {
      const conv = await openOrCreateDoctorConversation(user.id, resolved.with);
      initialActiveId = conv.id;
    } catch {
      // Fall back to existing list if peer is not eligible
    }
  }

  const [items, mp] = await Promise.all([
    listConversations(user.id),
    prisma.memberProfile.findUnique({ where: { userId: user.id }, select: { avatarKey: true } }),
  ]);

  return (
    <ClinicalConnect
      currentUser={{
        id: user.id,
        name: user.name,
        role: user.role,
        avatarFileId: mp?.avatarKey || null,
      }}
      initialConversations={items}
      initialActiveId={initialActiveId}
    />
  );
}
