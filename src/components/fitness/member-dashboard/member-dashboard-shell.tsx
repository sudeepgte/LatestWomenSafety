"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Dumbbell,
  LayoutDashboard,
  QrCode,
  RefreshCw,
  Search,
  Star,
  Ticket,
} from "lucide-react";
import {
  computeDashboardStats,
  isValidTab,
  type FitnessTabKey,
  type MemberFitnessDashboardPayload,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";
import { OverviewTab } from "@/components/fitness/member-dashboard/overview-tab";
import { MembershipsTab } from "@/components/fitness/member-dashboard/memberships-tab";
import { BookingsTab } from "@/components/fitness/member-dashboard/bookings-tab";
import { QrAttendanceTab } from "@/components/fitness/member-dashboard/qr-attendance-tab";
import { ProgressTab } from "@/components/fitness/member-dashboard/progress-tab";
import { ReviewsTab } from "@/components/fitness/member-dashboard/reviews-tab";
import { PassQrPreviewModal } from "@/components/fitness/member-dashboard/shared-badges";

export function MemberDashboardShell({
  initialData,
  initialTab = "overview",
}: {
  initialData: MemberFitnessDashboardPayload;
  initialTab?: FitnessTabKey;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FitnessTabKey>(initialTab);
  const [qrModalMembership, setQrModalMembership] = useState<SerializedMembership | null>(null);
  const [syncing, setSyncing] = useState(false);

  const stats = useMemo(() => computeDashboardStats(initialData), [initialData]);
  const firstName = initialData.memberName.trim().split(" ")[0] || "Member";

  // Support #my-progress and ?tab=... deep links cleanly
  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#my-progress") {
        setActiveTab("progress");
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  // Reuses existing notification stream / focus listeners for live status updates
  useEffect(() => {
    const mountedAt = Date.now();
    let lastRefreshAt = mountedAt;
    const triggerRefresh = () => {
      const now = Date.now();
      if (now - lastRefreshAt < 15_000) return;
      lastRefreshAt = now;
      router.refresh();
    };
    const onFocus = () => {
      if (Date.now() - mountedAt < 3_000) return;
      triggerRefresh();
    };
    window.addEventListener("focus", onFocus);

    let es: EventSource | null = null;
    let lastUnread: number | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource("/api/notifications/stream");
      es.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { unread?: number };
          if (typeof msg.unread === "number") {
            if (lastUnread !== null && lastUnread !== msg.unread) {
              triggerRefresh();
            }
            lastUnread = msg.unread;
          }
        } catch {
          // Ignore keepalive messages
        }
      };
    }

    return () => {
      window.removeEventListener("focus", onFocus);
      es?.close();
    };
  }, [router]);

  function selectTab(next: FitnessTabKey) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      url.hash = next === "progress" ? "#my-progress" : "";
      window.history.replaceState({}, "", url.toString());
    }
  }

  function handleManualRefresh() {
    setSyncing(true);
    router.refresh();
    setTimeout(() => setSyncing(false), 600);
  }

  const tabs: Array<{ key: FitnessTabKey; label: string; badge?: number; icon: typeof LayoutDashboard }> = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "memberships", label: "My Memberships", badge: initialData.memberships.length, icon: Award },
    { key: "bookings", label: "Session & Class Bookings", badge: initialData.bookings.length, icon: CalendarCheck },
    { key: "attendance", label: "Attendance & Check-In", badge: initialData.attendance.length, icon: QrCode },
    { key: "progress", label: "My Progress", badge: initialData.metrics.length, icon: Activity },
    { key: "reviews", label: "Reviews", badge: initialData.reviews.length, icon: Star },
  ];

  const kpiCards = [
    {
      label: "Active Memberships",
      value: stats.activeMemberships,
      helper: "Ready for check-in",
      icon: Award,
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Awaiting Acceptance",
      value: stats.awaitingAcceptanceMemberships,
      helper: "Pending coach review",
      icon: Clock,
      tone: "bg-amber-50 text-amber-700",
    },
    {
      label: "Usable Session Credits",
      value: stats.hasActiveUnlimited ? "Unlimited" : stats.usableRemainingCredits,
      helper: stats.hasPurchasedUnlimited
        ? `Includes unlimited active pass`
        : `${stats.purchasedCreditsTotal} total purchased credits`,
      icon: Ticket,
      tone: "bg-[var(--rose-soft)] text-[var(--primary-button)]",
    },
    {
      label: "Upcoming Sessions",
      value: stats.upcomingSessions,
      helper: `${stats.completedSessions} completed sessions`,
      icon: Dumbbell,
      tone: "bg-slate-100 text-[var(--navy)]",
    },
    {
      label: "Attendance Records",
      value: stats.totalAttendanceRecords,
      helper: `${stats.verifiedCheckIns} verified check-ins`,
      icon: CheckCircle2,
      tone: "bg-sky-50 text-sky-700",
    },
  ];

  return (
    <section className="space-y-5 pb-12">
      {/* Compact Premium Header Banner with Original CSS Pattern */}
      <div className="fdf-animate-in relative overflow-hidden rounded-3xl border border-slate-200/80 bg-[var(--navy)] px-6 py-5 sm:px-7 sm:py-6 text-white shadow-sm">
          {/* Original CSS geometric accents — zero external stock images */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage: "radial-gradient(#FECDD3 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-[#F43F5E]/25 blur-3xl"
          />

          <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
                <Dumbbell className="h-3.5 w-3.5 text-[#F43F5E]" />
                Welcome back, {firstName}
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">My Fitness Journey</h1>
              <p className="text-xs sm:text-sm text-slate-300">
                Manage active memberships, studio QR check-ins, personal training sessions, invoices, and coach-tracked progress in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleManualRefresh}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                Sync
              </button>
              <Link
                href="/fitness"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition-colors"
              >
                <Search className="h-3.5 w-3.5" />
                Find a Fitness Coach
              </Link>
            </div>
          </div>
        </div>

        {/* Compact Responsive 5-Card DB-Driven Statistics Row */}
        <div className="grid gap-3.5 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {kpiCards.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                style={{ animationDelay: `${idx * 40}ms` }}
                className="fdf-animate-in rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">{kpi.label}</p>
                    <p className="mt-1 text-xl font-black text-[var(--navy)] tabular-nums">{kpi.value}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 truncate">{kpi.helper}</p>
                  </div>
                  <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${kpi.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Organized 6-Tab Workspace Navigation */}
        <nav aria-label="Fitness Dashboard Sections" className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full sm:min-w-0 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => selectTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-[var(--navy)] text-white shadow-xs"
                      : "text-slate-600 hover:bg-[var(--rose-soft)] hover:text-[var(--primary-button)]"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isSelected ? "text-rose-300" : "text-slate-400"}`} />
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" ? (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                        isSelected ? "bg-white/15 text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active Tab Viewport */}
        <div key={activeTab} className="fdf-animate-in">
          {activeTab === "overview" ? (
            <OverviewTab data={initialData} onSelectTab={selectTab} onOpenQrPass={setQrModalMembership} />
          ) : null}
          {activeTab === "memberships" ? (
            <MembershipsTab data={initialData} onOpenQrPass={setQrModalMembership} onSelectTab={selectTab} />
          ) : null}
          {activeTab === "bookings" ? <BookingsTab data={initialData} onSelectTab={selectTab} /> : null}
          {activeTab === "attendance" ? <QrAttendanceTab data={initialData} /> : null}
          {activeTab === "progress" ? <ProgressTab data={initialData} /> : null}
          {activeTab === "reviews" ? <ReviewsTab data={initialData} /> : null}
        </div>

        {/* Global Digital Pass Enlarged QR Modal */}
        <PassQrPreviewModal membership={qrModalMembership} onClose={() => setQrModalMembership(null)} />
      </section>
  );
}
