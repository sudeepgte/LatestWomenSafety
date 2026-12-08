"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Award, Eye, MessageSquare, RotateCcw, Search, Star } from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  assertLawyerReviewsPayload,
  type LawyerReviewRow,
  type LawyerReviewsPayload,
} from "@/lib/lawyer-admin";
import { formatWhen } from "@/lib/time";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import { LawyerEmptyState } from "@/components/admin/lawyers/lawyer-shared-ui";
import { useToasts } from "@/components/ui/toast";

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${n <= rating ? "fill-amber-400 text-amber-500" : "text-slate-200"}`}
        />
      ))}
    </div>
  );
}

export function LawyerReviewsClient({
  initialData,
}: {
  initialData: LawyerReviewsPayload;
}) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<LawyerReviewsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [ratingFilter, setRatingFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(initialData.pagination.page);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);
  const [selectedReview, setSelectedReview] = useState<LawyerReviewRow | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadReviews(
    overrides?: Partial<{
      page: number;
      pageSize: number;
      q: string;
      rating: string;
      dateFrom: string;
      dateTo: string;
      sort: string;
    }>,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    const sp = new URLSearchParams({
      page: String(overrides?.page ?? page),
      pageSize: String(overrides?.pageSize ?? pageSize),
      sort: overrides?.sort ?? sort,
    });
    const nextQ = overrides?.q ?? q;
    const nextRating = overrides?.rating ?? ratingFilter;
    const nextFrom = overrides?.dateFrom ?? dateFrom;
    const nextTo = overrides?.dateTo ?? dateTo;
    if (nextQ.trim()) sp.set("q", nextQ.trim());
    if (nextRating !== "ALL") sp.set("rating", nextRating);
    if (nextFrom) sp.set("dateFrom", nextFrom);
    if (nextTo) sp.set("dateTo", nextTo);

    setLoading(true);
    try {
      const next = await api<LawyerReviewsPayload>(`/api/admin/lawyers/reviews?${sp.toString()}`, {
        signal: controller.signal,
      });
      if (seq !== seqRef.current) return;
      const validated = assertLawyerReviewsPayload(next);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
      setSyncError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (seq !== seqRef.current) return;
      const message = err instanceof Error ? err.message : "Failed to load lawyer reviews.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message, status });
      pushToast(message, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  function resetFilters() {
    setQ("");
    setRatingFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
    void loadReviews({ page: 1, q: "", rating: "ALL", dateFrom: "", dateTo: "", sort: "newest" });
  }

  return (
    <div className="space-y-6">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle="Reviews"
        title="Lawyer Reviews & Ratings"
        subtitle="Monitor verified client ratings, advocate replies, and low-rating quality alerts across legal consultations."
        actions={
          <RefreshActionButton
            loading={loading}
            onClick={() => void loadReviews()}
          />
        }
      />

      <StaleDataAlert
        error={syncError}
        onRetry={() => void loadReviews()}
        onDismiss={() => setSyncError(null)}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label="Total Verified Reviews"
          value={data.summary.totalReviews}
          subtext={`${data.summary.realCount} live · ${data.summary.demoCount} demo`}
          icon={MessageSquare}
          accent="navy"
        />
        <AdminKpiCard
          label="Average Rating"
          value={data.summary.averageRating !== null ? `${data.summary.averageRating.toFixed(2)} / 5` : "—"}
          subtext="Across all legal consultations"
          icon={Star}
          accent="amber"
        />
        <AdminKpiCard
          label="5-Star Reviews"
          value={data.summary.fiveStarCount}
          subtext="Top client satisfaction"
          icon={Award}
          accent="emerald"
        />
        <AdminKpiCard
          label="Low Ratings (≤ 2★)"
          value={data.summary.lowRatedCount}
          subtext="Flagged for quality oversight"
          icon={AlertTriangle}
          accent={data.summary.lowRatedCount > 0 ? "rose" : "navy"}
        />
      </div>

      <div className="surface rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void loadReviews({ page: 1 });
            }}
            placeholder="Search advocate, client, or review text..."
            className="has-left-icon w-full rounded-xl border border-slate-200 py-2 pr-3 text-sm"
          />
        </div>
        <select
          value={ratingFilter}
          onChange={(e) => {
            setRatingFilter(e.target.value);
            void loadReviews({ page: 1, rating: e.target.value });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] w-auto"
        >
          <option value="ALL">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="LOW">Low Rated (1–2 Stars)</option>
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            void loadReviews({ page: 1, sort: e.target.value });
          }}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0F172A] w-auto"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest">Highest Rating</option>
          <option value="lowest">Lowest Rating</option>
        </select>
        <button
          type="button"
          onClick={() => void loadReviews({ page: 1 })}
          className="rounded-xl bg-[#E11D48] px-4 py-2 text-xs font-bold text-white hover:bg-[#BE123C]"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="surface rounded-2xl border border-slate-200/80 overflow-hidden">
        {data.items.length === 0 ? (
          <LawyerEmptyState
            title="No lawyer reviews yet"
            description="Client ratings and advocate replies will appear here after completed consultations."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {data.items.map((rev) => (
              <article key={rev.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <StarRow rating={rev.rating} />
                    <span className="text-xs font-bold text-[#0F172A]">{rev.lawyerName}</span>
                    <TonePill label={rev.practiceArea} tone="neutral" />
                    {rev.rating <= 2 ? <TonePill label="Low Rating" tone="error" /> : null}
                  </div>
                  {rev.title ? <p className="text-sm font-bold text-[#0F172A]">{rev.title}</p> : null}
                  <p className="text-xs leading-relaxed text-slate-700">{rev.comment}</p>
                  {rev.providerReply ? (
                    <div className="mt-2 rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2 text-xs text-slate-700">
                      <span className="font-semibold text-[#E11D48]">Advocate reply: </span>
                      {rev.providerReply}
                    </div>
                  ) : null}
                  <p className="text-[11px] text-slate-500">
                    By {rev.authorName} · {formatWhen(rev.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReview(rev)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Details
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      <AdminPaginationBar
        page={data.pagination.page}
        pageCount={data.pagination.pageCount}
        total={data.pagination.total}
        pageSize={data.pagination.pageSize}
        onPageChange={(nextPage) => void loadReviews({ page: nextPage })}
        onPageSizeChange={(nextSize) => void loadReviews({ page: 1, pageSize: nextSize })}
      />

      <AdminDetailDrawer
        open={Boolean(selectedReview)}
        onClose={() => setSelectedReview(null)}
        title={selectedReview ? `Review for ${selectedReview.lawyerName}` : ""}
        subtitle={selectedReview ? `${selectedReview.practiceArea} · ${selectedReview.rating}/5 Stars` : undefined}
      >
        {selectedReview ? (
          <div className="space-y-4 text-xs">
            <StarRow rating={selectedReview.rating} />
            {selectedReview.title ? (
              <p className="text-sm font-bold text-[#0F172A]">{selectedReview.title}</p>
            ) : null}
            <p className="leading-relaxed text-slate-700">{selectedReview.comment}</p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p>
                <strong>Client:</strong> {selectedReview.authorName}
              </p>
              <p>
                <strong>Mode:</strong> {selectedReview.consultationMode || "—"}
              </p>
              <p>
                <strong>Booking ID:</strong> <span className="font-mono">{selectedReview.bookingId}</span>
              </p>
              <p>
                <strong>Submitted:</strong> {formatWhen(selectedReview.createdAt)}
              </p>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
