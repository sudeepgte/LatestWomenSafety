import { requirePageUser } from "@/server/auth/page-guard";
import { myReviews } from "@/server/services/review-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const reviews = await myReviews(user.id);
  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Reviews</h1>
      <p className="mt-2 text-sm text-muted">You can review a booking after it is marked completed.</p>
      {reviews.length === 0 ? <p className="mt-4 text-sm text-muted">No reviews yet.</p> : reviews.map((review) => (
        <p key={review.id} className="mt-3 text-sm">{review.subject.name} · {review.rating}/5 · {review.comment}</p>
      ))}
    </section>
  );
}
