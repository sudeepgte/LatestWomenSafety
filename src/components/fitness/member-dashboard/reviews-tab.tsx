"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { api } from "@/lib/api-client";
import type { MemberFitnessDashboardPayload } from "@/lib/fitness-member-dashboard";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";

export function ReviewsTab({ data }: { data: MemberFitnessDashboardPayload }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const eligibleBookings = useMemo(
    () => data.bookings.filter((b) => b.status === "COMPLETED" && !b.hasReviewed),
    [data.bookings],
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string>(eligibleBookings[0]?.id ?? "");
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeBookingId = eligibleBookings.some((b) => b.id === selectedBookingId)
    ? selectedBookingId
    : (eligibleBookings[0]?.id ?? "");

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBookingId) return;
    setError(null);
    if (comment.trim().length < 10) {
      setError("Please share at least 10 characters describing your training experience.");
      return;
    }

    setSubmitting(true);
    try {
      await api("/api/fitness/member/reviews", {
        method: "POST",
        body: JSON.stringify({
          bookingId: activeBookingId,
          rating,
          comment: comment.trim(),
        }),
      });
      push("Thank you! Your verified review has been published.", "ok");
      setComment("");
      setRating(5);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Left 5 cols: Eligible Completed Training Composer */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-black text-[var(--navy)]">Share Coach Feedback</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Reviews open automatically once a session or training booking reaches <strong>Completed</strong> status. Pending packages cannot be reviewed yet.
          </p>
        </div>

        {eligibleBookings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-2">
            <ShieldCheck className="mx-auto h-7 w-7 text-slate-400" />
            <p className="text-xs font-bold text-[var(--navy)]">No Completed Bookings Pending Review</p>
            <p className="text-[11px] text-slate-500">
              Completed fitness sessions and training bookings appear here once finished. Pending or unstarted bookings are ineligible.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[var(--navy)]">Completed Booking</label>
              <select
                value={activeBookingId}
                onChange={(e) => setSelectedBookingId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
              >
                {eligibleBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} · Coach {b.providerName} ({formatWhen(b.startsAt)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)]">Rating</label>
              <div className="mt-1.5 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`Rate ${value} star${value > 1 ? "s" : ""}`}
                    className={`rounded-lg border p-2 transition-colors ${
                      value <= rating
                        ? "border-amber-300 bg-amber-50 text-amber-500"
                        : "border-slate-200 bg-white text-slate-300"
                    }`}
                  >
                    <Star className={`h-4 w-4 ${value <= rating ? "fill-amber-400 text-amber-500" : ""}`} />
                  </button>
                ))}
                <span className="ml-2 font-bold text-[var(--navy)]">{rating} / 5</span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)]">Written Review (Min 10 chars)</label>
              <textarea
                rows={4}
                required
                minLength={10}
                maxLength={1000}
                placeholder="Share what helped you most in coaching, communication, and studio readiness..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>

            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-button)] py-2.5 font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? "Publishing Review..." : "Submit Verified Review"}
            </button>
          </form>
        )}
      </div>

      {/* Right 7 cols: Submitted Reviews + Coach Replies */}
      <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-black text-[var(--navy)]">Your Submitted Fitness Reviews</h2>
            <p className="text-xs text-slate-500">
              Verified reviews linked to your completed sessions and any trainer responses.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            {data.reviews.length} total
          </span>
        </div>

        {data.reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center text-xs text-slate-500">
            You haven&apos;t submitted any fitness coach reviews yet.
          </div>
        ) : (
          <div className="space-y-3">
            {data.reviews.map((rev) => (
              <article key={rev.id} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[var(--navy)]">Coach {rev.trainerName}</p>
                    <p className="text-[11px] text-slate-500">
                      {rev.bookingResourceType.replaceAll("_", " ")} · Reviewed {formatWhen(rev.createdAt)}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-0.5 rounded-lg bg-white border border-slate-200 px-2 py-1">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < rev.rating ? "fill-amber-400 text-amber-500" : "text-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {rev.title ? <p className="font-bold text-[var(--navy)]">{rev.title}</p> : null}
                <p className="text-slate-700 leading-relaxed">{rev.comment}</p>

                {rev.doctorReply ? (
                  <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] p-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--primary-button)]">
                        <MessageCircle className="h-3.5 w-3.5" /> Coach Reply
                      </span>
                      {rev.doctorRepliedAt ? (
                        <span className="text-slate-500">{formatWhen(rev.doctorRepliedAt)}</span>
                      ) : null}
                    </div>
                    <p className="text-slate-700">{rev.doctorReply}</p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
