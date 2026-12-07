"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Filter,
  MessageSquare,
  MessageSquareReply,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Video,
  Phone,
  MapPin,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useRealtimeCall } from "@/components/chat/realtime-call-provider";
import { useToasts } from "@/components/ui/toast";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { initials } from "@/components/doctors/ui";

export type ReviewAnalytics = {
  totalReviews: number;
  averageRating: number;
  positiveReviewsCount: number;
  positivePct: number;
  reviewsThisMonth: number;
  recommendCount: number;
  recommendPct: number | null;
  repliedCount: number;
  latestFeedbackAt: string | null;
  distribution: { rating: number; count: number; pct: number }[];
  byMode: { mode: string; count: number }[];
};

export type DoctorReviewItem = {
  id: string;
  bookingId: string | null;
  rating: number;
  communicationRating: number | null;
  professionalismRating: number | null;
  listeningRating: number | null;
  experienceRating: number | null;
  title: string | null;
  comment: string;
  wouldRecommend: boolean | null;
  doctorReply: string | null;
  doctorRepliedAt: string | null;
  createdAt: string;
  author: {
    id: string;
    name: string;
  };
  booking: {
    id: string;
    startsAt: string;
    mode: string | null;
  } | null;
};

export type DoctorReviewsPayload = {
  analytics: ReviewAnalytics;
  reviews: DoctorReviewItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
};

type FilterState = {
  q: string;
  rating: string;
  mode: string;
  from: string;
  to: string;
  sort: string;
};

const DEFAULT_FILTERS: FilterState = {
  q: "",
  rating: "",
  mode: "ALL",
  from: "",
  to: "",
  sort: "recent",
};

const MODE_LABELS: Record<string, string> = {
  ALL: "All Modes",
  CHAT: "Chat",
  AUDIO: "Audio",
  VIDEO: "Video",
  ONLINE: "Online",
  IN_PERSON: "In-Person",
  BOTH: "Online & In-Person",
  OTHER: "Consultation",
};

function formatMode(mode?: string | null) {
  if (!mode) return "Consultation";
  return MODE_LABELS[mode] || mode.replaceAll("_", " ");
}

