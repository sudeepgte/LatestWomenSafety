import { requirePageUser } from "@/server/auth/page-guard";
import { listCentreReviewsAndRequests } from "@/server/services/martial-ops-service";
import { ReviewsRequestsBoard } from "@/components/martial/reviews-requests-board";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const data = await listCentreReviewsAndRequests(user.id);
  return <ReviewsRequestsBoard initialData={data} />;
}
