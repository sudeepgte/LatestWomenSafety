"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  LayoutDashboard,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Ticket,
} from "lucide-react";
import { COACHING_CATEGORIES } from "@/lib/fitness-profile";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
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

export interface DirectoryTrainerItem {
  userId: string;
  name: string;
  designation: string;
  experienceYears?: number;
  bioShort?: string;
  photoUrl: string | null;
  location: string;
  categories: string[];
  specializations?: string[];
  timings?: string[];
  certificateNames?: string[];
  galleryUrls?: string[];
  packages?: Array<{
    id: string;
    name: string;
    description?: string;
    category: string;
    deliveryMode: string;
    sessions?: number;
    validityDays: number;
    priceMinor: number;
    reference?: string | null;
  }>;
  upcomingSessions?: Array<{
    id: string;
    title: string;
    description?: string;
    category: string;
    deliveryMode: string;
    startsAt: string;
    endsAt?: string;
    capacity: number;
    bookedCount: number;
    priceMinor: number;
  }>;
}

export function MemberDashboardShell({
  initialData,
  initialTab = "overview",
  trainers = [],
}: {
  initialData: MemberFitnessDashboardPayload;
  initialTab?: FitnessTabKey;
  trainers?: DirectoryTrainerItem[];
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [activeTab, setActiveTab] = useState<FitnessTabKey>(initialTab);
  const [qrModalMembership, setQrModalMembership] = useState<SerializedMembership | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedTrainerId, setSelectedTrainerId] = useState<string | null>(null);
  const [viewPackage, setViewPackage] = useState<NonNullable<DirectoryTrainerItem["packages"]>[number] | null>(null);
  const [viewSession, setViewSession] = useState<NonNullable<DirectoryTrainerItem["upcomingSessions"]>[number] | null>(null);
  const catScrollRef = useRef<HTMLDivElement | null>(null);

  const filteredTrainers = useMemo(() => {
    if (selectedCategory === "ALL") return trainers;
    return trainers.filter((t) => t.categories.includes(selectedCategory));
  }, [trainers, selectedCategory]);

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

        {selectedTrainerId === null ? (
          <div className="space-y-6">
            {/* Scrollable Specialization Filter Bar */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => catScrollRef.current?.scrollBy({ left: -220, behavior: "smooth" })}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-2xs"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                ref={catScrollRef}
                className="flex flex-1 items-center gap-2.5 overflow-x-auto no-scrollbar py-1"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory("ALL")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                    selectedCategory === "ALL"
                      ? "bg-[var(--primary-button)] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  All Specializations
                </button>
                {COACHING_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                      selectedCategory === cat
                        ? "bg-[var(--primary-button)] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => catScrollRef.current?.scrollBy({ left: 220, behavior: "smooth" })}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-2xs"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Trainers Grid */}
            {filteredTrainers.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-bold text-slate-700">No trainers found for {selectedCategory}.</p>
                <p className="mt-1 text-xs text-slate-500">Try selecting another specialization.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {filteredTrainers.map((trainer) => (
                  <div
                    key={trainer.userId}
                    className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start gap-4 w-full">
                        {trainer.photoUrl ? (
                          <img
                            src={trainer.photoUrl}
                            alt={trainer.name}
                            className="h-20 w-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="grid h-20 w-20 place-items-center rounded-2xl bg-rose-50 text-2xl font-black text-[var(--primary-button)] shrink-0">
                            {trainer.name.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1 pt-0.5">
                          <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-[var(--primary-button)]">
                            {trainer.name}
                          </h3>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-700" />
                            <span>
                              {trainer.designation}
                              {trainer.experienceYears ? ` · ${trainer.experienceYears} yrs exp` : ""}
                            </span>
                          </p>
                          {trainer.location ? (
                            <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                              <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-700" />
                              <span>{trainer.location}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {trainer.bioShort ? (
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-700">{trainer.bioShort}</p>
                      ) : null}

                      {(trainer.categories.length > 0 || (trainer.specializations && trainer.specializations.length > 0)) ? (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {[...trainer.categories, ...(trainer.specializations || [])].map((cat) => (
                            <span
                              key={cat}
                              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-800"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {trainer.timings && trainer.timings.length > 0 ? (
                        <div className="mt-2.5 flex items-start gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                          <Clock className="h-4 w-4 shrink-0 mt-0.5 text-slate-700" />
                          <div>
                            <span className="font-bold text-slate-900">Timings: </span>
                            {trainer.timings.join(" · ")}
                          </div>
                        </div>
                      ) : null}

                      {trainer.certificateNames && trainer.certificateNames.length > 0 ? (
                        <div className="mt-2 flex items-start gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
                          <Award className="h-4 w-4 shrink-0 mt-0.5 text-slate-700" />
                          <div>
                            <span className="font-bold text-slate-900">Certificates: </span>
                            {trainer.certificateNames.join(", ")}
                          </div>
                        </div>
                      ) : null}

                      {trainer.galleryUrls && trainer.galleryUrls.length > 0 ? (
                        <div className="mt-2.5 grid grid-cols-3 gap-2 w-full">
                          {trainer.galleryUrls.map((url, idx) => (
                            <img
                              key={idx}
                              src={url}
                              alt={`${trainer.name} studio ${idx + 1}`}
                              className="h-14 w-full rounded-xl object-cover border border-slate-200"
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setSelectedTrainerId(trainer.userId)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-900"
                      >
                        Book Your Session
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedTrainerId(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Trainers
              </button>
              <Link
                href={`/fitness/trainer/${selectedTrainerId}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] shadow-2xs"
              >
                Open Full Booking Page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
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

        {activeTab === "overview" && (() => {
              const activeTrainer = trainers.find((t) => t.userId === selectedTrainerId);
              if (!activeTrainer) return null;
              const now = new Date();
              return (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Packages &amp; Plans ({activeTrainer.packages?.length || 0})</h3>
                    {activeTrainer.packages && activeTrainer.packages.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {activeTrainer.packages.map((pkg) => {
                          const membership = initialData.memberships.find((m) => m.packageId === pkg.id);
                          const isPaid = Boolean(
                            membership && (membership.status === "ACTIVE" || membership.paymentOrder?.status === "PAID")
                          );
                          const isApprovedToPay = Boolean(
                            membership &&
                              !isPaid &&
                              (membership.startsAt !== null || membership.linkedBookingStatus === "CONFIRMED" || membership.status === "APPROVED")
                          );
                          const isPendingApproval = Boolean(membership && !isPaid && !isApprovedToPay);
                          return (
                            <div
                              key={pkg.id}
                              className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)] border border-rose-200">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary-button)]" />
                                    ACTIVE
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-500">{pkg.deliveryMode}</span>
                                </div>
                                <h4 className="mt-3 text-base font-extrabold text-slate-900">{pkg.name}</h4>
                                <p className="text-xs font-semibold text-[var(--primary-button)]">{pkg.category}</p>
                                {pkg.description ? <p className="mt-1.5 text-xs text-slate-600">{pkg.description}</p> : null}
                                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50/90 p-3.5 border border-slate-100">
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PRICE</p>
                                    <p className="mt-0.5 text-sm font-black text-slate-900">₹{(pkg.priceMinor / 100).toFixed(2)}</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">SESSIONS</p>
                                    <p className="mt-0.5 text-xs font-bold text-slate-800">{pkg.sessions ?? 0} Sessions</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">VALIDITY</p>
                                    <p className="mt-0.5 text-xs font-bold text-slate-800">{pkg.validityDays} Days</p>
                                  </div>
                                </div>
                              </div>
                              <div className="mt-4 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setViewPackage(pkg)}
                                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                                >
                                  View
                                </button>
                                {isPaid && membership ? (
                                  <button
                                    type="button"
                                    onClick={() => setQrModalMembership(membership)}
                                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-50 transition"
                                  >
                                    <QrCode className="h-3.5 w-3.5" />
                                    QR &amp; Code
                                  </button>
                                ) : isApprovedToPay && membership?.paymentOrder?.id ? (
                                  <button
                                    type="button"
                                    onClick={() => router.push(`/payments/checkout?orderId=${membership.paymentOrder!.id}`)}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                                  >
                                    Pay Now · ₹{(pkg.priceMinor / 100).toFixed(0)}
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                ) : isPendingApproval ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-700"
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                    Pending Request
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api("/api/fitness/packages", {
                                        method: "POST",
                                        body: JSON.stringify({ packageId: pkg.id }),
                                      });
                                      router.refresh();
                                    }}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
                                  >
                                    Book Session · ₹{(pkg.priceMinor / 100).toFixed(0)}
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No packages listed yet.</p>
                    )}
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Upcoming Sessions ({activeTrainer.upcomingSessions?.length || 0})</h3>
                    {activeTrainer.upcomingSessions && activeTrainer.upcomingSessions.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {activeTrainer.upcomingSessions.map((ses) => {
                          const startsAtMs = new Date(ses.startsAt).getTime();
                          const endsAtMs = ses.endsAt ? new Date(ses.endsAt).getTime() : startsAtMs;
                          const opensAtMs = startsAtMs - 30 * 60 * 1000;
                          const isBeforeOpenWindow = now.getTime() < opensAtMs;
                          const isSessionEnded = now.getTime() >= endsAtMs;
                          const isFull = ses.bookedCount >= ses.capacity;
                          return (
                            <div
                              key={ses.id}
                              className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 border border-emerald-200">
                                    UPCOMING
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-500">{ses.deliveryMode}</span>
                                </div>
                                <h4 className="mt-3 text-base font-extrabold text-slate-900">{ses.title}</h4>
                                <p className="text-xs font-semibold text-[var(--primary-button)]">{ses.category}</p>
                                {ses.description ? <p className="mt-1.5 text-xs text-slate-600">{ses.description}</p> : null}
                                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50/90 p-3.5 border border-slate-100">
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PRICE</p>
                                    <p className="mt-0.5 text-sm font-black text-slate-900">
                                      {ses.priceMinor > 0 ? `₹${(ses.priceMinor / 100).toFixed(2)}` : "Free"}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">SEATS</p>
                                    <p className="mt-0.5 text-xs font-bold text-slate-800">
                                      {ses.bookedCount}/{ses.capacity} Booked
                                    </p>
                                  </div>
                                  <div className="col-span-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">DATE &amp; TIME</p>
                                    <p className="mt-0.5 text-xs font-bold text-slate-800">
                                      {new Date(ses.startsAt).toLocaleString()}
                                      {ses.endsAt ? ` – ${new Date(ses.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                                    </p>
                                  </div>
                                </div>
                              </div>
                              <div className="mt-4 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setViewSession(ses)}
                                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                                >
                                  View
                                </button>
                                {(() => {
                                  const sesBooking = initialData.bookings.find(
                                    (b) => b.resourceId === ses.id || b.startsAt === ses.startsAt
                                  );
                                  const isConfirmed = sesBooking?.status === "CONFIRMED" || sesBooking?.status === "COMPLETED";
                                  const isPending = sesBooking?.status === "PENDING";
                                  if (isConfirmed && ses.priceMinor > 0 && sesBooking?.paymentOrder?.status !== "PAID") {
                                    return (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          if (sesBooking?.paymentOrder?.id) {
                                            router.push(`/payments/checkout?orderId=${sesBooking.paymentOrder.id}`);
                                            return;
                                          }
                                          if (!sesBooking?.id) {
                                            push("Booking record not found. Please refresh.", "err");
                                            return;
                                          }
                                          try {
                                            const res = await api<{ orderId: string }>(
                                              `/api/fitness/member/bookings/${sesBooking.id}/checkout`,
                                              { method: "POST" },
                                            );
                                            router.push(`/payments/checkout?orderId=${res.orderId}`);
                                          } catch (err) {
                                            push(
                                              err instanceof Error ? err.message : "Could not open Razorpay checkout.",
                                              "err",
                                            );
                                          }
                                        }}
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                                      >
                                        Pay Now · ₹{(ses.priceMinor / 100).toFixed(0)}
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </button>
                                    );
                                  }
                                  if (isConfirmed) {
                                    return (
                                      <button
                                        type="button"
                                        disabled
                                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700"
                                      >
                                        Confirmed
                                      </button>
                                    );
                                  }
                                  if (isPending) {
                                    return (
                                      <button
                                        type="button"
                                        disabled
                                        className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-700"
                                      >
                                        <Clock className="h-3.5 w-3.5" />
                                        Pending Request
                                      </button>
                                    );
                                  }
                                  if (isFull) {
                                    return (
                                      <button
                                        type="button"
                                        disabled
                                        className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700"
                                      >
                                        Booking Full
                                      </button>
                                    );
                                  }
                                  if (isBeforeOpenWindow) {
                                    return (
                                      <button
                                        type="button"
                                        disabled
                                        className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-400"
                                      >
                                        Opens 30m before
                                      </button>
                                    );
                                  }
                                  if (isSessionEnded) {
                                    return (
                                      <button
                                        type="button"
                                        disabled
                                        className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-400"
                                      >
                                        Booking Closed
                                      </button>
                                    );
                                  }
                                  return (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await api("/api/fitness/member/book", {
                                            method: "POST",
                                            body: JSON.stringify({
                                              trainerUserId: selectedTrainerId,
                                              kind: "SESSION",
                                              sessionId: ses.id,
                                              acknowledgements: true,
                                            }),
                                          });
                                          push("Booking request sent to trainer.", "ok");
                                          router.refresh();
                                        } catch (err) {
                                          push(err instanceof Error ? err.message : "Could not send booking request.", "err");
                                        }
                                      }}
                                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
                                    >
                                      Book Session
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </button>
                                  );
                                })()}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No upcoming sessions scheduled.</p>
                    )}
                  </div>
                </div>
              );
            })()}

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
          {activeTab === "progress" ? (
            <ProgressTab data={initialData} trainerUserId={selectedTrainerId} />
          ) : null}
          {activeTab === "reviews" ? <ReviewsTab data={initialData} /> : null}
        </div>

        {/* Global Digital Pass Enlarged QR Modal */}
        <PassQrPreviewModal membership={qrModalMembership} onClose={() => setQrModalMembership(null)} />

        {/* Package View Details Modal */}
        {viewPackage ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">{viewPackage.category}</span>
                  <h3 className="text-lg font-extrabold text-slate-900">{viewPackage.name}</h3>
                </div>
                <button type="button" onClick={() => setViewPackage(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                  ✕
                </button>
              </div>
              {viewPackage.description ? <p className="text-xs text-slate-600 leading-relaxed">{viewPackage.description}</p> : null}
              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 text-xs border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">PRICE</p>
                  <p className="font-black text-slate-900">₹{(viewPackage.priceMinor / 100).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">SESSIONS</p>
                  <p className="font-bold text-slate-800">{viewPackage.sessions ?? 0} Sessions</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">VALIDITY</p>
                  <p className="font-bold text-slate-800">{viewPackage.validityDays} Days</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">DELIVERY MODE</p>
                  <p className="font-bold text-slate-800">{viewPackage.deliveryMode}</p>
                </div>
              </div>
              {(() => {
                const paid = initialData.memberships.find(
                  (m) => m.packageId === viewPackage.id && (m.status === "ACTIVE" || m.paymentOrder?.status === "PAID")
                );
                return paid ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">ATTENDANCE CODE</p>
                      <p className="font-mono text-sm font-black text-slate-900">{paid.reference}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setViewPackage(null);
                        setQrModalMembership(paid);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3 py-2 text-xs font-bold text-white"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      View QR
                    </button>
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 border border-slate-100">
                    Scanner &amp; attendance code will be unlocked automatically after payment.
                  </p>
                );
              })()}
            </div>
          </div>
        ) : null}

        {/* Session View Details Modal */}
        {viewSession ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">{viewSession.category}</span>
                  <h3 className="text-lg font-extrabold text-slate-900">{viewSession.title}</h3>
                </div>
                <button type="button" onClick={() => setViewSession(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                  ✕
                </button>
              </div>
              {viewSession.description ? <p className="text-xs text-slate-600 leading-relaxed">{viewSession.description}</p> : null}
              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3.5 text-xs border border-slate-100">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">PRICE</p>
                  <p className="font-black text-slate-900">{viewSession.priceMinor > 0 ? `₹${(viewSession.priceMinor / 100).toFixed(2)}` : "Free"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">SEATS</p>
                  <p className="font-bold text-slate-800">{viewSession.bookedCount}/{viewSession.capacity} Booked</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">DELIVERY MODE</p>
                  <p className="font-bold text-slate-800">{viewSession.deliveryMode}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">DATE &amp; TIME</p>
                  <p className="font-bold text-slate-800">
                    {new Date(viewSession.startsAt).toLocaleString()}
                    {viewSession.endsAt ? ` – ${new Date(viewSession.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                  </p>
                </div>
              </div>
              {(() => {
                const booked = initialData.bookings.find(
                  (b) => b.resourceId === viewSession.id && (b.status === "CONFIRMED" || b.status === "COMPLETED")
                );
                return booked ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">CHECK-IN CODE</p>
                      <p className="font-mono text-sm font-black text-slate-900">{booked.id.slice(0, 10).toUpperCase()}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3 py-2 text-xs font-bold text-white">
                      <QrCode className="h-3.5 w-3.5" />
                      QR Ready
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-[var(--primary-button)]">QR &amp; CHECK-IN CODE</p>
                      <p className="text-[11px] font-medium text-slate-700 mt-0.5">
                        Unlocked automatically after booking/payment.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-[var(--primary-button)] shrink-0">
                      <QrCode className="h-3.5 w-3.5" />
                      Locked
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : null}
          </>
        )}
      </section>
  );
}
