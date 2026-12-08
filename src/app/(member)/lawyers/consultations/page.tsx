import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { myConsultations } from "@/server/services/lawyer-service";
import {
  MemberLegalAppointmentsView,
  type LegalConsultationItem,
} from "@/components/lawyers/member-legal-appointments-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Legal Appointments | Fight D Fear",
};

export default async function MemberLegalConsultationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const resolved = await searchParams;

  const [items, cancelWindowSetting] = await Promise.all([
    myConsultations(user.id),
    prisma.platformSetting.findUnique({ where: { key: "cancel_window_hours" } }),
  ]);

  const cancelWindowHours = Number(cancelWindowSetting?.value ?? 24);
  const serialized: LegalConsultationItem[] = items.map((item) => ({
    id: item.id,
    startsAt: item.startsAt.toISOString(),
    endsAt: item.endsAt.toISOString(),
    status: item.status,
    amountMinor: item.amountMinor,
    mode: item.mode,
    cancelReason: item.cancelReason,
    meetingLink: item.meetingLink,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    provider: item.provider,
    legalMatter: item.legalMatter
      ? {
          id: item.legalMatter.id,
          matterNumber: item.legalMatter.matterNumber,
          title: item.legalMatter.title,
          category: item.legalMatter.category,
          description: item.legalMatter.description,
          status: item.legalMatter.status,
          conflictStatus: item.legalMatter.conflictStatus,
          documents: item.legalMatter.documents.map((doc) => ({
            id: doc.id,
            fileId: doc.fileId,
            file: doc.file
              ? {
                  id: doc.file.id,
                  fileName: doc.file.fileName,
                  mimeType: doc.file.mimeType,
                }
              : null,
          })),
        }
      : null,
    paymentOrder: item.paymentOrder
      ? {
          id: item.paymentOrder.id,
          status: item.paymentOrder.status,
          amountMinor: item.paymentOrder.amountMinor,
          provider: item.paymentOrder.provider,
          providerPaymentId: item.paymentOrder.providerPaymentId,
          paidAt: item.paymentOrder.paidAt ? item.paymentOrder.paidAt.toISOString() : null,
          createdAt: item.paymentOrder.createdAt.toISOString(),
          refunds: item.paymentOrder.refunds.map((rf) => ({
            id: rf.id,
            status: rf.status,
            amountMinor: rf.amountMinor,
            reason: rf.reason,
            createdAt: rf.createdAt.toISOString(),
          })),
        }
      : null,
    review: item.review
      ? {
          id: item.review.id,
          rating: item.review.rating,
          title: item.review.title,
          comment: item.review.comment,
          doctorReply: item.review.doctorReply,
          doctorRepliedAt: item.review.doctorRepliedAt ? item.review.doctorRepliedAt.toISOString() : null,
          createdAt: item.review.createdAt.toISOString(),
        }
      : null,
  }));

  return (
    <MemberLegalAppointmentsView
      initialItems={serialized}
      initialTab={resolved.tab || "all"}
      cancelWindowHours={Number.isInteger(cancelWindowHours) && cancelWindowHours >= 0 ? cancelWindowHours : 24}
    />
  );
}
