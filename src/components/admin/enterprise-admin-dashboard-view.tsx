"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  UserCheck,
  ShieldAlert,
  CalendarCheck,
  CreditCard,
  LifeBuoy,
  RefreshCw,
  TrendingUp,
  Stethoscope,
  Scale,
  Dumbbell,
  Sparkles,
  Shield,
  CalendarDays,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Clock,
  Check,
  Activity,
  FileText,
  DollarSign,
  Search,
  Server,
  Database,
  Radio,
  Cpu,
  Layers,
  HardDrive,
  Mail,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import type {
  getPlatformEnterpriseOverview,
  checkInfrastructureHealth,
} from "@/server/services/platform-overview-service";

type EnterpriseOverviewData = Awaited<ReturnType<typeof getPlatformEnterpriseOverview>>;
type InfrastructureHealthData = Awaited<ReturnType<typeof checkInfrastructureHealth>>;

interface EnterpriseDashboardProps {
  initialData: EnterpriseOverviewData;
  healthData: InfrastructureHealthData;
  currentRange?: string;
}

const MODULE_ICONS: Record<string, LucideIcon> = {
  DOCTORS: Stethoscope,
  LAWYERS: Scale,
  FITNESS: Dumbbell,
  GLOW_SPACE: Sparkles,
  MARTIAL_ARTS: Shield,
  EVENTS: CalendarDays,
  ENTREPRENEURS: BriefcaseBusiness,
  INVESTORS: ChartNoAxesCombined,
};

