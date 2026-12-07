"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Eye, MessageSquareReply, Search, Star, X } from "lucide-react";
import { initials, modeLabel } from "@/components/doctors/ui";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { ReviewForm } from "@/components/forms/review-form";

export type SubmittedReviewRow = {
  id: string;
  bookingId: string | null;
  module: string;
  rating: number;
  title: string | null;
  comment: string;
  doctorReply: string | null;
  doctorRepliedAt: string | null;
  createdAt: string;
  providerName: string;
  specialization: string;
  avatarFileId: string | null;
  mode: string | null;
  appointmentStartsAt: string | null;
};

export type PendingReviewRow = {
  bookingId: string;
  doctorName: string;
  specialization: string;
  avatarFileId: string | null;
  mode: string | null;
  startsAt: string;
};

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function MemberReviewsView({
  initialSubmitted,
  initialPending,
  memberName,
}: {
  initialSubmitted: SubmittedReviewRow[];
  initialPending: PendingReviewRow[];
  memberName: string;
}) {
  const [tab, setTab] = useState<"submitted" | "pending">(
    initialPending.length > 0 && initialSubmitted.length === 0 ? "pending" : "submitted",
  );
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [reviewTarget, setReviewTarget] = useState<PendingReviewRow | null>(null);
  const [viewTarget, setViewTarget] = useState<SubmittedReviewRow | null>(null);

  const filteredSubmitted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialSubmitted.filter((r) => {
      if (ratingFilter && String(r.rating) !== ratingFilter) return false;
      if (!q) return true;
      return (
        r.providerName.toLowerCase().includes(q) ||
        r.specialization.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.title || "").toLowerCase().includes(q)
      );
    });
  }, [initialSubmitted, search, ratingFilter]);

  const filteredPending = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPending.filter((p) => {
      if (!q) return true;
      return (
        p.doctorName.toLowerCase().includes(q) ||
        p.specialization.toLowerCase().includes(q) ||
        p.bookingId.toLowerCase().includes(q)
      );
    });
  }, [initialPending, search]);

  const activeList = tab === "submitted" ? filteredSubmitted : filteredPending;
  const pageCount = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedSubmitted = filteredSubmitted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const pagedPending = filteredPending.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <section className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Header */}
      <div className="rounded-2xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-6 shadow-xs">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F43F5E]">
          Feedback History
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">My Reviews</h1>
        <p className="mt-1 text-sm text-[#334155]">
          Review your completed consultations and track feedback you have shared with doctors.
        </p>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("submitted");
              setPage(1);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === "submitted"
                ? "bg-[#F43F5E] text-white"
                : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#FFF1F2]"
            }`}
          >
            <span>Submitted Reviews</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
              {initialSubmitted.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("pending");
              setPage(1);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === "pending"
                ? "bg-[#F43F5E] text-white"
                : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#FFF1F2]"
            }`}
          >
            <span>Pending Reviews</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
              {initialPending.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search doctor or review…"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </div>
          {tab === "submitted" ? (
            <select
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by rating"
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          ) : null}
        </div>
      </div>

      {/* Content */}
      {tab === "pending" ? (
        pagedPending.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
            <p className="font-semibold text-[#0F172A]">No pending reviews</p>
            <p className="mt-1 text-xs">
              Completed consultations awaiting your feedback will appear here.
            </p>
            <Link
              href="/doctors/myAppointments"
              className="mt-4 inline-flex rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              View My Appointments
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {pagedPending.map((item) => (
              <article
                key={item.bookingId}
                className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5">
                  {item.avatarFileId ? (
                    <img
                      src={`/api/files/${item.avatarFileId}`}
                      alt={item.doctorName}
                      className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                    />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#0F172A] text-xs font-bold text-white">
                      {initials(item.doctorName)}
                    </span>
                  )}
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">{item.doctorName}</h2>
                    <p className="text-xs font-semibold text-[#F43F5E]">{item.specialization}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                      <Calendar className="h-3 w-3" />
                      <span>
                        {modeLabel(item.mode)} · {formatDate(item.startsAt)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewTarget(item)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E11D48]"
                >
                  <Star className="h-3.5 w-3.5" />
                  <span>Write a Review</span>
                </button>
              </article>
            ))}
          </div>
        )
      ) : pagedSubmitted.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
          <p className="font-semibold text-[#0F172A]">No submitted reviews found</p>
          <p className="mt-1 text-xs">
            Reviews can be submitted after a consultation is marked completed.
          </p>
          <Link
            href="/doctors/myAppointments?tab=completed"
            className="mt-4 inline-flex rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#E11D48]"
          >
            View Completed Appointments
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {pagedSubmitted.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-3 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {review.avatarFileId ? (
                    <img
                      src={`/api/files/${review.avatarFileId}`}
                      alt={review.providerName}
                      className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                    />
                  ) : (
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#0F172A] text-xs font-bold text-white">
                      {initials(review.providerName)}
                    </span>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[#0F172A]">{review.providerName}</p>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Published
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {review.specialization}
                      {review.mode ? ` · ${modeLabel(review.mode)}` : ""}
                      {review.appointmentStartsAt ? ` · ${formatDate(review.appointmentStartsAt)}` : ""}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{review.rating} / 5</span>
                  </span>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Submitted {formatDate(review.createdAt)}
                  </p>
                </div>
              </div>

              {review.title ? <p className="font-semibold text-[#0F172A]">{review.title}</p> : null}
              <p className="text-[#334155] leading-6 [overflow-wrap:anywhere]">{review.comment}</p>

              {review.doctorReply ? (
                <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-bold text-[#E11D48]">
                      <MessageSquareReply className="h-3.5 w-3.5" />
                      {review.module === "LAWYERS" ? "Advocate’s Reply" : "Doctor’s Reply"}
                    </span>
                    {review.doctorRepliedAt ? (
                      <span className="text-[#64748B]">{formatDate(review.doctorRepliedAt)}</span>
                    ) : null}
                  </div>
                  <p className="text-[#334155] leading-relaxed">{review.doctorReply}</p>
                </div>
              ) : null}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewTarget(review)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View Review</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {activeList.length > 0 ? (
        <PaginationControls
          page={safePage}
          pageSize={pageSize}
          total={activeList.length}
          pageCount={pageCount}
          itemLabel={tab === "submitted" ? "reviews" : "pending reviews"}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      ) : null}

      {/* Write a Review Modal */}
      {reviewTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-[#0F172A]">
                Review Consultation with {reviewTarget.doctorName}
              </h2>
              <button
                type="button"
                aria-label="Close review modal"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ReviewForm
              bookingId={reviewTarget.bookingId}
              doctorName={reviewTarget.doctorName}
              doctorSpecialization={reviewTarget.specialization}
              doctorAvatarFileId={reviewTarget.avatarFileId}
              consultationDate={formatDate(reviewTarget.startsAt)}
              consultationMode={reviewTarget.mode}
              patientName={memberName}
              defaultExpanded
              onCancel={() => setReviewTarget(null)}
            />
          </div>
        </div>
      ) : null}

      {/* View Review Modal */}
      {viewTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewTarget(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">{viewTarget.providerName}</h2>
                <p className="text-xs text-[#64748B]">
                  {viewTarget.specialization} · {modeLabel(viewTarget.mode)} ·{" "}
                  {formatDate(viewTarget.appointmentStartsAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{viewTarget.rating} / 5</span>
              </span>
              <span className="text-xs text-[#64748B]">Submitted {formatDate(viewTarget.createdAt)}</span>
            </div>
            {viewTarget.title ? (
              <p className="text-sm font-bold text-[#0F172A]">{viewTarget.title}</p>
            ) : null}
            <p className="text-sm leading-6 text-[#334155] [overflow-wrap:anywhere]">
              {viewTarget.comment}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
