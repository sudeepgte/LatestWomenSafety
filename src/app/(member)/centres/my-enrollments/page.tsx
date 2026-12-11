import { requirePageUser } from "@/server/auth/page-guard";
import {
  listMemberAvailableMartialCentres,
  myMartialEnrollments,
  myMartialMemberReviewsData,
} from "@/server/services/martial-ops-service";
import { listMyMartialComplaints } from "@/server/services/martial-admin-service";
import { MartialMemberEnrollmentsHub } from "@/components/martial/member-enrollments-hub";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Martial Arts | Fight D Fear" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, resolvedSearchParams] = await Promise.all([
    requirePageUser(["MEMBER"]),
    searchParams,
  ]);
  const [items, available, complaints, reviewsData] = await Promise.all([
    myMartialEnrollments(user.id),
    listMemberAvailableMartialCentres(),
    listMyMartialComplaints(user.id),
    myMartialMemberReviewsData(user.id),
  ]);

  const firstName = (user.name || "Member").split(" ")[0] || "Member";

  return (
    <MartialMemberEnrollmentsHub
      initialEnrollments={items.map((item) => ({
        ...item,
        paidAt: item.paidAt ? item.paidAt.toISOString() : null,
        proposedStart: item.proposedStart ? item.proposedStart.toISOString().slice(0, 10) : null,
        exams: item.exams.map((exam) => ({
          ...exam,
          examDate: exam.examDate ? exam.examDate.toISOString() : null,
        })),
        certificates: item.certificates.map((cert) => ({
          ...cert,
          issuedAt: cert.issuedAt ? cert.issuedAt.toISOString() : null,
        })),
        beltProgress: item.beltProgress.map((bp) => ({
          ...bp,
          awardedAt: bp.awardedAt ? bp.awardedAt.toISOString() : null,
        })),
      }))}
      initialBatches={available.batches}
      initialComplaints={complaints.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
      }))}
      initialReviewsData={reviewsData}
      initialTab={resolvedSearchParams.tab}
      memberFirstName={firstName}
    />
  );
}