export function EnterpriseAdminDashboardView({
  initialData,
  healthData,
  currentRange = "all",
}: EnterpriseDashboardProps) {
  const [data, setData] = useState(initialData);
  const [health, setHealth] = useState(healthData);
  const [selectedRange, setSelectedRange] = useState(currentRange);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const kpis = data?.kpis || {};
  const modules = data?.businessModules || [];
  const pendingVerifs = data?.pendingVerifications || [];
  const roleBreakdown = data?.roleBreakdown || [];
  const recentUsers = data?.recentUsers || [];
  const registrationTrends = data?.registrationTrends || [];
  const bookings = data?.bookings || {};
  const financials = data?.financials || {};
  const recentOrders = financials?.recentOrders || [];
  const recentActivity = data?.recentActivity || [];

  const handleRangeChange = (range: string) => {
    setSelectedRange(range);
    startTransition(async () => {
      try {
        const query = new URLSearchParams();
        if (range !== "all") query.set("range", range);
        if (range === "custom" && startDate && endDate) {
          query.set("startDate", startDate);
          query.set("endDate", endDate);
        }
        router.push(`/admin/dashboard?${query.toString()}`);
        router.refresh();
        push(`Filtered statistics by ${range.replaceAll("_", " ")}.`, "ok");
      } catch {
        push("Failed to apply date filter.", "err");
      }
    });
  };

  const handleRefresh = () => {
    startTransition(async () => {
      try {
        router.refresh();
        push("Dashboard statistics refreshed with real database records.", "ok");
      } catch (err) {
        push("Failed to refresh dashboard.", "err");
      }
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* 1. Platform Overview Header with Date Range and Refresh */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/90 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Administration Console</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Platform Overview</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Enterprise Command Center
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Centralized monitoring, role assignments, real-time multi-module verification queues, operational bookings, and financial ledger oversight.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Selector */}
          <select
            value={selectedRange}
            onChange={(e) => handleRangeChange(e.target.value)}
            disabled={isPending}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-2xs focus:border-[var(--primary-button)] focus:outline-none"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
          </select>

          {/* Refresh Action */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 active:scale-95 transition"
            title="Refresh database aggregates"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isPending ? "animate-spin text-[var(--primary-button)]" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. Primary Platform KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Users</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{kpis.totalRegisteredUsers}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">Total registered</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Active</span>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <span className="text-2xl font-black text-emerald-700 mt-2 block">{kpis.activeUsers}</span>
          <span className="text-[10px] text-emerald-600 mt-0.5 block font-medium">Status ACTIVE</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Providers</span>
            <BriefcaseBusiness className="h-4 w-4 text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{kpis.registeredServiceProviders}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">Non-member roles</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Approved</span>
            <CheckCircle2 className="h-4 w-4 text-blue-500" />
          </div>
          <span className="text-2xl font-black text-blue-700 mt-2 block">{kpis.approvedServiceProviders}</span>
          <span className="text-[10px] text-blue-600 mt-0.5 block font-medium">Verified providers</span>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">Pending</span>
            <ShieldAlert className="h-4 w-4 text-[var(--primary-button)]" />
          </div>
          <span className="text-2xl font-black text-[var(--primary-button)] mt-2 block">{kpis.pendingVerificationsCount}</span>
          <span className="text-[10px] text-rose-600 mt-0.5 block font-medium">Requires review</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Bookings</span>
            <CalendarCheck className="h-4 w-4 text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{kpis.totalBookings}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">All modules</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Gross</span>
            <CreditCard className="h-4 w-4 text-slate-400" />
          </div>
          <span className="text-xl font-black text-slate-900 mt-2 block truncate">{formatPaise(kpis.grossPaymentsMinor)}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">Recorded paid</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Tickets</span>
            <LifeBuoy className="h-4 w-4 text-slate-400" />
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{kpis.openSupportTickets}</span>
          <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">Open tickets</span>
        </div>
      </div>

      {/* 3. Attention Required & Pending Verifications Alert Section */}
      {pendingVerifs.length > 0 && (
        <div className="rounded-3xl border border-rose-200/90 bg-rose-50/40 p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-xl bg-[var(--primary-button)] text-white shadow-2xs">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Attention Required · Pending Verification Applications ({kpis.pendingVerificationsCount})
                </h2>
                <p className="text-xs text-slate-500">
                  Providers waiting for administrator credential verification and background approval before going live.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pendingVerifs.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl border border-white bg-white p-4 shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{item.moduleName}</span>
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-[var(--primary-button)]">
                      {item.pendingCount} pending
                    </span>
                  </div>
                  {item.oldestDate && (
                    <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>Oldest: {formatWhen(item.oldestDate)}</span>
                    </p>
                  )}
                </div>
                <Link
                  href={item.queueHref}
                  className="mt-4 inline-flex items-center justify-between rounded-xl bg-slate-50 hover:bg-rose-50 hover:text-[var(--primary-button)] px-3 py-2 text-xs font-bold text-slate-700 transition"
                >
                  <span>Review Queue</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Eight Business Modules Overview Cards */}
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-black tracking-tight text-slate-900">
            Fight D Fear Business Ecosystem
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational status, provider counts, verifications, and business activity across all 8 specialized verticals.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((m) => {
            const Icon = MODULE_ICONS[m.key] || BriefcaseBusiness;
            return (
              <div
                key={m.id}
                className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-2xs hover:shadow-sm transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-rose-50 text-[var(--primary-button)] border border-rose-100">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{m.title}</h3>
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-100">
                          {m.status}
                        </span>
                      </div>
                    </div>
                    {m.pendingCount > 0 && (
                      <span className="rounded-full bg-rose-100 text-[var(--primary-button)] font-black text-[10px] px-2 py-0.5">
                        {m.pendingCount}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-slate-100 pt-3">
                    {m.metrics.map((metric, idx: number) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">{metric.label}</span>
                        <span className={`font-bold ${metric.alert ? "text-[var(--primary-button)] font-black" : "text-slate-900"}`}>
                          {metric.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Link
                    href={m.href}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 hover:text-[var(--primary-button)] py-2 text-xs font-bold text-slate-700 transition"
                  >
                    <span>Manage Module</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                  {m.pendingCount > 0 && (
                    <Link
                      href={m.queueHref}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-3 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[var(--primary-button-hover)] transition"
                    >
                      <span>Queue</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. User Management & Registration Trends Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Role Distribution Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">User Role Distribution</h2>
              <p className="text-xs text-slate-500">Actual persisted role assignments</p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </div>

          <div className="space-y-3">
            {roleBreakdown.map((r) => (
              <div key={r.role}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700">{r.displayName}</span>
                  <span className="text-slate-500 font-bold">
                    {r.count} <span className="text-[10px] font-normal text-slate-400">({r.percentage}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--primary-button)]"
                    style={{ width: `${Math.max(r.percentage, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Total Registered Accounts</span>
            <span className="text-sm font-black text-slate-900">{kpis.totalRegisteredUsers}</span>
          </div>
        </div>

        {/* Recently Registered Users Table */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recently Registered Accounts</h2>
                <p className="text-xs text-slate-500">Latest platform member and provider signups</p>
              </div>
              <Link
                href="/admin/members"
                className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
              >
                <span>View All Users</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5">User</th>
                    <th className="py-2.5">Role</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {recentUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5">
                        <span className="font-bold text-slate-900 block">{user.name}</span>
                        <span className="text-[10px] text-slate-400 block">{user.email}</span>
                      </td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {user.roleLabel}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          user.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {user.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500">{formatWhen(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Operations & Bookings Analytics */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Booking Pipeline Breakdown */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Service Bookings & Operations Pipeline</h2>
              <p className="text-xs text-slate-500">Real transaction lifecycle states across all active modules</p>
            </div>
            <CalendarCheck className="h-4 w-4 text-slate-400" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Total</span>
              <span className="text-xl font-black text-slate-900 mt-1 block">{bookings.TOTAL || 0}</span>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">Pending</span>
              <span className="text-xl font-black text-amber-800 mt-1 block">{bookings.PENDING || 0}</span>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">Confirmed</span>
              <span className="text-xl font-black text-blue-800 mt-1 block">{bookings.CONFIRMED || 0}</span>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-rose-50/40 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">In Progress</span>
              <span className="text-xl font-black text-rose-800 mt-1 block">{bookings.IN_PROGRESS || 0}</span>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">Completed</span>
              <span className="text-xl font-black text-emerald-800 mt-1 block">{bookings.COMPLETED || 0}</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Cancelled</span>
              <span className="text-xl font-black text-slate-600 mt-1 block">{bookings.CANCELLED || 0}</span>
            </div>
          </div>
        </div>

        {/* Centralized Financial Ledger Overview */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Financial Ledger & Settlement</h2>
                <p className="text-xs text-slate-500">Gross member payments and platform commission ledger</p>
              </div>
              <DollarSign className="h-4 w-4 text-slate-400" />
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="rounded-2xl border border-slate-200 p-3 bg-slate-50/50">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Gross Paid</span>
                <span className="text-lg font-black text-slate-900 mt-1 block">{formatPaise(financials.grossPaymentsMinor || 0)}</span>
              </div>
              <div className="rounded-2xl border border-rose-200 p-3 bg-rose-50/40">
                <span className="text-[10px] uppercase font-bold text-[var(--primary-button)] block">Platform Fee</span>
                <span className="text-lg font-black text-slate-900 mt-1 block">{formatPaise(financials.commissionsMinor || 0)}</span>
              </div>
              <div className="rounded-2xl border border-emerald-200 p-3 bg-emerald-50/40">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block">Provider Net</span>
                <span className="text-lg font-black text-emerald-800 mt-1 block">{formatPaise(financials.netProvidersMinor || 0)}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <span className="font-bold text-slate-800">Sandbox Ledger Disclaimer:</span> All transactions represent captured sandbox orders. Calculated provider net earnings are ledger figures and not automatic bank transfers.
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Successful Orders: {financials.paidOrdersCount || 0}</span>
            <Link
              href="/admin/transactions"
              className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
            >
              <span>View All Transactions</span>
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* 7. Recent Transactions & Activity Table */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Payment Transactions</h2>
            <p className="text-xs text-slate-500">Actual persisted payment orders from member bookings</p>
          </div>
          <Link
            href="/admin/transactions"
            className="text-xs font-bold text-[var(--primary-button)] hover:underline inline-flex items-center gap-1"
          >
            <span>Full Ledger</span>
            <ChevronRight className="h-3 w-3" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5">Order Ref</th>
                  <th className="py-2.5">Customer</th>
                  <th className="py-2.5">Module</th>
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5">Amount</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5">Provider</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-2.5 font-mono text-slate-900 font-bold">{order.reference}</td>
                    <td className="py-2.5">
                      <span className="font-bold text-slate-800 block">{order.customerName}</span>
                      <span className="text-[10px] text-slate-400 block">{order.customerEmail}</span>
                    </td>
                    <td className="py-2.5 font-bold text-slate-600">{order.module}</td>
                    <td className="py-2.5 text-slate-500">{formatWhen(order.createdAt)}</td>
                    <td className="py-2.5 font-black text-slate-900">{formatPaise(order.amountMinor)}</td>
                    <td className="py-2.5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        order.status === "PAID"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500">{order.provider}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 8. Administrative Quick Actions */}
      <div>
        <div className="mb-4">
          <h2 className="text-lg font-black tracking-tight text-slate-900">
            Administrative Quick Actions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct access to core administrative functions, verification workflows, and audit logs.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          <Link
            href="/admin/members"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <Users className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Manage Users</span>
            <span className="text-[10px] text-slate-400 mt-0.5">View member accounts</span>
          </Link>

          <Link
            href="/admin/pending-doctors"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <Stethoscope className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Doctor Queue</span>
            <span className="text-[10px] text-slate-400 mt-0.5">
              {pendingVerifs.find((p) => p.key === "DOCTORS")?.pendingCount || 0} pending
            </span>
          </Link>

          <Link
            href="/admin/pending-trainers"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <Dumbbell className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Fitness Queue</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Trainer applications</span>
          </Link>

          <Link
            href="/admin/pending-lawyers"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <Scale className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Lawyer Queue</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Credentials check</span>
          </Link>

          <Link
            href="/admin/transactions"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <CreditCard className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Transactions</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Financial ledger</span>
          </Link>

          <Link
            href="/admin/audit"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs hover:border-[var(--primary-button)] hover:shadow-sm transition flex flex-col items-center text-center group"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-600 group-hover:bg-rose-50 group-hover:text-[var(--primary-button)] transition mb-2">
              <FileText className="h-5 w-5" />
            </span>
            <span className="text-xs font-bold text-slate-800">Audit Logs</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Platform compliance</span>
          </Link>
        </div>
      </div>

      {/* 9. Infrastructure Health Monitoring Section */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Server className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Infrastructure & System Health Monitoring</h2>
              <p className="text-xs text-slate-500">Live heartbeat probes for database, cache, workers, and storage</p>
            </div>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">
            Checked: {formatWhen(health?.checkedAt)}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(health?.checks || []).map((check, idx: number) => {
            const isHealthy = check.status === "HEALTHY";
            const isDegraded = check.status === "DEGRADED";
            const isNotConfigured = check.status === "NOT_CONFIGURED";

            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800">{check.service}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black ${
                        isHealthy
                          ? "bg-emerald-100 text-emerald-800"
                          : isDegraded
                          ? "bg-amber-100 text-amber-800"
                          : isNotConfigured
                          ? "bg-slate-200 text-slate-700"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {check.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{check.message}</p>
                </div>
                {check.latencyMs !== undefined && (
                  <span className="text-[10px] font-mono text-slate-400 mt-2 block">
                    Latency: {check.latencyMs}ms
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
