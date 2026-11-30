import { requirePageUser } from "@/server/auth/page-guard";
import { trainerReviewInbox } from "@/server/services/fitness-ops-service";
import { lockedStudio } from "@/components/fitness/locked-studio";
import { ReviewsView } from "@/components/fitness/reviews-view";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const locked = await lockedStudio();
  if (locked) return locked;

  const inbox = await trainerReviewInbox(user.id);

  const reviews = inbox.reviews.map((r) => ({
    id: r.id,
    author: {
      name: r.author.name,
    },
    rating: r.rating,
    comment: r.comment,
    doctorReply: r.doctorReply,
    createdAt: r.createdAt.toISOString(),
    booking: r.booking
      ? {
          resourceType: r.booking.resourceType,
        }
      : null,
  }));

  return (
    <ReviewsView
      initialReviews={reviews}
      average={inbox.average}
      count={inbox.count}
    />
  );
}
