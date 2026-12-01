"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Filter,
  MessageSquare,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  assertDoctorReviewsPayload,
  describeConsultationMode,
  type DoctorReviewRow,
  type DoctorReviewsPayload,
} from "@/lib/doctor-admin";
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
import { DoctorEmptyState } from "@/components/admin/doctors/doctor-shared-ui";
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

export function DoctorReviewsClient({
  initialData,
}: {
  initialData: DoctorReviewsPayload;
}) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DoctorReviewsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [ratingFilter, setRatingFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(initialData.pagination.page);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [selectedReview, setSelectedReview] = useState<DoctorReviewRow | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadReviews(overrides?: Partial<{
    page: number;
    pageSize: number;
    q: string;
    rating: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
  }>) {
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
    setSyncError(null);
    try {
      const raw = await api<DoctorReviewsPayload>(`/api/admin/doctors/reviews?${sp.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== seqRef.current) return;
      const validated = assertDoctorReviewsPayload(raw);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load patient reviews.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  function handleReset() {
    setQ("");
    setRatingFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
    void loadReviews({ page: 1, q: "", rating: "ALL", dateFrom: "", dateTo: "", sort: "newest" });
  }

  const s = data.summary;
  const hasFilters = Boolean(q.trim() || ratingFilter !== "ALL" || dateFrom || dateTo);

  return (
    <div className="space-y-5 pb-12">
      <AdminOpsHeader
        section="Women Doctors"
        pageTitle="Reviews"
        title="Patient Feedback & Quality Oversight"
        subtitle="Immutable patient ratings and consultation feedback across verified Doctors. Negative feedback is preserved transparently."
        actions={<RefreshActionButton loading={loading} onClick={() => void loadReviews()} />}
      />

      {/* Rating Summary KPIs + 5-1 Star Distribution */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-3.5 sm:grid-cols-2">
          <AdminKpiCard
            label="Total Reviews"
            value={s.totalReviews}
            subtext={`${s.realCount} patient · ${s.demoCount} demo`}
            icon={MessageSquare}
            accent="navy"
          />
          <AdminKpiCard
            label="Average Rating"
            value={s.averageRating !== null ? `${s.averageRating} / 5` : "No reviews yet"}
            subtext={s.averageRating !== null ? "Computed from verified ratings" : "Awaiting first review"}
            icon={Star}
            accent="amber"
          />
          <AdminKpiCard
            label="Five-Star Reviews"
            value={s.fiveStarCount}
            subtext="Highest patient satisfaction"
            icon={Award}
            accent="emerald"
          />
          <AdminKpiCard
            label="Low-Rated Reviews (1–2★)"
            value={s.lowRatedCount}
            subtext="Preserved for quality auditing"
            icon={AlertTriangle}
            accent="rose"
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-black text-[var(--navy)]">Star Rating Distribution</h2>
            <p className="text-xs text-slate-500">
              {s.totalReviews === 0
                ? "No patient reviews recorded yet."
                : `Breakdown across all ${s.totalReviews} Doctor review(s).`}
            </p>
          </div>
          <div className="mt-4 space-y-2.5">
            {data.distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="w-10 font-bold text-[var(--navy)] tabular-nums shrink-0">{row.stars} ★</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      row.stars >= 4 ? "bg-emerald-500" : row.stars === 3 ? "bg-amber-400" : "bg-rose-500"
                    }`}
                    style={{ width: `${row.count > 0 ? Math.max(6, row.percent) : 0}%` }}
                  />
                </div>
                <span className="w-16 text-right font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                  {row.count} ({row.percent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <StaleDataAlert error={syncError} onRetry={() => void loadReviews()} onDismiss={() => setSyncError(null)} />

      {/* Search & Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadReviews({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Search Doctor or Feedback Text
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Doctor name, reviewer name, comment keywords..."
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Rating Filter</label>
            <select
              aria-label="Rating Filter"
              value={ratingFilter}
              onChange={(e) => {
                const next = e.target.value;
                setRatingFilter(next);
                void loadReviews({ page: 1, rating: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Star Ratings</option>
              <option value="5">5 Stars Only</option>
              <option value="4">4 Stars Only</option>
              <option value="3">3 Stars Only</option>
              <option value="2">2 Stars Only</option>
              <option value="1">1 Star Only</option>
              <option value="LOW">Low Rated (1–2 Stars)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">From Date</label>
            <input
              type="date"
              aria-label="Review From Date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-[var(--navy)]"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sort Order</label>
            <select
              aria-label="Reviews Sort Order"
              value={sort}
              onChange={(e) => {
                const next = e.target.value;
                setSort(next);
                void loadReviews({ page: 1, sort: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase text-slate-500">To Date:</span>
              <input
                type="date"
                aria-label="Review To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-auto min-h-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)]"
            >
              <Filter className="h-3.5 w-3.5" /> Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Reviews List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <DoctorEmptyState
              title={hasFilters ? "No matching reviews found" : "No Doctor reviews yet"}
              description={
                hasFilters
                  ? "Adjust your star rating, date range, or search filters."
                  : "Verified patient reviews after completed consultations will appear here cleanly."
              }
              icon={hasFilters ? "search" : "sparkles"}
              primaryAction={hasFilters ? { label: "Reset Filters", onClick: handleReset } : undefined}
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.items.map((rev) => {
              const isExpanded = Boolean(expandedIds[rev.id]);
              const longText = rev.comment.length > 180;
              return (
                <article key={rev.id} className="p-5 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StarRow rating={rev.rating} />
                        <span className="font-mono text-xs font-black text-[var(--navy)]">{rev.rating}.0</span>
                        <span className="font-bold text-sm text-[var(--navy)]">{rev.doctorName}</span>
                        <span className="text-xs text-slate-500">· {rev.specialization}</span>
                        {rev.isDemo ? <TonePill label="Demo Review" tone="neutral" /> : null}
                      </div>
                      {rev.title ? <p className="text-xs font-bold text-slate-800">{rev.title}</p> : null}
                      <p className={`text-xs leading-relaxed text-slate-700 ${!isExpanded && longText ? "line-clamp-2" : ""}`}>
                        {rev.comment}
                      </p>
                      {longText ? (
                        <button
                          type="button"
                          onClick={() => setExpandedIds((prev) => ({ ...prev, [rev.id]: !prev[rev.id] }))}
                          className="text-[11px] font-bold text-[var(--primary-button)] hover:underline"
                        >
                          {isExpanded ? "Show less" : "Read full review"}
                        </button>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                        <span>
                          Reviewer: <strong className="text-slate-700">{rev.authorName}</strong>
                        </span>
                        <span>Submitted: {formatWhen(rev.createdAt)}</span>
                        {rev.booking ? (
                          <span>
                            Appointment: <strong className="font-mono">{rev.booking.referenceCode}</strong> (
                            {describeConsultationMode(rev.booking.mode)})
                          </span>
                        ) : null}
                        {rev.doctorReply ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Doctor Replied
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedReview(rev)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50 self-start"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <AdminPaginationBar
          page={data.pagination.page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.total}
          pageCount={data.pagination.pageCount}
          loading={loading}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            void loadReviews({ page: nextPage });
          }}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
            void loadReviews({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Review Details Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedReview)}
        onClose={() => setSelectedReview(null)}
        title={selectedReview ? `Review for ${selectedReview.doctorName}` : "Review Details"}
        subtitle={selectedReview ? `${selectedReview.authorName} · ${formatWhen(selectedReview.createdAt)}` : undefined}
      >
        {selectedReview ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <StarRow rating={selectedReview.rating} />
                {selectedReview.isDemo ? <TonePill label="Demo Review" tone="neutral" /> : null}
              </div>
              {selectedReview.title ? <p className="text-sm font-bold text-[var(--navy)]">{selectedReview.title}</p> : null}
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">{selectedReview.comment}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="font-bold text-[var(--navy)]">Detailed Consultation Ratings</p>
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div><strong>Communication:</strong> {selectedReview.communicationRating ?? "—"}/5</div>
                <div><strong>Professionalism:</strong> {selectedReview.professionalismRating ?? "—"}/5</div>
                <div><strong>Listening:</strong> {selectedReview.listeningRating ?? "—"}/5</div>
                <div><strong>Overall Experience:</strong> {selectedReview.experienceRating ?? "—"}/5</div>
                <div className="col-span-2">
                  <strong>Would Recommend:</strong>{" "}
                  {selectedReview.wouldRecommend === null
                    ? "Not specified"
                    : selectedReview.wouldRecommend
                      ? "Yes"
                      : "No"}
                </div>
              </div>
            </div>

            {selectedReview.doctorReply ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
                <p className="font-bold text-emerald-900">Practitioner Response</p>
                <p className="text-emerald-950">{selectedReview.doctorReply}</p>
                {selectedReview.doctorRepliedAt ? (
                  <p className="text-[11px] text-emerald-700">Replied {formatWhen(selectedReview.doctorRepliedAt)}</p>
                ) : null}
              </div>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-600 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--navy)] shrink-0 mt-0.5" />
              <p>
                Patient reviews are read-only verified records tied to completed appointments. Administrators cannot alter ratings or suppress valid critical feedback.
              </p>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
