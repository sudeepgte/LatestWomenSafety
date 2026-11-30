import Link from "next/link";
import { Star, ThumbsDown, ThumbsUp } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requireCompletedDoctorProfile } from "@/server/auth/page-guard";
import { doctorPracticeSummary } from "@/server/services/doctor-service";
import { doctorReviewsQuery } from "@/server/services/review-service";
import { EmptyState, PageHeader, modeLabel } from "@/components/doctors/ui";
import { ReviewReplyBox } from "@/components/doctors/review-reply-box";

export const dynamic = "force-dynamic";

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{
    rating?: string;
    mode?: string;
    from?: string;
    to?: string;
    sort?: string;
  }>;
}) {
  const user = await requireCompletedDoctorProfile();
  const params = await searchParams;
  const ratingFilter = params.rating ? Number(params.rating) : undefined;
  const modeFilter = params.mode || "ALL";
  const sort = params.sort || "recent";

  const [summary, filteredReviews] = await Promise.all([
    doctorPracticeSummary(user.id),
    doctorReviewsQuery(user.id, {
      rating: ratingFilter,
      mode: modeFilter,
      from: params.from,
      to: params.to,
      sort,
    }),
  ]);

  const totalCount = summary.reviews.length;
  const buckets = [5, 4, 3, 2, 1].map((rating) => {
    const count = summary.reviews.filter((row) => row.rating === rating).length;
    const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
    return { rating, count, pct };
  });

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Reviews"
        description={
          totalCount
            ? `${summary.averageRating.toFixed(1)} average rating from ${totalCount} verified completed consultations.`
            : "No reviews yet. Only a patient who completed a consultation can submit a review."
        }
      />

      {/* 7 Summary Cards */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
        <article className="surface p-4">
          <p className="text-xs text-muted">Total Reviews</p>
          <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{totalCount}</p>
        </article>
        <article className="surface p-4">
          <p className="text-xs text-muted">Average Rating</p>
          <p className="mt-1 flex items-center gap-1 text-2xl font-bold text-[var(--navy)]">
            <span>{totalCount ? summary.averageRating.toFixed(1) : "0.0"}</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          </p>
        </article>
        {buckets.map((row) => (
          <article key={row.rating} className="surface p-4">
            <p className="text-xs text-muted">{row.rating}-Star Reviews</p>
            <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{row.count}</p>
          </article>
        ))}
      </div>

      {/* Rating Distribution Bar Chart */}
      {totalCount > 0 ? (
        <div className="surface p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--navy)]">Rating Distribution</h2>
          <div className="space-y-2">
            {buckets.map((row) => (
              <div key={row.rating} className="flex items-center gap-3 text-xs">
                <span className="w-12 font-semibold text-[var(--navy)]">{row.rating} ★</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-16 text-right text-muted">
                  {row.count} ({row.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filters & Sorting */}
      <form className="surface flex flex-wrap items-end gap-3 p-4 text-xs" method="get">
        <div>
          <label htmlFor="rev-rating" className="block font-semibold text-[var(--navy)]">
            Star Rating
          </label>
          <select
            id="rev-rating"
            name="rating"
            defaultValue={ratingFilter ? String(ratingFilter) : ""}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          >
            <option value="">All Reviews</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>

        <div>
          <label htmlFor="rev-mode" className="block font-semibold text-[var(--navy)]">
            Consultation Mode
          </label>
          <select
            id="rev-mode"
            name="mode"
            defaultValue={modeFilter}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          >
            <option value="ALL">All Modes</option>
            <option value="CHAT">Chat</option>
            <option value="AUDIO">Audio</option>
            <option value="VIDEO">Video</option>
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">In-Person</option>
          </select>
        </div>

        <div>
          <label htmlFor="rev-from" className="block font-semibold text-[var(--navy)]">
            From
          </label>
          <input
            id="rev-from"
            type="date"
            name="from"
            defaultValue={params.from || ""}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="rev-to" className="block font-semibold text-[var(--navy)]">
            To
          </label>
          <input
            id="rev-to"
            type="date"
            name="to"
            defaultValue={params.to || ""}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="rev-sort" className="block font-semibold text-[var(--navy)]">
            Sort By
          </label>
          <select
            id="rev-sort"
            name="sort"
            defaultValue={sort}
            className="mt-1 rounded-xl border border-line px-3 py-2"
          >
            <option value="recent">Most Recent</option>
            <option value="highest">Highest Rating</option>
            <option value="lowest">Lowest Rating</option>
          </select>
        </div>

        <button type="submit" className="bg-brand px-4 py-2 font-bold">
          Apply Filters
        </button>
        <Link href="/doctors/dashboard/reviews" className="btn-secondary px-4 py-2 font-semibold">
          Reset
        </Link>
      </form>

      {/* Review List */}
      {filteredReviews.length === 0 ? (
        <EmptyState
          title={totalCount === 0 ? "No reviews yet" : "No reviews match your filters"}
          body={
            totalCount === 0
              ? "Completed consultations are the only source of patient reviews."
              : "Try adjusting the rating, consultation mode, or date range filters."
          }
        />
      ) : (
        <div className="grid gap-4">
          {filteredReviews.map((review) => (
            <article key={review.id} className="surface p-5 text-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--navy)] text-xs font-bold text-white">
                    {review.author.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-bold text-[var(--navy)]">{review.author.name}</p>
                    <p className="text-xs text-muted">
                      {review.booking ? `${modeLabel(review.booking.mode)} · Appt ${formatWhen(review.booking.startsAt)}` : "Verified Consultation"}
                      {review.bookingId ? ` · ID ${review.bookingId.slice(0, 10)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{review.rating} / 5</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Submitted {review.createdAt.toLocaleDateString("en-IN")}
                  </p>
                </div>
              </div>

              {review.title ? (
                <p className="font-semibold text-[var(--navy)]">{review.title}</p>
              ) : null}
              <p className="leading-6 text-[var(--text-dark)]">{review.comment}</p>

              {/* Sub-ratings & Recommendation */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {review.communicationRating ? (
                  <span className="rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1">
                    Communication: <strong>{review.communicationRating}/5</strong>
                  </span>
                ) : null}
                {review.professionalismRating ? (
                  <span className="rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1">
                    Professionalism: <strong>{review.professionalismRating}/5</strong>
                  </span>
                ) : null}
                {review.listeningRating ? (
                  <span className="rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1">
                    Listening: <strong>{review.listeningRating}/5</strong>
                  </span>
                ) : null}
                {review.experienceRating ? (
                  <span className="rounded-lg border border-line bg-[#f8fafc] px-2.5 py-1">
                    Experience: <strong>{review.experienceRating}/5</strong>
                  </span>
                ) : null}
                {review.wouldRecommend !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                      review.wouldRecommend
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {review.wouldRecommend ? (
                      <>
                        <ThumbsUp className="h-3 w-3" /> Recommends Doctor
                      </>
                    ) : (
                      <>
                        <ThumbsDown className="h-3 w-3" /> Does Not Recommend
                      </>
                    )}
                  </span>
                ) : null}
              </div>

              <ReviewReplyBox
                reviewId={review.id}
                existingReply={review.doctorReply}
                repliedAt={
                  review.doctorRepliedAt
                    ? review.doctorRepliedAt.toLocaleDateString("en-IN")
                    : null
                }
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
