"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  TrendingUp,
  Clock,
  Calendar,
  CalendarDays,
  Plus,
  Users,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  ShieldCheck,
  DollarSign,
  Package as PackageIcon,
  Activity,
  Star,
  Layers,
  Dumbbell,
  ArrowRight,
  ExternalLink,
  ChevronLeft,
  ChevronDown,
  RefreshCw,
  QrCode as QrIcon,
  Eye,
  Check,
  X,
  UserCheck,
  Award,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatePackageModal } from "@/components/fitness/create-package-modal";
import type { getTrainerStudioDashboard } from "@/server/services/fitness-trainer-dashboard-service";

type TrainerStudioDashboardData = Awaited<ReturnType<typeof getTrainerStudioDashboard>>;

interface TrainerStudioDashboardProps {
  initialData: TrainerStudioDashboardData;
  completionPercent?: number;
}

export function TrainerStudioDashboardView({ initialData, completionPercent = 100 }: TrainerStudioDashboardProps) {
  const [data, setData] = useState(initialData);
  const [earningsRange, setEarningsRange] = useState<"7D" | "30D" | "MONTH" | "ALL">("30D");
  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const push = useToasts((state) => state.push);

  const {
    trainer,
    metrics,
    bookingDistribution,
    pendingRequests,
    todaySchedule,
    upcomingSessions,
    packages,
    recentPurchases,
    attendance,
    clientProgress,
    reviews,
    recentBookings,
    readinessAlerts,
  } = data;

  // Time based greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // Real-time synchronization when availability is toggled in the header navbar
  useEffect(() => {
    function onAvailabilityChanged(e: Event) {
      const customEvent = e as CustomEvent<{ onlineActive: boolean }>;
      const nextActive = customEvent.detail?.onlineActive;
      setData((prev) => ({
        ...prev,
        trainer: { ...prev.trainer, onlineActive: nextActive },
        readinessAlerts: nextActive
          ? prev.readinessAlerts.filter((a) => a.id !== "availability_offline")
          : [
              {
                id: "availability_offline",
                title: "Coach Studio is currently Offline",
                description: "You are marked offline. Toggle to Active when you are ready to receive new session requests.",
                severity: "info",
                actionLabel: "Set Active",
                actionType: "toggle_online",
              },
              ...prev.readinessAlerts.filter((a) => a.id !== "availability_offline"),
            ],
      }));
    }
    window.addEventListener("trainer-availability-changed", onAvailabilityChanged);
    return () => window.removeEventListener("trainer-availability-changed", onAvailabilityChanged);
  }, []);

  // Quick Action: Accept or Reject Booking
  const handleBookingAction = (bookingId: string, action: "approve" | "reject") => {
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/bookings/${bookingId}`, {
          method: "POST",
          body: JSON.stringify({ action, reason: action === "reject" ? "Trainer schedule unavailable" : undefined }),
        });

        // Update local state smoothly
        setData((prev) => ({
          ...prev,
          pendingRequests: prev.pendingRequests.filter((b) => b.id !== bookingId),
          metrics: {
            ...prev.metrics,
            pendingRequests: Math.max(0, prev.metrics.pendingRequests - 1),
            activeBookings: action === "approve" ? prev.metrics.activeBookings + 1 : prev.metrics.activeBookings,
            activeMemberships: action === "approve" ? prev.metrics.activeMemberships + 1 : prev.metrics.activeMemberships,
          },
        }));

        push(`Booking successfully ${action === "approve" ? "approved & membership activated" : "rejected"}.`, "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to update booking action.", "err");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Readiness Alerts Banner (Only displayed if issues exist) */}
      {readinessAlerts && readinessAlerts.length > 0 && (
        <div className="space-y-2">
          {readinessAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 shadow-2xs ${
                alert.severity === "warning"
                  ? "border-amber-200 bg-amber-50/70 text-amber-900"
                  : "border-rose-200 bg-rose-50/70 text-rose-900"
              }`}
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-[var(--primary-button)]" />
                <div>
                  <h4 className="text-xs font-bold">{alert.title}</h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">{alert.description}</p>
                </div>
              </div>

              {alert.actionHref && (
                <Link
                  href={alert.actionHref}
                  className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-800 border border-slate-200 hover:bg-slate-50 transition shadow-2xs"
                >
                  {alert.actionLabel}
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 2. Welcome Banner Section */}
      <section className="relative overflow-hidden rounded-3xl border border-rose-200/90 bg-gradient-to-r from-rose-50/90 via-white to-rose-50/50 p-6 md:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {trainer.photoUrl ? (
              <img
                src={trainer.photoUrl}
                alt={trainer.name}
                className="h-20 w-20 md:h-24 md:w-24 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
              />
            ) : (
              <div className="grid h-20 w-20 md:h-24 md:w-24 place-items-center rounded-2xl bg-[var(--primary-button)] text-2xl md:text-3xl font-black text-white shadow-md shrink-0">
                {trainer.name.slice(0, 1)}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black tracking-widest text-[var(--primary-button)] uppercase">
                  COACH STUDIO
                </span>
                {trainer.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="h-3 w-3" />
                    Verified Coach
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    trainer.onlineActive
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      trainer.onlineActive ? "bg-emerald-600" : "bg-slate-400"
                    }`}
                  />
                  {trainer.onlineActive ? "Available for Bookings" : "Offline"}
                </span>
              </div>

              <h1 className="mt-1 text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                {greeting}, {trainer.name}
              </h1>

              <p className="mt-1 text-xs text-slate-500 max-w-xl leading-relaxed">
                {trainer.designation} with {trainer.experienceYears} years experience. Welcome to your commercial Fitness Coach Studio dashboard.
              </p>
            </div>
          </div>

          {/* Quick Primary Actions & Readiness in Banner */}
          <div className="flex flex-col items-start md:items-end gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setIsPackageModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] active:scale-95 transition"
              >
                <Plus className="h-4 w-4" />
                Create Package
              </button>

              <Link
                href="/fitness/trainer/sessions"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
              >
                <Calendar className="h-4 w-4 text-slate-500" />
                Schedule Session
              </Link>

              <Link
                href={`/fitness/trainer/${trainer.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition shadow-2xs"
                title="View Public Store Profile"
              >
                <span>View Public Store</span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
              </Link>
            </div>

            <div className="w-full md:w-72 rounded-xl border border-rose-200/80 bg-white/80 px-3.5 py-2 shadow-2xs">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-slate-600">Profile Readiness</span>
                <span className="font-bold text-slate-900">{completionPercent}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-rose-100">
                <div
                  className="h-full rounded-full bg-[var(--primary-button)] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, completionPercent))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Primary KPI Metric Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Earnings */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Net Trainer Share</span>
            <DollarSign className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 block truncate">
              {formatPaise(metrics.calculatedEarningsMinor)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5 truncate">
              Recorded platform net
            </span>
          </div>
          <Link href="/fitness/trainer/payments" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            View Ledger <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Pending Requests */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pending Requests</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-amber-600 block">
              {metrics.pendingRequests}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Requires your review
            </span>
          </div>
          <Link href="/fitness/trainer/bookings?status=PENDING" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            Manage Queue <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Active Bookings */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Bookings</span>
            <CalendarDays className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 block">
              {metrics.activeBookings}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Confirmed & in progress
            </span>
          </div>
          <Link href="/fitness/trainer/bookings" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            View All <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Active Memberships */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active Memberships</span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 block">
              {metrics.activeMemberships}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Enrolled clients with passes
            </span>
          </div>
          <Link href="/fitness/trainer/packages" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            Manage Passes <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Upcoming Sessions */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Upcoming Sessions</span>
            <Dumbbell className="h-4 w-4 text-[var(--primary-button)]" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 block">
              {metrics.upcomingSessionsCount}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Classes & scheduled slots
            </span>
          </div>
          <Link href="/fitness/trainer/sessions" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            Schedule View <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Client Rating */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Client Rating</span>
            <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-slate-900 block">
              {metrics.averageRating ? `${metrics.averageRating} / 5` : "No reviews"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {metrics.totalReviews} verified reviews
            </span>
          </div>
          <Link href="/fitness/trainer/reviews" className="mt-3 flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline">
            Read Reviews <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* 4. Earnings & Booking Distribution Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Earnings Overview */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Financial & Earnings Overview</h3>
                <p className="text-xs text-slate-500">
                  Calculated trainer share from captured member payments. (Not a settled bank payout).
                </p>
              </div>

              {/* Time Range Selector */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold text-slate-600">
                {(["7D", "30D", "MONTH", "ALL"] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setEarningsRange(range)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      earningsRange === range
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "hover:text-slate-900"
                    }`}
                  >
                    {range === "7D" ? "7 Days" : range === "30D" ? "30 Days" : range === "MONTH" ? "This Month" : "All Time"}
                  </button>
                ))}
              </div>
            </div>

            {/* Financial Stat Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
              <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Gross Inflow</span>
                <span className="text-base font-black text-slate-900 mt-0.5 block truncate">
                  {formatPaise(metrics.grossPaymentsMinor)}
                </span>
                <span className="text-[9px] text-slate-400">Total member payments</span>
              </div>

              <div className="rounded-2xl bg-rose-50/60 p-3 border border-rose-100">
                <span className="text-[10px] uppercase font-bold text-[var(--primary-button)] block">Platform Fee</span>
                <span className="text-base font-black text-slate-900 mt-0.5 block truncate">
                  {formatPaise(metrics.commissionMinor)}
                </span>
                <span className="text-[9px] text-slate-500">Service deduction (10%)</span>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Refunds</span>
                <span className="text-base font-black text-slate-900 mt-0.5 block truncate">
                  {formatPaise(metrics.refundsMinor)}
                </span>
                <span className="text-[9px] text-slate-400">Ledger refunds</span>
              </div>

              <div className="rounded-2xl bg-emerald-50/80 p-3 border border-emerald-100">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Net Trainer Share</span>
                <span className="text-base font-black text-emerald-800 mt-0.5 block truncate">
                  {formatPaise(metrics.calculatedEarningsMinor)}
                </span>
                <span className="text-[9px] text-emerald-600">Calculated earnings</span>
              </div>
            </div>

            {/* Visual Progress / Ratio Representation */}
            <div className="mt-5 space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
                <span>Trainer Payout Ratio</span>
                <span>
                  {metrics.grossPaymentsMinor > 0
                    ? `${Math.round((metrics.calculatedEarningsMinor / metrics.grossPaymentsMinor) * 100)}% retained`
                    : "0%"}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      metrics.grossPaymentsMinor > 0
                        ? Math.min(100, (metrics.calculatedEarningsMinor / metrics.grossPaymentsMinor) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Sandbox environment: transactions are recorded in the sandbox ledger.</span>
            <Link href="/fitness/trainer/payments" className="font-bold text-[var(--primary-button)] hover:underline flex items-center gap-1">
              View Detailed Ledger <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Booking Distribution */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Booking Distribution</h3>
            <p className="text-xs text-slate-500">Live breakdown of all client session statuses.</p>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span className="font-medium text-slate-700">Pending Review</span>
                </div>
                <span className="font-bold text-slate-900">{bookingDistribution.PENDING || 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <span className="font-medium text-slate-700">Confirmed</span>
                </div>
                <span className="font-bold text-slate-900">{bookingDistribution.CONFIRMED || 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  <span className="font-medium text-slate-700">In Progress</span>
                </div>
                <span className="font-bold text-slate-900">{bookingDistribution.IN_PROGRESS || 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                  <span className="font-medium text-slate-700">Completed</span>
                </div>
                <span className="font-bold text-slate-900">{bookingDistribution.COMPLETED || 0}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="font-medium text-slate-700">Cancelled / Rejected</span>
                </div>
                <span className="font-bold text-slate-900">
                  {(bookingDistribution.CANCELLED || 0) + (bookingDistribution.REJECTED || 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <Link
              href="/fitness/trainer/bookings"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              View All Bookings ({recentBookings.length})
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Prominent Pending Booking Requests Queue */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Pending Booking Requests</h3>
              {pendingRequests.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {pendingRequests.length} action required
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Paid membership package purchases and coaching session requests awaiting your acceptance.
            </p>
          </div>

          <Link href="/fitness/trainer/bookings?status=PENDING" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
            View Full Queue
          </Link>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500 mb-2" />
            <h4 className="text-xs font-bold text-slate-800">All caught up!</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              There are no pending package purchases or session requests requiring acceptance.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200/70 bg-amber-50/30 p-4 transition hover:bg-amber-50/50"
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-sm font-bold text-amber-900">
                    {req.memberName.slice(0, 1)}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{req.memberName}</h4>
                    <p className="text-[11px] text-slate-600">
                      {req.resourceType === "FITNESS_PACKAGE" ? "Package Enrolment" : req.resourceType} · {req.mode} · {formatPaise(req.amountMinor)}
                    </p>
                    <span className="text-[10px] text-slate-400">
                      Requested: {formatWhen(req.startsAt)} · Payment: {req.paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    onClick={() => handleBookingAction(req.id, "reject")}
                    disabled={isPending}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition"
                  >
                    Decline
                  </button>

                  <button
                    onClick={() => handleBookingAction(req.id, "approve")}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept Booking
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Today's Schedule & Upcoming Sessions */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">This Week&apos;s Schedule</h3>
                <p className="text-xs text-slate-500">Confirmed personal sessions, coaching slots, and group classes.</p>
              </div>
              <Link href="/fitness/trainer/sessions" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                Full Calendar
              </Link>
            </div>

            {todaySchedule.bookings.length === 0 && todaySchedule.classes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                No active training sessions scheduled for this week.
              </div>
            ) : (
              <div className="space-y-2.5">
                {todaySchedule.bookings.slice(0, 4).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs border border-slate-100">
                    <div>
                      <span className="font-bold text-slate-900 block">{b.memberName}</span>
                      <span className="text-[11px] text-slate-500">{b.title} · {b.mode}</span>
                    </div>
                    <span className="text-right text-[11px] font-semibold text-slate-700">
                      {formatWhen(b.time)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100">
            <Link href="/fitness/trainer/sessions" className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition">
              <Calendar className="h-3.5 w-3.5" />
              Schedule New Coaching Session
            </Link>
          </div>
        </div>

        {/* Packages & Membership Performance */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Membership & Package Activity</h3>
                <p className="text-xs text-slate-500">Recently purchased passes and membership subscription activity.</p>
              </div>
              <Link href="/fitness/trainer/packages" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                Manage Packages
              </Link>
            </div>

            {recentPurchases.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                No package subscriptions purchased yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentPurchases.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs border border-slate-100">
                    <div>
                      <span className="font-bold text-slate-900 block">{p.packageName}</span>
                      <span className="text-[11px] text-slate-500">
                        {p.memberName} · {p.sessionsTotal === 0 ? "Unlimited" : `${p.sessionsUsed}/${p.sessionsTotal} used`}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        p.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">{packages.length} active package tiers</span>
            <button
              onClick={() => setIsPackageModalOpen(true)}
              className="font-bold text-[var(--primary-button)] hover:underline flex items-center gap-1"
            >
              + Create New Package
            </button>
          </div>
        </div>
      </section>

      {/* 7. Attendance, Client Progress & Reviews Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Attendance Overview */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">Attendance Overview</h3>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                {attendance.rate}% Rate
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Verified member check-ins and session credit deductions.
            </p>

            <div className="grid grid-cols-3 gap-2 text-center mb-4">
              <div className="rounded-xl bg-slate-50 p-2 border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total</span>
                <span className="text-sm font-black text-slate-900">{attendance.total}</span>
              </div>
              <div className="rounded-xl bg-emerald-50 p-2 border border-emerald-100">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Present</span>
                <span className="text-sm font-black text-emerald-800">{attendance.present}</span>
              </div>
              <div className="rounded-xl bg-rose-50 p-2 border border-rose-100">
                <span className="text-[10px] uppercase font-bold text-rose-700 block">Absent</span>
                <span className="text-sm font-black text-rose-800">{attendance.absent}</span>
              </div>
            </div>
          </div>

          <Link
            href="/fitness/trainer/attendance"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <QrIcon className="h-3.5 w-3.5 text-slate-500" />
            Manage Attendance Roster
          </Link>
        </div>

        {/* Client Progress */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Client Progress</h3>
            <p className="text-xs text-slate-500 mb-4">
              Physical progress assessments and client records.
            </p>

            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100 space-y-2 mb-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Total Enrolled Trainees</span>
                <span className="font-bold text-slate-900">{clientProgress.totalClients}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Clients with Recorded Assessments</span>
                <span className="font-bold text-slate-900">{clientProgress.clientsWithRecords}</span>
              </div>
            </div>
          </div>

          <Link
            href="/fitness/trainer/progress"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <Activity className="h-3.5 w-3.5 text-slate-500" />
            View Client Progress Hub
          </Link>
        </div>

        {/* Client Feedback */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-slate-900">Client Feedback</h3>
              <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {reviews.average ? `${reviews.average} / 5` : "N/A"}
              </div>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Verified trainee ratings and reviews.
            </p>

            {reviews.recent.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-4">No reviews submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {reviews.recent.slice(0, 2).map((rev) => (
                  <div key={rev.id} className="rounded-xl bg-slate-50 p-2.5 text-xs border border-slate-100">
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span>{rev.authorName}</span>
                      <span className="text-amber-500">{rev.rating} ★</span>
                    </div>
                    <p className="text-slate-500 line-clamp-1 mt-0.5">&ldquo;{rev.comment}&rdquo;</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/fitness/trainer/reviews"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <Star className="h-3.5 w-3.5 text-slate-500" />
            View All Reviews ({reviews.total})
          </Link>
        </div>
      </section>

      {/* 8. Recent Bookings Table */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Recent Booking Records</h3>
            <p className="text-xs text-slate-500">Live operational ledger of client session bookings.</p>
          </div>
          <Link href="/fitness/trainer/bookings" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
            View All Bookings
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-6 text-center">No booking records recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-y border-slate-100">
                <tr>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Service / Type</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Booking Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {recentBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{b.memberName}</td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {b.resourceType === "FITNESS_PACKAGE" ? "Package Enrolment" : b.resourceType}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">{formatWhen(b.startsAt)}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{formatPaise(b.amountMinor)}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}>
                        {b.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.status === "CONFIRMED"
                          ? "bg-emerald-50 text-emerald-700"
                          : b.status === "PENDING"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href="/fitness/trainer/bookings"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--primary-button)] hover:underline"
                      >
                        Details <ChevronRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 9. Professional Quick Action Hub */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-1">Studio Quick Navigation</h3>
        <p className="text-xs text-slate-500 mb-4">Direct shortcuts to primary studio management tools.</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-xs">
          <button
            onClick={() => setIsPackageModalOpen(true)}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-rose-50/50 p-4 text-center font-bold text-slate-800 hover:bg-rose-50 transition"
          >
            <Plus className="h-5 w-5 text-[var(--primary-button)]" />
            <span>Create Package</span>
          </button>

          <Link
            href="/fitness/trainer/sessions"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Calendar className="h-5 w-5 text-[var(--primary-button)]" />
            <span>Upcoming Sessions</span>
          </Link>

          <Link
            href="/fitness/trainer/classes"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Dumbbell className="h-5 w-5 text-rose-500" />
            <span>Group Classes</span>
          </Link>

          <Link
            href="/fitness/trainer/bookings"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Users className="h-5 w-5 text-blue-500" />
            <span>Manage Bookings</span>
          </Link>

          <Link
            href="/fitness/trainer/attendance"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <QrIcon className="h-5 w-5 text-emerald-500" />
            <span>Mark Attendance</span>
          </Link>

          <Link
            href="/fitness/trainer/progress"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Activity className="h-5 w-5 text-amber-500" />
            <span>Client Progress</span>
          </Link>

          <Link
            href="/fitness/trainer/payments"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <DollarSign className="h-5 w-5 text-slate-700" />
            <span>Payment History</span>
          </Link>

          <Link
            href="/fitness/trainer/reviews"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Star className="h-5 w-5 text-amber-400" />
            <span>Feedback Ratings</span>
          </Link>

          <Link
            href="/fitness/trainer/profile"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <Award className="h-5 w-5 text-slate-500" />
            <span>Edit Profile</span>
          </Link>

          <Link
            href={`/fitness/trainer/${trainer.id}`}
            target="_blank"
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 text-center font-bold text-slate-800 hover:bg-slate-50 transition shadow-2xs"
          >
            <ExternalLink className="h-5 w-5 text-slate-500" />
            <span>Public Profile</span>
          </Link>
        </div>
      </section>

      {/* Package Creation Modal Integration */}
      <CreatePackageModal
        isOpen={isPackageModalOpen}
        onClose={() => setIsPackageModalOpen(false)}
        onSuccess={(newPack) => {
          setIsPackageModalOpen(false);
          setData((prev) => ({
            ...prev,
            packages: [{ ...newPack, subscribersCount: newPack.subscribersCount ?? 0 }, ...prev.packages],
            metrics: {
              ...prev.metrics,
              totalPackages: prev.metrics.totalPackages + 1,
              activePackages: prev.metrics.activePackages + 1,
            },
          }));
          push(`Package "${newPack.name}" created and published!`, "ok");
        }}
      />
    </div>
  );
}
