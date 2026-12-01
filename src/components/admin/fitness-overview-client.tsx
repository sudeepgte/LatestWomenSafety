"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldAlert,
  Dumbbell,
  CalendarCheck,
  Award,
  Layers,
  ArrowUpRight,
  TrendingUp,
  FileCheck2,
  Calendar,
  RefreshCw,
  Wallet,
  Building,
  UserCheck,
  ChevronRight,
  Sparkles,
  Search,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { mergeTrainerProfile } from "@/lib/fitness-profile";
import type { getFitnessAdminDashboardData } from "@/server/services/fitness-admin-service";

type FitnessAdminDashboardData = Awaited<ReturnType<typeof getFitnessAdminDashboardData>>;

interface FitnessOverviewProps {
  initialData: FitnessAdminDashboardData;
  currentRange: string;
}

export function FitnessAdminOverviewClient({ initialData, currentRange }: FitnessOverviewProps) {
  const [data, setData] = useState(initialData);
  const [range, setRange] = useState(currentRange);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const kpis = data.kpis;
  const financials = data.financials;
  const distribution = data.distribution;
  const attentionItems = data.attentionItems || [];
  const recentApps = data.recentApplications || [];
  const activity = data.activity || [];
  const upcomingSessions = data.upcomingSchedule?.sessions || [];
  const upcomingClasses = data.upcomingSchedule?.classes || [];

  async function handleRefresh(selectedRange: string = range) {
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/fitness/admin/overview?range=${selectedRange}`);
      if (res.ok) {
        const nextData = await res.json();
        setData(nextData);
        setRange(selectedRange);
      }
    } catch (err) {
      console.error("Failed to refresh admin overview:", err);
    } finally {
      setIsRefreshing(false);
    }
  }

  // Calculate total in distribution for donut percentage
  const totalInDistribution = distribution.reduce((acc: number, d) => acc + d.count, 0);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Range Controls */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Link href="/admin/dashboard" className="hover:text-[var(--primary-button)] transition-colors">
                Admin Console
              </Link>
              <span>/</span>
              <span className="text-[var(--navy)]">Fitness & Wellness</span>
              <span>/</span>
              <span className="text-[var(--primary-button)]">Overview</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-[var(--navy)] sm:text-3xl">
              Fitness & Wellness Overview
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Comprehensive operational performance, trainer verification queues, financial health & live scheduling.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-xs font-semibold text-slate-600">
              {[
                { key: "all", label: "All Time" },
                { key: "today", label: "Today" },
                { key: "7d", label: "Last 7 Days" },
                { key: "30d", label: "Last 30 Days" },
                { key: "month", label: "This Month" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleRefresh(tab.key)}
                  className={`rounded-lg px-2.5 py-1.5 transition-all ${
                    range === tab.key
                      ? "bg-white text-[var(--navy)] font-bold shadow-sm"
                      : "hover:text-[var(--navy)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleRefresh(range)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-50"
              title="Refresh Dashboard Data"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Attention Required Section (if any pending items exist) */}
      {attentionItems.length > 0 && (
        <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/80 to-amber-100/30 p-5">
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-amber-950">Action Required: Verifications Awaiting Review</h2>
                <p className="text-xs text-amber-800/80">
                  {attentionItems.length} trainer application(s) require immediate compliance or credential review.
                </p>
              </div>
            </div>
            <Link
              href="/admin/pending-trainers"
              className="text-xs font-bold text-amber-900 hover:text-amber-700 underline flex items-center gap-1"
            >
              Go to Pending Queue <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 pt-1">
            {attentionItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group flex items-start justify-between rounded-xl border border-amber-200/70 bg-white/90 p-3.5 transition hover:border-amber-300 hover:shadow-sm"
              >
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)] transition-colors">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{item.description}</p>
                  <p className="text-[10px] text-slate-400 font-medium">Submitted {formatWhen(item.createdAt)}</p>
                </div>
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-[var(--primary-button)] border border-rose-200 shrink-0">
                  Review
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 3. Core Enterprise KPI Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Key Verification & Operational Indicators
          </h2>
          <span className="text-xs text-slate-400">Database authoritative</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/admin/pending-trainers"
            className="group relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/20 to-amber-50/40 p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-amber-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Pending Review</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Clock className="h-4.5 w-4.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-black tracking-tight text-[var(--navy)]">{kpis.pendingTotal}</span>
              <span className="inline-flex items-center text-xs font-bold text-amber-700 group-hover:translate-x-0.5 transition-transform">
                Queue &rarr;
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Awaiting document verification</p>
          </Link>

          <Link
            href="/admin/verified-trainers"
            className="group relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/20 to-emerald-50/40 p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-emerald-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Approved Trainers</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-4.5 w-4.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-black tracking-tight text-[var(--navy)]">{kpis.approvedTotal}</span>
              <span className="inline-flex items-center text-xs font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                View &rarr;
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Live & active in marketplace</p>
          </Link>

          <Link
            href="/admin/changes-requested-trainers"
            className="group relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-br from-white via-blue-50/20 to-blue-50/40 p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-blue-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Changes Requested</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <AlertCircle className="h-4.5 w-4.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-black tracking-tight text-[var(--navy)]">{kpis.changesTotal}</span>
              <span className="inline-flex items-center text-xs font-bold text-blue-700 group-hover:translate-x-0.5 transition-transform">
                View &rarr;
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Returned to applicant for edit</p>
          </Link>

          <Link
            href="/admin/rejected-trainers"
            className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/50 p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Rejected / Suspended</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <XCircle className="h-4.5 w-4.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-3xl font-black tracking-tight text-[var(--navy)]">
                {kpis.rejectedTotal + kpis.suspendedTotal}
              </span>
              <span className="inline-flex items-center text-xs font-bold text-slate-600 group-hover:translate-x-0.5 transition-transform">
                Archive &rarr;
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {kpis.rejectedTotal} Rejected · {kpis.suspendedTotal} Suspended
            </p>
          </Link>
        </div>
      </div>

      {/* 4. Financial & Analytics Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Financial Performance Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-[var(--primary-button)]">
                <Wallet className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--navy)]">Fitness Financial Performance</h3>
                <p className="text-xs text-slate-500">
                  Payments, platform commissions and trainer settlement liabilities
                </p>
              </div>
            </div>
            <Link
              href="/admin/fitness-transactions"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-0.5"
            >
              Transactions <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Gross Processed</p>
              <p className="mt-1.5 text-xl font-black text-[var(--navy)]">{financials.grossFormatted}</p>
              <p className="mt-1 text-[10px] text-slate-400 font-medium">{financials.paidCount} paid orders</p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Platform Commission</p>
              <p className="mt-1.5 text-xl font-black text-emerald-700">{financials.commissionFormatted}</p>
              <p className="mt-1 text-[10px] text-slate-400 font-medium">Standard 10% rate</p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Trainer Net Payable</p>
              <p className="mt-1.5 text-xl font-black text-[var(--primary-button)]">{financials.netTrainerFormatted}</p>
              <p className="mt-1 text-[10px] text-slate-400 font-medium">Recorded earnings</p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Total Refunds</p>
              <p className="mt-1.5 text-xl font-black text-rose-700">{financials.refundFormatted}</p>
              <p className="mt-1 text-[10px] text-slate-400 font-medium">{financials.refundCount} processed</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-4 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-slate-400 shrink-0" />
              <span>Financial settlements are calculated on completed sessions only. Sandbox records are tracked separately.</span>
            </div>
            <Link
              href="/admin/fitness-packages"
              className="font-bold text-[var(--navy)] hover:text-[var(--primary-button)] shrink-0"
            >
              Manage Packages &rarr;
            </Link>
          </div>
        </div>

        {/* Verification Status Distribution (Donut Breakdown) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-[var(--navy)]">Application Pipeline</h3>
            <span className="text-xs font-semibold text-slate-500">{kpis.trainersTotal} Total Trainers</span>
          </div>

          <div className="mt-5 space-y-3">
            {distribution.map((item) => {
              const pct = totalInDistribution > 0 ? Math.round((item.count / totalInDistribution) * 100) : 0;
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-600 flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.status}
                    </span>
                    <span className="text-[var(--navy)] font-bold">
                      {item.count} <span className="text-slate-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Active Memberships:</span>
            <span className="font-bold text-[var(--navy)]">{kpis.activeMemberships} active</span>
          </div>
        </div>
      </div>

      {/* 5. Operations Oversight Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Operations & Live Scheduling
          </h2>
          <span className="text-xs text-slate-400">Real-time status</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/admin/fitness-bookings"
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Active Bookings</span>
              <CalendarCheck className="h-4.5 w-4.5 text-rose-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{kpis.activeBookings}</p>
            <p className="mt-1 text-[11px] text-slate-500">Pending or confirmed</p>
          </Link>

          <Link
            href="/admin/fitness-sessions"
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Coaching Sessions</span>
              <Dumbbell className="h-4.5 w-4.5 text-blue-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{kpis.upcomingSessionsCount}</p>
            <p className="mt-1 text-[11px] text-slate-500">Upcoming 1-on-1 slots</p>
          </Link>

          <Link
            href="/admin/fitness-classes"
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Group Classes</span>
              <Users className="h-4.5 w-4.5 text-purple-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{kpis.scheduledClassesCount}</p>
            <p className="mt-1 text-[11px] text-slate-500">Scheduled studios & batches</p>
          </Link>

          <Link
            href="/admin/fitness-attendance"
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Attendance Marks</span>
              <Award className="h-4.5 w-4.5 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-black text-[var(--navy)]">{kpis.attendanceCount}</p>
            <p className="mt-1 text-[11px] text-slate-500">Oversight audit logs</p>
          </Link>
        </div>
      </div>

      {/* 6. Recent Applications & Live Schedule Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Applications Table */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)] lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--navy)]">Recent Trainer Applications</h3>
              <p className="text-xs text-slate-500">Latest coach registrations and onboarding profiles</p>
            </div>
            <Link
              href="/admin/pending-trainers"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-0.5"
            >
              View All <ChevronRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold">
                  <th className="pb-3 font-semibold">Applicant</th>
                  <th className="pb-3 font-semibold">Specialization</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Submitted</th>
                  <th className="pb-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApps.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No trainer applications recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentApps.map((req) => {
                    const prof = req.user.trainerProfile;
                    const pData = prof?.professionalData ? mergeTrainerProfile(prof.professionalData) : null;
                    const initials = (req.user.name || "T")
                      .split(" ")
                      .map((n: string) => n[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase();

                    return (
                      <tr key={req.id} className="group hover:bg-slate-50/60 transition-colors">
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-bold text-[var(--navy)] text-xs border border-slate-200">
                              {initials}
                            </span>
                            <div>
                              <p className="font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)] transition-colors">
                                {req.user.name}
                              </p>
                              <p className="text-[11px] text-slate-400">{req.user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <p className="font-semibold text-slate-700">
                            {pData?.categories?.primary || prof?.specializations || "General Fitness"}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {pData?.identity?.experienceYears || prof?.experienceYears || 0} yrs experience
                          </p>
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              req.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : req.status === "PENDING_REVIEW"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : req.status === "CHANGES_REQUESTED"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : req.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            {req.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 text-slate-400">{formatWhen(req.updatedAt)}</td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/admin/trainer-application/${req.userId}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--navy)] shadow-sm hover:border-slate-300 hover:text-[var(--primary-button)] transition"
                          >
                            Review &rarr;
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit Activity Timeline */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-[var(--navy)]">Recent Fitness Activity</h3>
            <span className="text-[11px] text-slate-400">Audit logs</span>
          </div>

          <div className="mt-4 space-y-4">
            {activity.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No fitness events logged yet.</p>
            ) : (
              activity.map((item, idx: number) => (
                <div key={item.id} className="relative flex items-start gap-3 text-xs">
                  {idx !== activity.length - 1 && (
                    <span className="absolute left-3.5 top-6 h-full w-0.5 bg-slate-100" />
                  )}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-[var(--primary-button)] border border-rose-100">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-bold text-[var(--navy)]">{item.action}</p>
                    <p className="text-[11px] text-slate-500">
                      By <span className="font-medium text-slate-700">{item.actorName}</span>
                    </p>
                    <p className="text-[10px] text-slate-400">{formatWhen(item.createdAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
