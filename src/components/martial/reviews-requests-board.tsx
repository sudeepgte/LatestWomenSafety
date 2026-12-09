"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, RefreshCw, Send, Star } from "lucide-react";

type ReviewItem = {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  reply: string | null;
  authorName: string;
  authorEmail: string;
  createdAt: string;
};

type PendingRequestItem = {
  id: string;
  reference: string | null;
  studentName: string;
  studentEmail: string;
  batchName: string;
  discipline: string;
  proposedStart: string | null;
  slotTime: string;
  trial: boolean;
  amountMinor: number;
  goal: string;
  createdAt: string;
};

export type ReviewsAndRequestsData = {
  rating: number | null;
  reviewCount: number;
  reviews: ReviewItem[];
  pendingRequests: PendingRequestItem[];
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Request failed.");
  return json.data as T;
}

export function ReviewsRequestsBoard({ initialData }: { initialData: ReviewsAndRequestsData }) {
  const [data, setData] = useState<ReviewsAndRequestsData>(initialData);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async (silent = true) => {
    if (!silent) setRefreshing(true);
    try {
      const next = await api<ReviewsAndRequestsData>("/api/martial-arts/centre/reviews");
      setData(next);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not refresh.");
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const onFocus = () => void refresh(true);
    window.addEventListener("focus", onFocus);
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/notifications/stream");
      source.onmessage = () => void refresh(true);
    } catch {
      source = null;
    }
    return () => {
      window.removeEventListener("focus", onFocus);
      source?.close();
    };
  }, [refresh]);

  async function submitReply(reviewId: string) {
    const text = (replyDrafts[reviewId] ?? "").trim();
    if (text.length < 2) {
      setError("Please enter at least 2 characters for your reply.");
      return;
    }
    setBusyId(reviewId);
    setError("");
    setNotice("");
    try {
      await api(`/api/martial-arts/centre/reviews/${reviewId}`, {
        method: "POST",
        body: JSON.stringify({ response: text }),
      });
      setEditingReplyId(null);
      setNotice("Reply sent to student.");
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reply.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#64748b]">
            <span>Martial Arts Centre</span>
            <span>/</span>
            <span className="font-bold text-[#e11d48]">Reviews &amp; Response</span>
          </div>
          <h1 className="text-2xl font-black text-[#0f172a]">Reviews &amp; Response</h1>
          <p className="mt-0.5 text-xs text-[#64748b]">
            Read student feedback and send trainer responses in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh(false)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-xs font-semibold text-[#be123c]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-xs font-semibold text-[#15803d]">
          {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[1.25rem] border border-[#e2e8f0] bg-white p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">Average Rating</div>
          <div className="mt-2 flex items-center gap-2 text-2xl font-black text-[#0f172a]">
            <span>{data.rating !== null ? data.rating.toFixed(1) : "—"}</span>
            <Star className="h-5 w-5 fill-[#f59e0b] text-[#f59e0b]" />
          </div>
        </div>
        <div className="rounded-[1.25rem] border border-[#e2e8f0] bg-white p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">Verified Reviews</div>
          <div className="mt-2 text-2xl font-black text-[#0f172a]">{data.reviewCount}</div>
        </div>
        <div className="rounded-[1.25rem] border border-[#e2e8f0] bg-white p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">Responses Sent</div>
          <div className="mt-2 text-2xl font-black text-[#059669]">
            {data.reviews.filter((r) => Boolean(r.reply)).length}
          </div>
        </div>
      </div>

      <section className="rounded-[1.25rem] border border-[#e2e8f0] bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#e11d48]" />
          <h2 className="text-base font-extrabold text-[#0f172a]">Student Reviews &amp; Trainer Responses</h2>
        </div>

        {data.reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-xs text-[#64748b]">
            No student reviews submitted yet. Verified students can submit reviews from their Martial Arts Enrollments portal.
          </div>
        ) : (
          <div className="space-y-4">
            {data.reviews.map((review) => {
              const isEditing = editingReplyId === review.id || !review.reply;
              const draft = replyDrafts[review.id] ?? review.reply ?? "";
              return (
                <div key={review.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0f172a]">{review.authorName}</span>
                        <span className="text-xs text-[#64748b]">{review.authorEmail}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-xs font-bold text-[#f59e0b]">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className={`h-3.5 w-3.5 ${idx < review.rating ? "fill-[#f59e0b] text-[#f59e0b]" : "text-[#cbd5e1]"}`}
                          />
                        ))}
                        <span className="ml-1 text-[#0f172a]">{review.rating}/5</span>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#64748b]">
                      {review.createdAt.slice(0, 10)}
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-extrabold text-[#0f172a]">{review.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#334155]">{review.comment}</p>
                  </div>

                  {review.reply && editingReplyId !== review.id ? (
                    <div className="rounded-xl border border-[#bbf7d0] bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#15803d]">
                          Your Reply
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyDrafts((prev) => ({ ...prev, [review.id]: review.reply || "" }));
                            setEditingReplyId(review.id);
                          }}
                          className="text-[11px] font-bold text-[#e11d48] hover:underline"
                        >
                          Edit reply
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-[#0f172a]">{review.reply}</p>
                    </div>
                  ) : null}

                  {isEditing && (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={draft}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [review.id]: e.target.value }))}
                        placeholder="Write a helpful trainer reply to this student..."
                        className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs text-[#0f172a] outline-none focus:border-[#e11d48]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === review.id}
                          onClick={() => void submitReply(review.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#e11d48] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#be123c] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {busyId === review.id ? "Sending..." : review.reply ? "Update Reply" : "Send Reply"}
                        </button>
                        {review.reply && (
                          <button
                            type="button"
                            onClick={() => setEditingReplyId(null)}
                            className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#64748b] hover:bg-[#f1f5f9]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
