"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Star,
  Search,
  Filter,
  MessageSquare,
  Send,
  AlertCircle,
  ThumbsUp,
  User,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

interface ReviewItem {
  id: string;
  author: {
    name: string;
  };
  rating: number;
  comment: string;
  doctorReply?: string | null;
  createdAt: string;
  booking?: {
    resourceType: string;
  } | null;
}

interface ReviewsViewProps {
  initialReviews: ReviewItem[];
  average: number | null;
  count: number;
}

export function ReviewsView({ initialReviews, average, count }: ReviewsViewProps) {
  const push = useToasts((state) => state.push);
  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState("ALL");

  const filteredReviews = reviews.filter((r) => {
    if (ratingFilter !== "ALL" && r.rating !== Number(ratingFilter)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!r.author.name.toLowerCase().includes(q) && !r.comment.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleSendReply = (reviewId: string) => {
    const text = (replies[reviewId] || "").trim();
    if (text.length < 2) return;

    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/reviews/${reviewId}`, {
          method: "POST",
          body: JSON.stringify({ response: text }),
        });
        setReviews((prev) =>
          prev.map((r) => (r.id === reviewId ? { ...r, doctorReply: text } : r))
        );
        setActiveReplyId(null);
        push("Response published to client review.", "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to publish response.", "err");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Feedback & Ratings</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Trainee Feedback & Verified Reviews
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Client ratings and reviews left after completed training sessions. Public replies are visible to future clients.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Reviews</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{count}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-500 block">Average Rating</span>
          <span className="text-2xl font-black text-amber-600 mt-1 block">
            {average ? `${average} / 5` : "N/A"}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">5-Star Reviews</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">
            {reviews.filter((r) => r.rating === 5).length}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-blue-700 block">Replied Reviews</span>
          <span className="text-2xl font-black text-blue-800 mt-1 block">
            {reviews.filter((r) => Boolean(r.doctorReply)).length}
          </span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by member name or comment..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="w-full md:w-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
        >
          <option value="ALL">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="2">2 Stars</option>
          <option value="1">1 Star</option>
        </select>
      </div>

      {/* Review List */}
      {filteredReviews.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 mb-3">
            <Star className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Reviews Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {reviews.length === 0
              ? "Completed clients can leave a verified review after completing coaching sessions. Reviews will appear here automatically."
              : "No reviews match your search filter criteria."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 font-bold text-slate-700">
                    {r.author.name.slice(0, 1)}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">{r.author.name}</h4>
                    <span className="text-[10px] text-slate-400">
                      {new Date(r.createdAt).toLocaleDateString()} · {r.booking?.resourceType || "Training Session"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
                    />
                  ))}
                  <span className="text-xs font-bold text-slate-800 ml-1">{r.rating}/5</span>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-700 leading-relaxed font-normal">
                {r.comment}
              </p>

              {r.doctorReply ? (
                <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs">
                  <span className="font-bold text-[11px] text-[var(--primary-button)] block mb-0.5">
                    Your Response
                  </span>
                  <p className="text-slate-600 italic">&ldquo;{r.doctorReply}&rdquo;</p>
                </div>
              ) : activeReplyId === r.id ? (
                <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
                  <textarea
                    rows={2}
                    value={replies[r.id] || ""}
                    onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })}
                    placeholder="Write a professional response to this client review..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setActiveReplyId(null)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={isPending || !(replies[r.id] || "").trim()}
                      onClick={() => handleSendReply(r.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
                    >
                      <Send className="h-3 w-3" />
                      Post Response
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex justify-end">
                  <button
                    onClick={() => setActiveReplyId(r.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Reply to Review
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
