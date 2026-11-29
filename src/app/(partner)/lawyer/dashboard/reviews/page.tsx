import Link from "next/link";
import { Star, ThumbsDown, ThumbsUp } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { lawyerReviewsQuery } from "@/server/services/review-service";
import { ReviewReplyBox } from "@/components/doctors/review-reply-box";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Reviews | Fight D Fear",
};

export default async function LawyerReviewsPage({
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
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const ratingFilter = params.rating ? Number(params.rating) : undefined;
  const modeFilter = params.mode || "ALL";
  const sort = params.sort || "recent";

  const [summary, filteredReviews] = await Promise.all([
    lawyerPracticeSummary(user.id),
    lawyerReviewsQuery(user.id, {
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
    <DashboardShell
      homeHref="/lawyer/dashboard"
      brandSubtitle="Lawyer Portal"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <section className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Account</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Client Reviews</h1>
          <p className="mt-2 text-sm text-muted">
            {totalCount
              ? `${summary.averageRating.toFixed(1)} average rating from ${totalCount} verified completed consultations.`
              : "No reviews yet. Only clients who completed a consultation can submit a review."}
          </p>
        </div>

        {/* Summary Cards */}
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
              <p className="text-xs text-muted">{row.rating}-Star</p>
              <p className="mt-1 text-2xl font-bold text-[var(--navy)]">{row.count}</p>
            </article>
          ))}
        </div>

        {/* Rating Distribution */}
        {totalCount > 0 ? (
          <div className="surface p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-[var(--navy)]">Rating Distribution</h2>
            <div className="space-y-2">
              {buckets.map((row) => (
                <div key={row.rating} className="flex items-center gap-3 text-xs">
                  <span className="w-12 font-semibold text-[var(--navy)]">{row.rating} ★</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${row.pct}%` }} />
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
            <label htmlFor="rev-rating" className="block font-semibold text-[var(--navy)]">Star Rating</label>
            <select id="rev-rating" name="rating" defaultValue={ratingFilter ? String(ratingFilter) : ""} className="mt-1 rounded-xl border border-line px-3 py-2">
              <option value="">All Reviews</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-mode" className="block font-semibold text-[var(--navy)]">Mode</label>
            <select id="rev-mode" name="mode" defaultValue={modeFilter} className="mt-1 rounded-xl border border-line px-3 py-2">
              <option value="ALL">All Modes</option>
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">In-Person</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-from" className="block font-semibold text-[var(--navy)]">From</label>
            <input id="rev-from" type="date" name="from" defaultValue={params.from || ""} className="mt-1 rounded-xl border border-line px-3 py-2" />
          </div>
          <div>
            <label htmlFor="rev-to" className="block font-semibold text-[var(--navy)]">To</label>
            <input id="rev-to" type="date" name="to" defaultValue={params.to || ""} className="mt-1 rounded-xl border border-line px-3 py-2" />
          </div>
          <div>
            <label htmlFor="rev-sort" className="block font-semibold text-[var(--navy)]">Sort By</label>
            <select id="rev-sort" name="sort" defaultValue={sort} className="mt-1 rounded-xl border border-line px-3 py-2">
              <option value="recent">Newest First</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
          <button type="submit" className="bg-brand px-4 py-2 font-bold">Apply</button>
          <Link href="/lawyer/dashboard/reviews" className="btn-secondary px-4 py-2 font-semibold">Reset</Link>
        </form>

        {/* Reviews List */}
        {filteredReviews.length === 0 ? (
          <div className="surface p-10 text-center text-xs text-muted">
            No reviews match the selected filters.
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredReviews.map((rev) => (
              <article key={rev.id} className="surface p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[var(--navy)]">{rev.author.name}</p>
                    <p className="text-muted mt-0.5">
                      {rev.booking ? `${rev.booking.mode || "ONLINE"} · Appt ${formatWhen(rev.booking.startsAt)}` : ""} · Reviewed {rev.createdAt.toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                    </span>
                    {rev.wouldRecommend !== null && (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${rev.wouldRecommend ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {rev.wouldRecommend ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                        {rev.wouldRecommend ? "Recommends" : "Does not recommend"}
                      </span>
                    )}
                  </div>
                </div>

                {rev.title && <p className="font-bold text-sm text-[var(--navy)]">{rev.title}</p>}
                <p className="text-[var(--text-dark)] leading-relaxed text-sm">{rev.comment}</p>

                <div className="flex flex-wrap gap-3 text-[11px] text-muted">
                  {rev.professionalismRating && <span>Professionalism: <strong>{rev.professionalismRating}/5</strong></span>}
                  {rev.communicationRating && <span>Communication: <strong>{rev.communicationRating}/5</strong></span>}
                  {rev.experienceRating && <span>Legal Guidance: <strong>{rev.experienceRating}/5</strong></span>}
                  {rev.listeningRating && <span>Listening: <strong>{rev.listeningRating}/5</strong></span>}
                </div>

                <ReviewReplyBox
                  reviewId={rev.id}
                  existingReply={rev.doctorReply}
                  repliedAt={rev.doctorRepliedAt ? rev.doctorRepliedAt.toLocaleDateString("en-IN") : null}
                />
              </article>
            ))}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