function ModeIcon({ mode }: { mode?: string | null }) {
  if (mode === "VIDEO" || mode === "ONLINE") return <Video className="h-3.5 w-3.5 text-[#F43F5E]" />;
  if (mode === "AUDIO") return <Phone className="h-3.5 w-3.5 text-[#F43F5E]" />;
  if (mode === "IN_PERSON") return <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />;
  return <MessageSquare className="h-3.5 w-3.5 text-[#F43F5E]" />;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-5 w-5" : size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${dim} ${
            n <= Math.round(rating)
              ? "fill-amber-400 text-amber-400"
              : "fill-slate-100 text-slate-300"
          }`}
        />
      ))}
    </div>
  );
}

export function DoctorReviewsView({ initialData }: { initialData: DoctorReviewsPayload }) {
  const pushToast = useToasts((s) => s.push);
  const { socket } = useRealtimeCall();

  const [data, setData] = useState<DoctorReviewsPayload>(initialData);
  const [draft, setDraft] = useState<FilterState>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState<number>(initialData.pagination.page || 1);
  const [pageSize, setPageSize] = useState<number>(initialData.pagination.pageSize || 10);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [replyModalReview, setReplyModalReview] = useState<DoctorReviewItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replySubmitting, setReplySubmitting] = useState(false);

  const fetchSeq = useRef(0);

  const fetchReviews = useCallback(
    async (nextFilters: FilterState, nextPage: number, nextPageSize: number) => {
      const seq = ++fetchSeq.current;
      setLoading(true);
      setError(null);

      try {
        const sp = new URLSearchParams();
        if (nextFilters.q.trim()) sp.set("q", nextFilters.q.trim());
        if (nextFilters.rating) sp.set("rating", nextFilters.rating);
        if (nextFilters.mode && nextFilters.mode !== "ALL") sp.set("mode", nextFilters.mode);
        if (nextFilters.from) sp.set("from", nextFilters.from);
        if (nextFilters.to) sp.set("to", nextFilters.to);
        if (nextFilters.sort && nextFilters.sort !== "recent") sp.set("sort", nextFilters.sort);
        sp.set("page", String(nextPage));
        sp.set("pageSize", String(nextPageSize));

        const res = await api<DoctorReviewsPayload>(`/api/doctors/provider/reviews?${sp.toString()}`);
        if (seq !== fetchSeq.current) return;
        setData(res);
        setPage(res.pagination.page);
        setPageSize(res.pagination.pageSize);
      } catch (err) {
        if (seq !== fetchSeq.current) return;
        const msg = err instanceof Error ? err.message : "Could not load patient reviews.";
        setError(msg);
      } finally {
        if (seq === fetchSeq.current) setLoading(false);
      }
    },
    [],
  );

  // Close modal on Escape
  useEffect(() => {
    if (!replyModalReview) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !replySubmitting) {
        setReplyModalReview(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [replyModalReview, replySubmitting]);

  // Real-time refresh when a new patient review arrives
  useEffect(() => {
    if (!socket) return;
    const onUpdate = (ev: { kind?: string; module?: string; status?: string; title?: string }) => {
      if (
        (ev?.kind === "booking" && ev.status === "REVIEWED") ||
        (ev?.kind === "notification" && ev.title === "New Patient Review")
      ) {
        void fetchReviews(applied, page, pageSize);
      }
    };
    socket.on("update", onUpdate);
    return () => {
      socket.off("update", onUpdate);
    };
  }, [socket, fetchReviews, applied, page, pageSize]);

  function applyFilters(override?: FilterState) {
    const next = override ?? draft;
    if (next.from && next.to && next.from > next.to) {
      setFilterError("'From' date cannot be after 'To' date.");
      return;
    }
    setFilterError(null);
    setApplied(next);
    setMobileFiltersOpen(false);
    void fetchReviews(next, 1, pageSize);
  }

  function resetFilters() {
    setFilterError(null);
    setDraft(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setMobileFiltersOpen(false);
    void fetchReviews(DEFAULT_FILTERS, 1, pageSize);
  }

  function removeFilterKey(key: keyof FilterState) {
    const next = {
      ...applied,
      [key]: DEFAULT_FILTERS[key],
    };
    setDraft(next);
    setApplied(next);
    setFilterError(null);
    void fetchReviews(next, 1, pageSize);
  }

  function handleQuickStarFilter(star: number) {
    const nextRating = applied.rating === String(star) ? "" : String(star);
    const next = { ...applied, rating: nextRating };
    setDraft(next);
    applyFilters(next);
  }

  function openReplyModal(review: DoctorReviewItem) {
    setReplyModalReview(review);
    setReplyText(review.doctorReply || "");
    setReplyError(null);
  }

  async function handleSubmitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyModalReview || replySubmitting) return;

    const clean = replyText.trim();
    if (clean.length < 5 || clean.length > 1000) {
      setReplyError("Reply must be between 5 and 1000 characters.");
      return;
    }

    setReplyError(null);
    setReplySubmitting(true);
    try {
      const isEdit = Boolean(replyModalReview.doctorReply);
      await api(`/api/reviews/${replyModalReview.id}/reply`, {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify({ reply: clean }),
      });
      pushToast(isEdit ? "Response updated successfully." : "Response published successfully.", "ok");
      setReplyModalReview(null);
      await fetchReviews(applied, page, pageSize);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit your reply.";
      setReplyError(msg);
      pushToast(msg, "err");
    } finally {
      setReplySubmitting(false);
    }
  }

  const activeChips = useMemo(() => {
    const chips: { key: keyof FilterState; label: string }[] = [];
    if (applied.q.trim()) chips.push({ key: "q", label: `Search: "${applied.q.trim()}"` });
    if (applied.rating) chips.push({ key: "rating", label: `${applied.rating} Star${applied.rating === "1" ? "" : "s"}` });
    if (applied.mode && applied.mode !== "ALL") chips.push({ key: "mode", label: `Mode: ${formatMode(applied.mode)}` });
    if (applied.from) chips.push({ key: "from", label: `From: ${applied.from}` });
    if (applied.to) chips.push({ key: "to", label: `To: ${applied.to}` });
    if (applied.sort && applied.sort !== "recent") {
      const sortLabels: Record<string, string> = {
        oldest: "Oldest First",
        highest: "Highest Rated",
        lowest: "Lowest Rated",
      };
      chips.push({ key: "sort", label: `Sort: ${sortLabels[applied.sort] || applied.sort}` });
    }
    return chips;
  }, [applied]);

  const { analytics, reviews, pagination } = data;
  const hasAnyReviews = analytics.totalReviews > 0;

  return (
    <section className="space-y-6 pb-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F43F5E]">
                PATIENT EXPERIENCE &amp; FEEDBACK
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Consultation Feedback
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Reviews &amp; Ratings
            </h1>
            <p className="text-sm leading-6 text-[#334155]">
              Monitor patient satisfaction, track rating trends across consultation modes, and respond thoughtfully to verified consultation feedback.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchReviews(applied, page, pageSize)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#FECDD3] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] shadow-xs transition hover:border-[#F43F5E] hover:bg-[#FFF1F2] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#F43F5E] ${loading ? "animate-spin" : ""}`} />
              <span>{loading ? "Refreshing..." : "Refresh Reviews"}</span>
            </button>
            <Link
              href="/doctors/dashboard/consultations"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>View Consultations</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Total Reviews */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Total Reviews</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#0F172A]">{analytics.totalReviews}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {hasAnyReviews
              ? `${analytics.repliedCount} of ${analytics.totalReviews} replied by you`
              : "Verified patient reviews appear here"}
          </p>
        </article>

        {/* Card 2: Average Rating */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Average Rating</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-500">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            </span>
          </div>
          {hasAnyReviews ? (
            <>
              <div className="mt-3 flex items-baseline gap-2">
                <p className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  {analytics.averageRating.toFixed(1)}
                </p>
                <span className="text-sm font-medium text-[#64748B]">/ 5.0</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StarRow rating={analytics.averageRating} size="sm" />
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-xl font-bold tracking-tight text-[#0F172A]">Not rated</p>
              <p className="mt-1.5 text-xs text-[#64748B]">No ratings yet</p>
            </>
          )}
        </article>

        {/* Card 3: Positive Reviews % */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Positive Reviews</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#0F172A]">
            {hasAnyReviews ? `${analytics.positivePct}%` : "—"}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {hasAnyReviews
              ? `${analytics.positiveReviewsCount} review${analytics.positiveReviewsCount === 1 ? "" : "s"} rated 4★ or 5★`
              : "4★ and 5★ satisfaction share"}
          </p>
        </article>

        {/* Card 4: Reviews This Month */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">Reviews This Month</p>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[#0F172A]">{analytics.reviewsThisMonth}</p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {analytics.latestFeedbackAt
              ? `Latest: ${formatDate(analytics.latestFeedbackAt)}`
              : "Current calendar month"}
          </p>
        </article>
      </div>

      {/* Rating Distribution & Patient Feedback Insights */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Rating Distribution Card */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Rating Distribution</h2>
              <p className="text-xs text-[#64748B]">
                Click any star row to filter feedback by that rating.
              </p>
            </div>
            {hasAnyReviews ? (
              <div className="flex items-center gap-2 rounded-xl bg-[#FFF1F2] px-3 py-1.5">
                <span className="text-lg font-bold text-[#0F172A]">{analytics.averageRating.toFixed(1)}</span>
                <StarRow rating={analytics.averageRating} size="sm" />
                <span className="text-xs font-medium text-[#64748B]">({analytics.totalReviews})</span>
              </div>
            ) : (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-[#64748B]">
                No ratings yet
              </span>
            )}
          </div>

          <div className="mt-4 space-y-2.5">
            {analytics.distribution.map((row) => {
              const isSelected = applied.rating === String(row.rating);
              return (
                <button
                  key={row.rating}
                  type="button"
                  onClick={() => handleQuickStarFilter(row.rating)}
                  className={`group flex w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#FFF1F2] ring-1 ring-[#FECDD3]"
                      : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="inline-flex w-16 shrink-0 items-center gap-1 font-semibold text-[#0F172A]">
                    <span>{row.rating}</span>
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span className="text-[#64748B] font-normal">Star{row.rating === 1 ? "" : "s"}</span>
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.rating >= 4
                          ? "bg-emerald-500"
                          : row.rating === 3
                            ? "bg-amber-400"
                            : "bg-[#F43F5E]"
                      }`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-20 shrink-0 text-right font-medium text-[#334155]">
                    {row.count} <span className="text-[#64748B]">({row.pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </article>

        {/* Patient Feedback Insights Card */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="border-b border-[#E2E8F0] pb-4">
            <h2 className="text-base font-bold text-[#0F172A]">Patient Feedback Insights</h2>
            <p className="text-xs text-[#64748B]">Real-time summary from completed consultations</p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-medium text-[#64748B]">Recommendation Rate</p>
              <p className="mt-1 text-lg font-bold text-[#0F172A]">
                {analytics.recommendPct !== null ? `${analytics.recommendPct}%` : "—"}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {analytics.recommendPct !== null
                  ? `${analytics.recommendCount} recommended`
                  : "No recommendation data"}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-medium text-[#64748B]">Doctor Response Rate</p>
              <p className="mt-1 text-lg font-bold text-[#0F172A]">
                {hasAnyReviews
                  ? `${Math.round((analytics.repliedCount / analytics.totalReviews) * 100)}%`
                  : "—"}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {hasAnyReviews ? `${analytics.repliedCount} replied` : "No replies yet"}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">Reviews by Consultation Mode</p>
            {analytics.byMode.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {analytics.byMode.map((m) => (
                  <span
                    key={m.mode}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#334155]"
                  >
                    <ModeIcon mode={m.mode} />
                    <span>{formatMode(m.mode)}:</span>
                    <strong className="text-[#0F172A]">{m.count}</strong>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">No consultation mode breakdown available yet.</p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs">
            <span className="text-[#64748B]">Latest Feedback Received</span>
            <span className="font-semibold text-[#0F172A]">
              {analytics.latestFeedbackAt ? formatDate(analytics.latestFeedbackAt) : "No feedback yet"}
            </span>
          </div>
        </article>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={draft.q}
              onChange={(e) => setDraft((prev) => ({ ...prev, q: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyFilters();
                }
              }}
              placeholder="Search by patient name or review text…"
              aria-label="Search reviews"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Mobile Filter Drawer Toggle */}
          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0F172A]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>{mobileFiltersOpen ? "Hide Filters" : "Filters & Sort"}</span>
              {activeChips.length > 0 ? (
                <span className="rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {activeChips.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => applyFilters()}
              className="rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-semibold text-white"
            >
              Search
            </button>
          </div>
        </div>

        {/* Desktop / Expanded Mobile Filter Grid */}
        <div className={`${mobileFiltersOpen ? "grid" : "hidden sm:grid"} grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6`}>
          <div>
            <label htmlFor="rev-rating" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Star Rating
            </label>
            <select
              id="rev-rating"
              value={draft.rating}
              onChange={(e) => setDraft((prev) => ({ ...prev, rating: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>

          <div>
            <label htmlFor="rev-mode" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Consultation Mode
            </label>
            <select
              id="rev-mode"
              value={draft.mode}
              onChange={(e) => setDraft((prev) => ({ ...prev, mode: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="ALL">All Modes</option>
              <option value="VIDEO">Video</option>
              <option value="AUDIO">Audio</option>
              <option value="CHAT">Chat</option>
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">In-Person</option>
            </select>
          </div>

          <div>
            <label htmlFor="rev-from" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              From Date
            </label>
            <input
              id="rev-from"
              type="date"
              value={draft.from}
              onChange={(e) => {
                setFilterError(null);
                setDraft((prev) => ({ ...prev, from: e.target.value }));
              }}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="rev-to" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              To Date
            </label>
            <input
              id="rev-to"
              type="date"
              value={draft.to}
              onChange={(e) => {
                setFilterError(null);
                setDraft((prev) => ({ ...prev, to: e.target.value }));
              }}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="rev-sort" className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Sort By
            </label>
            <select
              id="rev-sort"
              value={draft.sort}
              onChange={(e) => setDraft((prev) => ({ ...prev, sort: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="recent">Most Recent</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => applyFilters()}
              disabled={loading}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Apply</span>
            </button>
            <button
              type="button"
              onClick={resetFilters}
              disabled={loading}
              title="Reset filters"
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] transition hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {filterError ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{filterError}</span>
          </p>
        ) : null}

        {/* Active Filter Chips */}
        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3">
            <span className="text-[11px] font-semibold text-[#64748B]">Active Filters:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => removeFilterKey(chip.key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-xs font-medium text-[#0F172A] transition hover:bg-[#FFE4E6]"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3 text-[#E11D48]" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="ml-1 text-xs font-semibold text-[#F43F5E] hover:text-[#E11D48] hover:underline"
            >
              Clear All
            </button>
          </div>
        ) : null}
      </div>

      {/* API Error State */}
      {error ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="text-sm font-bold text-red-900">Could not load reviews</p>
              <p className="text-xs text-red-700">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchReviews(applied, page, pageSize)}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="animate-pulse rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-slate-200" />
                  <div className="space-y-2">
                    <div className="h-4 w-36 rounded bg-slate-200" />
                    <div className="h-3 w-48 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="h-6 w-24 rounded-full bg-slate-200" />
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-3.5 w-full rounded bg-slate-100" />
                <div className="h-3.5 w-4/5 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        /* Empty States */
        !hasAnyReviews ? (
          <div className="rounded-2xl border border-[#FECDD3] bg-gradient-to-b from-[#FFF1F2]/60 to-white px-6 py-12 text-center shadow-xs">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFE4E6] text-[#F43F5E]">
              <Star className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#0F172A]">Your patient feedback starts here</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#64748B]">
              Patients can submit verified ratings and reviews after completing a consultation with you. Completed sessions will automatically unlock feedback here.
            </p>
            <div className="mt-6 flex justify-center">
              <Link
                href="/doctors/dashboard/consultations"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
              >
                <Calendar className="h-4 w-4" />
                <span>View Consultations</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-center shadow-xs">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-[#64748B]">
              <Search className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#0F172A]">No reviews match your filters</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#64748B]">
              Try adjusting your search keywords, star rating, consultation mode, or date range.
            </p>
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2 text-xs font-semibold text-[#E11D48] transition hover:bg-[#FFE4E6]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear All Filters</span>
              </button>
            </div>
          </div>
        )
      ) : (
        /* Review List + Pagination */
        <>
          <div className="space-y-4">
            {reviews.map((review) => {
              const isLong = review.comment.length > 240;
              const isExpanded = Boolean(expandedComments[review.id]);
              const displayedComment =
                isLong && !isExpanded ? `${review.comment.slice(0, 240).trimEnd()}…` : review.comment;

              return (
                <article
                  key={review.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3] sm:p-6"
                >
                  {/* Top Row: Patient + Rating */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0F172A] to-[#334155] text-xs font-bold text-white shadow-xs">
                        {initials(review.author.name) || "PT"}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0F172A]">{review.author.name}</h3>
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified Consultation
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                          {review.booking ? (
                            <>
                              <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                                <ModeIcon mode={review.booking.mode} />
                                {formatMode(review.booking.mode)}
                              </span>
                              <span>·</span>
                              <span>Consultation {formatDate(review.booking.startsAt)}</span>
                            </>
                          ) : null}
                          {review.bookingId ? (
                            <>
                              <span>·</span>
                              <span className="font-mono text-[11px] text-[#64748B]">
                                Ref #{review.bookingId.slice(0, 10)}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-row items-center justify-between gap-2 sm:flex-col sm:items-end">
                      <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1">
                        <StarRow rating={review.rating} size="sm" />
                        <span className="text-xs font-bold text-amber-800">{review.rating}.0</span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Reviewed {formatDate(review.createdAt)}</p>
                    </div>
                  </div>

                  {/* Review Title & Comment */}
                  <div className="mt-4 space-y-1.5">
                    {review.title ? (
                      <p className="text-sm font-semibold text-[#0F172A]">{review.title}</p>
                    ) : null}
                    <p className="text-sm leading-6 text-[#334155] whitespace-pre-line">{displayedComment}</p>
                    {isLong ? (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({ ...prev, [review.id]: !isExpanded }))
                        }
                        className="text-xs font-semibold text-[#F43F5E] hover:text-[#E11D48] hover:underline"
                      >
                        {isExpanded ? "Show less" : "Read more"}
                      </button>
                    ) : null}
                  </div>

                  {/* Sub-ratings & Recommendation */}
                  {(review.communicationRating ||
                    review.professionalismRating ||
                    review.listeningRating ||
                    review.experienceRating ||
                    review.wouldRecommend !== null) && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      {review.communicationRating ? (
                        <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[#334155]">
                          Communication: <strong className="text-[#0F172A]">{review.communicationRating}/5</strong>
                        </span>
                      ) : null}
                      {review.professionalismRating ? (
                        <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[#334155]">
                          Professionalism: <strong className="text-[#0F172A]">{review.professionalismRating}/5</strong>
                        </span>
                      ) : null}
                      {review.listeningRating ? (
                        <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[#334155]">
                          Listening: <strong className="text-[#0F172A]">{review.listeningRating}/5</strong>
                        </span>
                      ) : null}
                      {review.experienceRating ? (
                        <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[#334155]">
                          Experience: <strong className="text-[#0F172A]">{review.experienceRating}/5</strong>
                        </span>
                      ) : null}
                      {review.wouldRecommend !== null ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                            review.wouldRecommend
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border border-red-200 bg-red-50 text-red-700"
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
                  )}

                  {/* Doctor Reply Section */}
                  <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                    {review.doctorReply ? (
                      <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-3.5 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#E11D48]">
                            <MessageSquareReply className="h-3.5 w-3.5" />
                            Your Response
                          </span>
                          <div className="flex items-center gap-3">
                            {review.doctorRepliedAt ? (
                              <span className="text-[#64748B]">
                                Replied {formatDate(review.doctorRepliedAt)}
                              </span>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openReplyModal(review)}
                              className="inline-flex items-center gap-1 font-semibold text-[#0F172A] hover:text-[#F43F5E]"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit Reply</span>
                            </button>
                          </div>
                        </div>
                        <p className="leading-5 text-[#334155] whitespace-pre-line">{review.doctorReply}</p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => openReplyModal(review)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2 text-xs font-semibold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                        >
                          <MessageSquareReply className="h-3.5 w-3.5" />
                          <span>Reply to Review</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationControls
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            pageCount={pagination.pageCount}
            itemLabel="reviews"
            loading={loading}
            onPageChange={(nextPage) => void fetchReviews(applied, nextPage, pageSize)}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              void fetchReviews(applied, 1, nextSize);
            }}
          />
        </>
      )}

      {/* Centered Reply Modal */}
      {replyModalReview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reply-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !replySubmitting) {
              setReplyModalReview(null);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 id="reply-modal-title" className="text-base font-bold text-[#0F172A]">
                  {replyModalReview.doctorReply ? "Edit Your Response" : "Reply to Patient Review"}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Your response will be visible to {replyModalReview.author.name} and notified to them.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !replySubmitting && setReplyModalReview(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Review Preview */}
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0F172A]">{replyModalReview.author.name}</span>
                <StarRow rating={replyModalReview.rating} size="sm" />
              </div>
              <p className="line-clamp-3 leading-5 text-[#334155]">{replyModalReview.comment}</p>
              <p className="text-[11px] text-[#64748B]">
                {replyModalReview.booking ? formatMode(replyModalReview.booking.mode) : "Consultation"} ·{" "}
                {formatDateTime(replyModalReview.createdAt)}
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmitReply(e)} className="mt-4 space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="doctor-reply-textarea" className="text-xs font-semibold text-[#0F172A]">
                    Your Response
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      replyText.trim().length > 1000 ? "text-red-600" : "text-[#64748B]"
                    }`}
                  >
                    {replyText.trim().length} / 1000
                  </span>
                </div>
                <textarea
                  id="doctor-reply-textarea"
                  rows={4}
                  value={replyText}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    setReplyError(null);
                  }}
                  placeholder="Write a warm, professional response thanking the patient or addressing their feedback (min 5 characters)…"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:outline-none"
                />
                {replyError ? (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{replyError}</span>
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReplyModalReview(null)}
                  disabled={replySubmitting}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replySubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E11D48] disabled:opacity-60"
                >
                  {replySubmitting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>
                    {replySubmitting
                      ? "Saving..."
                      : replyModalReview.doctorReply
                        ? "Update Reply"
                        : "Submit Reply"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
