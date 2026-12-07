import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-guard";
import { getConversation, listConversations } from "@/server/services/chat-service";
import { ClinicalConnect } from "@/components/chat/clinical-connect";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  try {
    const id = (await params).id;
    await getConversation(user.id, id, { limit: 1 });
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
        initialActiveId={id}
      />
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}
