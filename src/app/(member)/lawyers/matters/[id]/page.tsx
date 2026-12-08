import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { getLegalMatterDetails } from "@/server/services/lawyer-service";
import {
  MemberMatterDetailView,
  type MemberMatterDetailData,
} from "@/components/lawyers/member-matter-detail-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal Case Details | Fight D Fear",
};

export default async function MemberMatterDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser(["MEMBER"]);
  const { id } = await params;

  let matter: Awaited<ReturnType<typeof getLegalMatterDetails>>;
  try {
    matter = await getLegalMatterDetails(id, user.id);
  } catch {
    notFound();
  }

  if (matter.clientUserId !== user.id) {
    notFound();
  }

  const lp = matter.lawyerUser.lawyerProfile as
    | {
        practiceAreas?: string;
        city?: string | null;
        officeAddress?: string | null;
        professionalData?: { personal?: { avatarFileId?: string } } | null;
      }
    | null
    | undefined;

  const serialized: MemberMatterDetailData = {
    id: matter.id,
    matterNumber: matter.matterNumber,
    title: matter.title,
    category: matter.category,
    description: matter.description,
    status: matter.status,
    jurisdiction: matter.jurisdiction,
    sharedUpdates: matter.sharedUpdates,
    createdAtIso: matter.createdAt.toISOString(),
    updatedAtIso: matter.updatedAt.toISOString(),
    lawyerUser: {
      id: matter.lawyerUser.id,
      name: matter.lawyerUser.name,
      avatarFileId: lp?.professionalData?.personal?.avatarFileId || null,
      practiceAreas: lp?.practiceAreas || matter.category,
      city: lp?.city || null,
      officeAddress: lp?.officeAddress || null,
    },
    booking: matter.booking
      ? {
          id: matter.booking.id,
          startsAtIso: matter.booking.startsAt.toISOString(),
          mode: matter.booking.mode,
          status: matter.booking.status,
        }
      : null,
    documents: matter.documents.map((doc) => ({
      id: doc.id,
      fileId: doc.fileId,
      category: doc.category,
      createdAtIso: doc.createdAt.toISOString(),
      file: {
        id: doc.file.id,
        fileName: doc.file.fileName,
        mimeType: doc.file.mimeType,
      },
    })),
  };

  return <MemberMatterDetailView matter={serialized} />;
}
