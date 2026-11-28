import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { EmptyState, PageHeader } from "@/components/doctors/ui";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const user = await requireCompletedDoctorProfile();
  const summary = await doctorPracticeSummary(user.id);
  const buckets = [5, 4, 3, 2, 1].map((rating) => ({ rating, count: summary.reviews.filter((row) => row.rating === rating).length }));
  return (
    <section>
      <PageHeader eyebrow="Account" title="Reviews" description={summary.reviews.length ? `${summary.averageRating.toFixed(1)} average from ${summary.reviews.length} reviews. Ratings cannot be edited here.` : "No reviews yet. Only a member who completed a consultation can leave one."} />
      <div className="mt-6 grid gap-3 sm:grid-cols-5">
        {buckets.map((row) => (
          <article key={row.rating} className="surface p-4">
            <p className="text-sm text-muted">{row.rating} star</p>
            <p className="mt-1 text-2xl font-bold">{row.count}</p>
          </article>
        ))}
      </div>
      {summary.reviews.length === 0 ? <EmptyState title="No reviews yet" body="Completed consultations are the only source of ratings on this page." /> : (
        <div className="mt-4 grid gap-3">
          {summary.reviews.map((review) => (
            <article key={review.id} className="surface p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{review.rating}/5 · {review.author.name}</p>
                <p className="text-xs text-muted">
                  {review.createdAt.toLocaleDateString("en-IN")} · Appt <span className="font-mono">{review.bookingId?.slice(0, 10) || "—"}</span>
                </p>
              </div>
              <p className="mt-2 leading-6">{review.comment}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
