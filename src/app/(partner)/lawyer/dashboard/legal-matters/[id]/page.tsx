import { notFound } from "next/navigation";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { getLegalMatterDetails } from "@/server/services/lawyer-service";
import {
  LawyerMatterDetailWorkspace,
  type LawyerMatterWorkspaceData,
} from "@/components/lawyers/lawyer-matter-detail-workspace";

export const dynamic = "force-dynamic";

export default async function LegalMatterDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCompletedLawyerProfile();
  const { id } = await params;

  let matter: Awaited<ReturnType<typeof getLegalMatterDetails>>;
  try {
    matter = await getLegalMatterDetails(id, user.id);
  } catch {
    notFound();
  }

  const lp = matter.lawyerUser.lawyerProfile as
    | { practiceAreas?: string; professionalData?: { personal?: { avatarFileId?: string } } | null }
    | null
    | undefined;
  const avatarFileId = lp?.professionalData?.personal?.avatarFileId || null;

  const serialized: LawyerMatterWorkspaceData = {
    id: matter.id,
    matterNumber: matter.matterNumber,
    title: matter.title,
    category: matter.category,
    description: matter.description,
    status: matter.status,
    urgency: matter.urgency,
    jurisdiction: matter.jurisdiction,
    conflictStatus: matter.conflictStatus,
    conflictNotes: matter.conflictNotes,
    opposingParty: matter.opposingParty,
    notes: matter.notes,
    sharedUpdates: matter.sharedUpdates,
    createdAtIso: matter.createdAt.toISOString(),
    updatedAtIso: matter.updatedAt.toISOString(),
    clientUser: matter.clientUser,
    lawyerUser: {
      id: matter.lawyerUser.id,
      name: matter.lawyerUser.name,
      avatarFileId,
      practiceAreas: lp?.practiceAreas || matter.category,
    },
    booking: matter.booking
      ? {
          id: matter.booking.id,
          startsAtIso: matter.booking.startsAt.toISOString(),
          endsAtIso: matter.booking.endsAt.toISOString(),
          status: matter.booking.status,
          mode: matter.booking.mode,
        }
      : null,
    documents: matter.documents.map((doc) => ({
      id: doc.id,
      fileId: doc.fileId,
      category: doc.category,
      description: doc.description,
      uploadedBy: doc.uploadedBy,
      createdAtIso: doc.createdAt.toISOString(),
      file: {
        id: doc.file.id,
        fileName: doc.file.fileName,
        mimeType: doc.file.mimeType,
        sizeBytes: doc.file.sizeBytes,
      },
    })),
  };

  return (
    <LawyerServerShell
      user={user}
      breadcrumbs={[
        { label: "Lawyer Portal", href: "/lawyer/dashboard" },
        { label: "Legal Matters", href: "/lawyer/dashboard/legal-matters" },
        { label: matter.matterNumber },
      ]}
      headerTitle={matter.title}
    >
      <LawyerMatterDetailWorkspace matter={serialized} />
    </LawyerServerShell>
  );
}
