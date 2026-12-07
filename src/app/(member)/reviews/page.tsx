import { requirePageUser } from "@/server/auth/page-guard";
import { myReviewsDashboard } from "@/server/services/review-service";
import { MemberReviewsView } from "@/components/reviews/member-reviews-view";

export const dynamic = "force-dynamic";

export default async function MemberReviewsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const { submittedReviews, pendingReviews } = await myReviewsDashboard(user.id);

  return (
    <MemberReviewsView
      initialSubmitted={submittedReviews}
      initialPending={pendingReviews}
      memberName={user.name}
    />
  );
}
