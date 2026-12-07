import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { listConversations, openOrCreateDoctorConversation } from "@/server/services/chat-service";
import { ClinicalConnect } from "@/components/chat/clinical-connect";
import { prisma } from "@/server/database/prisma";
import type { DoctorProfessionalData } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function DoctorMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string; conversationId?: string }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const resolved = await searchParams;
  let initialActiveId: string | null = resolved.conversationId || null;

  if (resolved.with) {
    try {
      const conv = await openOrCreateDoctorConversation(user.id, resolved.with);
      initialActiveId = conv.id;
    } catch {
      // Fall back to list
    }
  }

  const [items, docProfile] = await Promise.all([
    listConversations(user.id),
    prisma.doctorProfile.findUnique({ where: { userId: user.id }, select: { professionalData: true } }),
  ]);
  const pd = docProfile?.professionalData as DoctorProfessionalData | null;

  return (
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
  );
}
