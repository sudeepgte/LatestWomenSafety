import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { prisma } from "@/server/database/prisma";
import { LawyerDocumentsView } from "@/components/lawyers/lawyer-documents-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Case Documents | Lawyer Portal | Fight D Fear",
};

export default async function LawyerDocumentsPage() {
  const user = await requireCompletedLawyerProfile();
  const docs = await prisma.legalMatterDocument.findMany({
    where: { matter: { lawyerUserId: user.id } },
    include: {
      file: true,
      matter: { select: { id: true, matterNumber: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <LawyerServerShell user={user} headerTitle="Documents">
      <LawyerDocumentsView
        docs={docs.map((d) => ({
          id: d.id,
          fileId: d.fileId,
          fileName: d.file.fileName,
          mimeType: d.file.mimeType,
          sizeBytes: d.file.sizeBytes,
          category: d.category,
          matterId: d.matter.id,
          matterNumber: d.matter.matterNumber,
          matterTitle: d.matter.title,
          createdAtIso: d.createdAt.toISOString(),
        }))}
      />
    </LawyerServerShell>
  );
}
