import Link from "next/link";
import { Star, ThumbsDown, ThumbsUp, MessageSquare } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { LawyerServerShell } from "@/components/lawyers/lawyer-server-shell";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { lawyerReviewsQuery } from "@/server/services/review-service";
import { ReviewReplyBox } from "@/components/doctors/review-reply-box";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Client Reviews | Lawyer Portal | Fight D Fear",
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
    page?: string;
  }>;
}) {
  const user = await requireCompletedLawyerProfile();
  const params = await searchParams;
  const ratingFilter = params.rating ? Number(params.rating) : undefined;
  const modeFilter = params.mode || "ALL";
  const sort = params.sort || "recent";
  const pageSize = 10;
  const currentPage = Math.max(1, Number(params.page || 1) || 1);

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

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedReviews = filteredReviews.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <LawyerServerShell user={user} headerTitle="Reviews">
      <section className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Account</p>
          <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Client Reviews</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {totalCount
              ? `${summary.averageRating.toFixed(1)} average rating from ${totalCount} verified completed consultations.`
              : "No reviews yet. Only clients who completed a consultation can submit a review."}
          </p>
        </div>

        {/* Rating Overview with Horizontal Distribution Bars */}
        <div className="grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:grid-cols-[260px_1fr]">
          <div className="flex flex-col justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">Overall Rating</p>
            {totalCount > 0 ? (
              <>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-4xl font-black text-[#0F172A]">
                  <span>{summary.averageRating.toFixed(1)}</span>
                  <Star className="h-7 w-7 fill-amber-400 text-amber-400" />
                </p>
                <p className="mt-1 text-xs font-medium text-[#64748B]">
                  Based on {totalCount} verified review{totalCount === 1 ? "" : "s"}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-lg font-extrabold text-[#0F172A]">No reviews yet</p>
                <p className="mt-1 text-xs text-[#64748B]">Reviews appear after completed consultations.</p>
              </>
            )}
          </div>

          <div className="flex flex-col justify-center space-y-2.5">
            {buckets.map((row) => (
              <div key={row.rating} className="flex items-center gap-3 text-xs">
                <span className="w-14 font-bold text-[#0F172A]">{row.rating} Star</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${row.pct}%` }} />
                </div>
                <span className="w-20 text-right text-[#64748B] tabular-nums">
                  {row.count} ({row.pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Compact Filter Toolbar */}
        <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs" method="get">
          <div>
            <label htmlFor="rev-rating" className="block font-semibold text-[#0F172A]">Star Rating</label>
            <select id="rev-rating" name="rating" defaultValue={ratingFilter ? String(ratingFilter) : ""} className="mt-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3">
              <option value="">All Reviews</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-mode" className="block font-semibold text-[#0F172A]">Mode</label>
            <select id="rev-mode" name="mode" defaultValue={modeFilter} className="mt-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3">
              <option value="ALL">All Modes</option>
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">In-Person</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-from" className="block font-semibold text-[#0F172A]">From</label>
            <input id="rev-from" type="date" name="from" defaultValue={params.from || ""} className="mt-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3" />
          </div>
          <div>
            <label htmlFor="rev-to" className="block font-semibold text-[#0F172A]">To</label>
            <input id="rev-to" type="date" name="to" defaultValue={params.to || ""} className="mt-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3" />
          </div>
          <div>
            <label htmlFor="rev-sort" className="block font-semibold text-[#0F172A]">Sort By</label>
            <select id="rev-sort" name="sort" defaultValue={sort} className="mt-1 h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3">
              <option value="recent">Newest First</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
          <button type="submit" className="h-10 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]">Apply</button>
          <Link href="/lawyer/dashboard/reviews" className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-slate-50">
            Reset
          </Link>
        </form>

        {/* Reviews List */}
        {pagedReviews.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-2">
            <MessageSquare className="mx-auto h-9 w-9 text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0F172A]">
              {totalCount === 0 ? "No reviews yet" : "No reviews match the selected filters"}
            </p>
            <p className="text-xs text-[#64748B]">
              {totalCount === 0
                ? "Verified client reviews from completed consultations will appear here."
                : "Try resetting your rating or date filters."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pagedReviews.map((rev) => (
              <article key={rev.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 text-xs shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                      {rev.author.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-sm text-[#0F172A]">{rev.author.name}</p>
                      <p className="text-[#64748B] mt-0.5">
                        {rev.booking ? `${rev.booking.mode || "ONLINE"} · Appt ${formatWhen(rev.booking.startsAt)} · ` : ""}
                        Reviewed {rev.createdAt.toLocaleDateString("en-IN")}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 font-bold text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                    </span>
                    {rev.wouldRecommend !== null ? (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${rev.wouldRecommend ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {rev.wouldRecommend ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                        {rev.wouldRecommend ? "Recommends" : "Does not recommend"}
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed [overflow-wrap:anywhere]">{rev.comment}</p>
                <ReviewReplyBox
                  reviewId={rev.id}
                  existingReply={rev.doctorReply}
                  repliedAt={rev.doctorRepliedAt ? rev.doctorRepliedAt.toISOString() : null}
                />
              </article>
            ))}

            {totalPages > 1 ? (
              <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs">
                <span className="text-[#64748B]">
                  Page <strong className="text-[#0F172A]">{safePage}</strong> of <strong className="text-[#0F172A]">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  {safePage > 1 ? (
                    <Link
                      href={`/lawyer/dashboard/reviews?page=${safePage - 1}${ratingFilter ? `&rating=${ratingFilter}` : ""}&mode=${modeFilter}&sort=${sort}`}
                      className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      Previous
                    </Link>
                  ) : null}
                  {safePage < totalPages ? (
                    <Link
                      href={`/lawyer/dashboard/reviews?page=${safePage + 1}${ratingFilter ? `&rating=${ratingFilter}` : ""}&mode=${modeFilter}&sort=${sort}`}
                      className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </LawyerServerShell>
  );
}
