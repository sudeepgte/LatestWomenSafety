"use client";

import { useState } from "react";
import { CalendarCheck, CheckCircle2, Search, Star, ThumbsUp } from "lucide-react";
import { formatWhen } from "@/lib/time";
import { GlowAdminHeader, GlowEmptyState, GlowKpiCard } from "@/components/admin/glow/glow-admin-shared";
import type { glowAdminReviews } from "@/server/services/glow-admin-service";

type ReviewsData = Awaited<ReturnType<typeof glowAdminReviews>>;

export function GlowReviewsClient({ data }: { data: ReviewsData }) {
  const [q, setQ] = useState("");
  const [ratingFilter, setRatingFilter] = useState<number>(0);

  const filtered = data.items.filter((r) => {
    if (ratingFilter && r.rating !== ratingFilter) return false;
    if (q && !`${r.member} ${r.provider} ${r.comment || ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const maxDist = Math.max(1, ...data.distribution.map((d) => d.count));

  return (
    <div className="space-y-6">
      <GlowAdminHeader
        section="Reviews"
        title="Reputation & Reviews Oversight"
        description="Monitor verified member feedback across approved Glow Space salons and independent stylists."
      />

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <GlowKpiCard label="Total Reviews" value={data.summary.total} icon={<Star className="h-4 w-4" />} accent="rose" />
        <GlowKpiCard
          label="Average Rating"
          value={data.summary.avgRating !== null ? `${data.summary.avgRating} / 5` : "Unavailable"}
          hint={data.summary.avgRating !== null ? "Across verified reviews" : "Awaiting first review"}
          icon={<Star className="h-4 w-4" />}
          accent="amber"
        />
        <GlowKpiCard label="Verified Bookings" value={data.summary.verifiedCount} icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <GlowKpiCard label="Positive (4★–5★)" value={data.summary.positiveCount} icon={<ThumbsUp className="h-4 w-4" />} accent="blue" />
      </div>

      {/* Rating Distribution + Filter Toolbar */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs space-y-2.5">
          <p className="text-xs font-extrabold tracking-wider text-[#64748b] uppercase">Rating Distribution</p>
          {data.distribution.map((d) => {
            const pct = data.summary.total ? Math.round((d.count / maxDist) * 100) : 0;
            return (
              <button
                key={d.stars}
                type="button"
                onClick={() => setRatingFilter(ratingFilter === d.stars ? 0 : d.stars)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1 text-xs transition ${
                  ratingFilter === d.stars ? "bg-[#fff1f2] font-bold text-[#e11d48]" : "hover:bg-slate-50"
                }`}
              >
                <span className="w-10 text-left font-bold">{d.stars} ★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 text-right font-bold text-[#0f172a]">{d.count}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs lg:col-span-2 space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-[1fr_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search customer, studio, or review text..."
                className="has-left-icon h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] pr-3 text-xs text-[#0f172a]"
              />
            </div>
            <select
              aria-label="Filter by star rating"
              value={ratingFilter}
              onChange={(e) => setRatingFilter(Number(e.target.value))}
              className="h-[38px] w-full rounded-xl border border-[#e2e8f0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
            >
              <option value={0}>All Ratings</option>
              <option value={5}>5 Stars</option>
              <option value={4}>4 Stars</option>
              <option value={3}>3 Stars</option>
              <option value={2}>2 Stars</option>
              <option value={1}>1 Star</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <GlowEmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title={data.summary.total === 0 ? "No customer reviews yet" : "No reviews match your filter"}
              description="Eligible member reviews appear automatically after Glow Space appointments are completed and rated."
              actionLabel="View Appointments"
              actionHref="/admin/glow-appointments"
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-black text-[#0f172a]">{rev.provider}</span>
                      <span className="mx-1.5 text-[#94a3b8]">·</span>
                      <span className="text-[#475569]">by {rev.member}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {rev.bookingId ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Verified Booking
                        </span>
                      ) : null}
                      <span className="font-black text-amber-600">{"★".repeat(rev.rating)} ({rev.rating}.0)</span>
                    </div>
                  </div>
                  <p className="mt-2 text-[#334155]">{rev.comment || "Customer submitted a star rating without written feedback."}</p>
                  <p className="mt-1.5 text-[11px] text-[#64748b]">{formatWhen(rev.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
