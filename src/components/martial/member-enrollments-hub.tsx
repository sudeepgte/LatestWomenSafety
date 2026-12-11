"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileText,
  LayoutDashboard,
  Lock,
  MapPin,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import type { BatchUpcomingSlot } from "@/lib/martial-arts";
import { formatPaise } from "@/lib/money";
import {
  CheckInForm,
  PayButton,
  WithdrawApplicationButton,
} from "@/components/martial/member-panels";

export type AvailableMartialBatch = {
  id: string;
  programId: string;
  name: string;
  discipline: string;
  description: string;
  instructorName: string;
  days: string[];
  startTime: string;
  endTime: string;
  capacity: number;
  held: number;
  seatsRemaining: number;
  skillLevel: string;
  ageGroup: string;
  ageGroupLabel: string;
  trainingMode: string;
  monthlyFeeMinor: number;
  admissionFeeMinor: number;
  totalMinor: number;
  location: string | null;
  freeTrial: boolean;
  status: string;
  active?: boolean;
  startDate: string | null;
  qrUnlocked?: boolean;
  centreId: string;
  centreName: string;
  centreCity: string;
  womenOnly: boolean;
  femaleInstructor: boolean;
  isDemo: boolean;
  timezone: string;
  rating: number | null;
  reviewCount: number;
  isMinorRestricted: boolean;
  upcomingSlots: BatchUpcomingSlot[];
};

export type MemberMartialEnrollmentItem = {
  id: string;
  reference: string | null;
  applicationStatus: string;
  enrollmentStatus: string;
  paymentStatus: string;
  paymentOrderId: string | null;
  paymentProvider: string | null;
  providerPaymentId: string | null;
  monthlyFeeMinor?: number;
  admissionFeeMinor?: number;
  amountMinor: number;
  paidAt: string | Date | null;
  trial: boolean;
  proposedStart: string | Date | null;
  slotTime?: string | null;
  currentRank: string;
  rejectionReason: string | null;
  qrUnlocked?: boolean;
  sessionCode?: string | null;
  batch: {
    id: string;
    name: string;
    discipline: string;
    instructorName?: string;
    startTime: string;
    endTime: string;
    days: string[];
    capacity?: number;
    seatsRemaining?: number;
    monthlyFeeMinor?: number;
    admissionFeeMinor?: number;
    meetingLink: string | null;
    location: string | null;
    trainingMode: string;
    startDate?: string | null;
    ageGroupLabel?: string;
  };
  centre: {
    id: string;
    name: string;
    logoFileId: string | null;
    city: string;
  };
  attendanceSummary: {
    recordedCount: number;
    presentCount: number;
    lateCount: number;
    absentCount?: number;
    excusedCount?: number;
    rate: number | null;
    recentMarks: Array<{
      id: string;
      occurrenceDate: string;
      status: string;
      method: string;
      notes?: string | null;
    }>;
  };
  exams: Array<{
    id: string;
    discipline: string;
    currentRank?: string;
    targetRank: string;
    examDate?: string | Date | null;
    examinerName?: string | null;
    status: string;
    overallScore: number | null;
    feedback: string | null;
    promoted?: boolean;
  }>;
  certificates: Array<{
    id: string;
    reference: string;
    rank: string;
    discipline?: string;
    fileId: string | null;
    issuedAt?: string | Date | null;
  }>;
  beltProgress?: Array<{
    id: string;
    belt: string;
    notes: string | null;
    awardedAt?: string | Date | null;
  }>;
  canPay: boolean;
  canReview?: boolean;
  invoiceFileId: string | null;
  invoiceNumber?: string | null;
};

export type MemberReviewsBundle = {
  eligibleCentres: Array<{
    centreId: string;
    centreName: string;
    batches: string[];
  }>;
  reviews: Array<{
    id: string;
    centreId: string | null;
    centreName: string;
    rating: number;
    comment: string;
    reply: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
};

type ComplaintItem = {
  id: string;
  subject: string;
  description: string;
  status: string;
  centreName: string | null;
  reference: string | null;
  resolutionNote: string | null;
  createdAt: string;
};

type MartialHubTab =
  | "all"
  | "active"
  | "upcoming"
  | "bookings"
  | "attendance"
  | "payments"
  | "grading"
  | "reviews";

const VALID_TABS = new Set<MartialHubTab>([
  "all",
  "active",
  "upcoming",
  "bookings",
  "attendance",
  "payments",
  "grading",
  "reviews",
]);

type ViewTarget = {
  name: string;
  discipline: string;
  centreName: string;
  centreCity: string;
  instructorName: string;
  days: string[];
  startTime: string;
  endTime: string;
  startDate: string | null;
  location: string | null;
  trainingMode: string;
  status: string;
  monthlyFeeMinor: number;
  admissionFeeMinor: number;
  capacity?: number;
  seatsRemaining?: number;
  qrUnlocked: boolean;
  sessionCode: string | null;
  batchId: string;
  enrollment?: MemberMartialEnrollmentItem | null;
  batch?: AvailableMartialBatch | null;
};

const APP_STATUS_BADGE: Record<string, string> = {
  PENDING_REVIEW: "Pending Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const ENROLL_STATUS_BADGE: Record<string, string> = {
  PENDING: "Application Open",
  PENDING_PAYMENT: "Payment Required",
  CONFIRMED: "Confirmed Active",
  IN_PROGRESS: "Training Active",
  COMPLETED: "Completed",
  REJECTED: "Not Approved",
  CANCELLED: "Cancelled",
};

const PAY_STATUS_BADGE: Record<string, string> = {
  PAID: "Paid",
  TRIAL: "Free Trial",
  UNPAID: "Not Charged Yet",
  CREATED: "Checkout Started",
  PENDING: "Checkout Pending",
  FAILED: "Payment Failed",
  REFUNDED: "Refunded",
};

function formatDateChip(value: string | Date | null | undefined) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function BatchQrImage({ sessionCode }: { sessionCode: string }) {
  const [dataUrl, setDataUrl] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(`fdf-ma:${sessionCode}`, { margin: 1, width: 220 })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [sessionCode]);

  if (!dataUrl) {
    return (
      <div className="grid h-44 w-44 place-items-center rounded-2xl border border-[#e2e8f0] bg-white text-xs text-[#64748b]">
        Generating QR…
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={dataUrl} alt={`Batch QR ${sessionCode}`} className="h-44 w-44 rounded-2xl border border-[#e2e8f0] bg-white p-2" />
  );
}

export function MartialMemberEnrollmentsHub({
  initialEnrollments,
  initialBatches,
  initialReviewsData,
  initialTab,
  memberFirstName = "Member",
}: {
  initialEnrollments: MemberMartialEnrollmentItem[];
  initialBatches: AvailableMartialBatch[];
  initialComplaints?: ComplaintItem[];
  initialReviewsData: MemberReviewsBundle;
  initialTab?: string;
  memberFirstName?: string;
}) {
  const router = useRouter();
  const normalizedInitialTab =
    initialTab && VALID_TABS.has(initialTab as MartialHubTab) ? (initialTab as MartialHubTab) : "all";
  const [activeTab, setActiveTab] = useState<MartialHubTab>(normalizedInitialTab);
  const [items, setItems] = useState<MemberMartialEnrollmentItem[]>(initialEnrollments);
  const [batches, setBatches] = useState<AvailableMartialBatch[]>(initialBatches);
  const [reviewsData, setReviewsData] = useState<MemberReviewsBundle>(initialReviewsData);

  const [disciplineFilter, setDisciplineFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [syncing, setSyncing] = useState(false);

  // Slot Booking Modal
  const [bookingBatch, setBookingBatch] = useState<AvailableMartialBatch | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [goal, setGoal] = useState("");
  const [trial, setTrial] = useState(false);
  const [declarations, setDeclarations] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");
  const [quickPayBusyId, setQuickPayBusyId] = useState<string | null>(null);

  // View Batch Details & QR Modal
  const [viewTarget, setViewTarget] = useState<ViewTarget | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Payment Invoice Preview Modal
  const [invoiceItem, setInvoiceItem] = useState<MemberMartialEnrollmentItem | null>(null);

  // Reviews composer state
  const [reviewCentreId, setReviewCentreId] = useState(initialReviewsData.eligibleCentres[0]?.centreId || "");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    setItems(initialEnrollments);
  }, [initialEnrollments]);
  useEffect(() => {
    setBatches(initialBatches);
  }, [initialBatches]);
  useEffect(() => {
    setReviewsData(initialReviewsData);
  }, [initialReviewsData]);

  const syncAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
      const [enrollRes, batchRes, revRes] = await Promise.all([
        api<MemberMartialEnrollmentItem[]>("/api/martial-arts/my-enrollments"),
        api<{ batches: AvailableMartialBatch[] }>("/api/martial-arts/centres/available"),
        api<MemberReviewsBundle>("/api/martial-arts/my-reviews"),
      ]);
      setItems(enrollRes);
      setBatches(batchRes.batches || []);
      setReviewsData(revRes);
    } catch {
      // Retain existing dashboard snapshot quietly on transient errors
    } finally {
      if (showSpinner) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const onFocus = () => void syncAll(false);
    window.addEventListener("focus", onFocus);
    const timer = setInterval(() => void syncAll(false), 10_000);
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/notifications/stream");
      source.onmessage = () => {
        void syncAll(false);
        router.refresh();
      };
    } catch {
      source = null;
    }
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
      source?.close();
    };
  }, [syncAll, router]);

  const enrollmentByBatchId = useMemo(() => {
    const map = new Map<string, MemberMartialEnrollmentItem>();
    for (const item of items) {
      if (item.applicationStatus !== "WITHDRAWN" && item.applicationStatus !== "REJECTED") {
        map.set(item.batch.id, item);
      }
    }
    return map;
  }, [items]);

  const activeBatchesList = useMemo(
    () => batches.filter((b) => b.status === "ACTIVE" || b.status === "FULL"),
    [batches],
  );
  const upcomingBatchesList = useMemo(
    () => batches.filter((b) => b.status === "UPCOMING"),
    [batches],
  );

  const displayedCatalog = useMemo(() => {
    const base =
      activeTab === "active"
        ? activeBatchesList
        : activeTab === "upcoming"
          ? upcomingBatchesList
          : batches;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((batch) => {
      if (disciplineFilter !== "ALL" && batch.discipline !== disciplineFilter) return false;
      if (q) {
        return (
          batch.name.toLowerCase().includes(q) ||
          batch.centreName.toLowerCase().includes(q) ||
          batch.discipline.toLowerCase().includes(q) ||
          batch.centreCity.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeTab, activeBatchesList, upcomingBatchesList, batches, disciplineFilter, searchQuery]);

  const disciplines = useMemo(
    () => Array.from(new Set(batches.map((b) => b.discipline))).sort(),
    [batches],
  );

  const activeCount = items.filter((item) => ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.enrollmentStatus)).length;
  const pendingCount = items.filter((item) => item.applicationStatus === "PENDING_REVIEW").length;
  const awaitingCount = items.filter((item) => item.canPay).length;
  const totalAttendanceMarks = items.reduce((sum, i) => sum + i.attendanceSummary.recordedCount, 0);
  const totalPresentMarks = items.reduce(
    (sum, i) => sum + i.attendanceSummary.presentCount + i.attendanceSummary.lateCount,
    0,
  );
  const unlockedEnrollments = items.filter((i) => i.qrUnlocked && i.sessionCode);
  const paidOrders = items.filter((i) => i.paymentStatus === "PAID" || i.paymentOrderId);

  function openSlotModal(batch: AvailableMartialBatch, preselectedSlotDate?: string) {
    setBookingBatch(batch);
    setSelectedDate(preselectedSlotDate || batch.upcomingSlots[0]?.date || "");
    setGoal("");
    setTrial(false);
    setDeclarations(true);
    setModalError("");
  }

  function openViewBatch(batch: AvailableMartialBatch) {
    const existing = enrollmentByBatchId.get(batch.id);
    setViewTarget({
      name: batch.name,
      discipline: batch.discipline,
      centreName: batch.centreName,
      centreCity: batch.centreCity,
      instructorName: batch.instructorName,
      days: batch.days,
      startTime: batch.startTime,
      endTime: batch.endTime,
      startDate: batch.startDate,
      location: batch.location,
      trainingMode: batch.trainingMode,
      status: batch.status,
      monthlyFeeMinor: batch.monthlyFeeMinor,
      admissionFeeMinor: batch.admissionFeeMinor,
      capacity: batch.capacity,
      seatsRemaining: batch.seatsRemaining,
      qrUnlocked: Boolean(existing?.qrUnlocked && existing?.sessionCode),
      sessionCode: existing?.qrUnlocked ? existing.sessionCode || null : null,
      batchId: batch.id,
      enrollment: existing || null,
      batch,
    });
  }

  function openViewEnrollment(item: MemberMartialEnrollmentItem) {
    setViewTarget({
      name: item.batch.name,
      discipline: item.batch.discipline,
      centreName: item.centre.name,
      centreCity: item.centre.city,
      instructorName: item.batch.instructorName || "Head coach",
      days: item.batch.days,
      startTime: item.batch.startTime,
      endTime: item.batch.endTime,
      startDate: item.batch.startDate || formatDateChip(item.proposedStart),
      location: item.batch.location,
      trainingMode: item.batch.trainingMode,
      status: ENROLL_STATUS_BADGE[item.enrollmentStatus] || item.enrollmentStatus,
      monthlyFeeMinor: item.monthlyFeeMinor ?? item.batch.monthlyFeeMinor ?? 0,
      admissionFeeMinor: item.admissionFeeMinor ?? item.batch.admissionFeeMinor ?? 0,
      qrUnlocked: Boolean(item.qrUnlocked && item.sessionCode),
      sessionCode: item.qrUnlocked ? item.sessionCode || null : null,
      batchId: item.batch.id,
      enrollment: item,
      batch: null,
    });
  }

  function copySessionCode(code: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

  async function submitSlotBooking(event: React.FormEvent) {
    event.preventDefault();
    if (!bookingBatch || submitting) return;
    if (!selectedDate) {
      setModalError("Please select a training date slot.");
      return;
    }
    if (!declarations) {
      setModalError("Please confirm the booking & approval terms.");
      return;
    }
    setSubmitting(true);
    setModalError("");
    try {
      const res = await api<{ id: string; reference: string }>("/api/martial-arts/applications", {
        method: "POST",
        body: JSON.stringify({
          batchId: bookingBatch.id,
          proposedStart: selectedDate,
          goal: goal.trim(),
          declarations: true,
          trial,
        }),
      });
      setBannerMsg(
        `Slot request ${res.reference} sent to ${bookingBatch.centreName} (${selectedDate}, ${bookingBatch.startTime}–${bookingBatch.endTime}). Payment unlocks on Razorpay once the trainer accepts.`,
      );
      setBookingBatch(null);
      await syncAll(false);
      router.refresh();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not send slot request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function startQuickPayment(enrollmentId: string) {
    if (quickPayBusyId) return;
    setQuickPayBusyId(enrollmentId);
    try {
      const order = await api<{ id: string }>(`/api/martial-arts/applications/${enrollmentId}/pay`, { method: "POST" });
      router.push(`/payments/checkout?orderId=${order.id}`);
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : "Could not open Razorpay checkout.");
      setQuickPayBusyId(null);
    }
  }

  async function handleSubmitReview(event: React.FormEvent) {
    event.preventDefault();
    if (!reviewCentreId || reviewBusy) return;
    setReviewError("");
    if (reviewComment.trim().length < 10) {
      setReviewError("Please write at least 10 characters sharing your training feedback.");
      return;
    }
    setReviewBusy(true);
    try {
      await api("/api/martial-arts/reviews", {
        method: "POST",
        body: JSON.stringify({
          centreId: reviewCentreId,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      setReviewComment("");
      setReviewRating(5);
      setBannerMsg("Your review & star rating has been published to the centre!");
      await syncAll(false);
      router.refresh();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setReviewBusy(false);
    }
  }

  const gradingEnrollments = useMemo(
    () =>
      items.filter(
        (item) =>
          ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.enrollmentStatus) ||
          (item.beltProgress && item.beltProgress.length > 0) ||
          item.exams.length > 0 ||
          item.certificates.length > 0,
      ),
    [items],
  );

  const totalBeltRecords = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.beltProgress?.length || 0) + item.exams.length,
        0,
      ),
    [items],
  );

  const tabs: Array<{ key: MartialHubTab; label: string; badge?: number; icon: typeof LayoutDashboard }> = [
    { key: "all", label: "All", badge: batches.length, icon: LayoutDashboard },
    { key: "active", label: "Active Batches", badge: activeBatchesList.length, icon: Sparkles },
    { key: "upcoming", label: "Upcoming Batches", badge: upcomingBatchesList.length, icon: Calendar },
    { key: "bookings", label: "My Bookings", badge: items.length, icon: CalendarCheck },
    { key: "attendance", label: "Attendance", badge: totalAttendanceMarks, icon: QrCode },
    { key: "payments", label: "Payments", badge: paidOrders.length, icon: CreditCard },
    { key: "grading", label: "Belt Grading", badge: totalBeltRecords, icon: Award },
    { key: "reviews", label: "Reviews", badge: reviewsData.reviews.length, icon: Star },
  ];

  const showCatalogSection =
    activeTab === "all" || activeTab === "active" || activeTab === "upcoming";
  const showBookingsSection = activeTab === "bookings";

  return (
    <div className="space-y-6 pb-10">
      {/* Dark Navy Hero Banner matching Fitness & Wellness MemberDashboardShell */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-[#0f172a] px-6 py-5 text-white shadow-sm sm:px-7 sm:py-6">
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
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
              <Award className="h-3.5 w-3.5 text-[#F43F5E]" />
              Welcome back, {memberFirstName} · Martial Arts
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              My Training &amp; Live Batch Slots
            </h1>
            <p className="text-xs text-slate-300 sm:text-sm">
              Browse live centre batches, book training slots, complete Razorpay payments, unlock QR attendance passes, and review your trainers.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void syncAll(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs hover:bg-white/20"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin text-rose-300" : ""}`} />
              {syncing ? "Syncing…" : "Sync batches"}
            </button>
            <Link
              className="rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e11d48]"
              href="/centres/allcentres"
            >
              Browse Centres
            </Link>
          </div>
        </div>
      </div>

      {bannerMsg ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{bannerMsg}</span>
        </div>
      ) : null}

      {/* KPI Strip (using <div>, reserving <article> for booking cards) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-[#64748b]">Active Enrollments</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-[#64748b]">Pending Approval</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-[#64748b]">Ready for Razorpay</p>
          <p className="mt-1 text-2xl font-black text-[#e11d48]">{awaitingCount}</p>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-[#64748b]">Live Open Batches</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{batches.length}</p>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <p className="text-[11px] font-bold uppercase text-[#64748b]">Verified Check-Ins</p>
          <p className="mt-1 text-2xl font-black text-emerald-700">{totalPresentMarks}</p>
        </div>
      </div>

      {/* Fitness-Style Horizontal Sub-Page Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#e2e8f0] bg-white p-1.5 shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#0f172a] text-white shadow-xs"
                  : "text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-[#f43f5e]" : "text-[#64748b]"}`} />
              <span>{tab.label}</span>
              {typeof tab.badge === "number" ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? "bg-white/15 text-white" : "bg-[#f1f5f9] text-[#334155]"
                  }`}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 1. BATCH CATALOG SECTION (All shows Active + Upcoming only; Active Batches / Upcoming Batches filter by status) */}
      {showCatalogSection ? (
        <section className="space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                {activeTab === "upcoming"
                  ? "Upcoming Scheduled Batches"
                  : activeTab === "active"
                    ? "Active Batches"
                    : "Active & Upcoming Trainer Batches"}
              </div>
              <h2 className="mt-1.5 text-xl font-black text-[#0f172a]">
                {activeTab === "upcoming"
                  ? "Upcoming Batches"
                  : activeTab === "active"
                    ? "Active Programs & Batches"
                    : "Active & Upcoming Batches"}
              </h2>
              <p className="text-xs text-[#64748b]">
                Click View to inspect full batch details and QR pass status, or click Book Slot to request your training slot.
              </p>
            </div>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search batch, centre, or style"
              className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5 text-xs focus:border-[#f43f5e] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDisciplineFilter("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                disciplineFilter === "ALL"
                  ? "bg-[#f43f5e] text-white"
                  : "border border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
              }`}
            >
              All Disciplines
            </button>
            {disciplines.map((disc) => (
              <button
                key={disc}
                type="button"
                onClick={() => setDisciplineFilter(disc)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  disciplineFilter === disc
                    ? "bg-[#f43f5e] text-white"
                    : "border border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
                }`}
              >
                {disc}
              </button>
            ))}
          </div>

          {displayedCatalog.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-6 text-center text-sm text-[#64748b]">
              {activeTab === "upcoming"
                ? "No upcoming batches scheduled yet."
                : "No matching active batches right now. Check back shortly or browse all centres."}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {displayedCatalog.map((batch) => {
                const existingEnrollment = enrollmentByBatchId.get(batch.id);
                const isClosed = !batch.active || batch.status === "CLOSED";
                const disabledBook = isClosed || batch.isMinorRestricted || batch.seatsRemaining <= 0 || batch.status === "FULL";
                return (
                  <div
                    key={batch.id}
                    data-testid={`live-batch-card-${batch.id}`}
                    className="flex h-full flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-[#fffefe] p-5 shadow-xs transition hover:border-[#fda4af] hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-bold text-[#e11d48]">
                          {batch.discipline}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {batch.womenOnly ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              <ShieldCheck className="h-3 w-3" /> Women Only
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              batch.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700"
                                : batch.status === "UPCOMING"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {batch.status === "ACTIVE" ? "Open Now" : batch.status}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5">
                        <h3 className="text-lg font-extrabold text-[#0f172a]">{batch.name}</h3>
                        <p className="text-xs font-semibold text-[#64748b]">
                          {batch.centreName} · {batch.centreCity} · {batch.instructorName}
                        </p>
                      </div>

                      <div className="mt-3 space-y-1.5 rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-3 text-xs text-[#334155]">
                        <div className="flex items-start gap-2">
                          <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
                          <span>{batch.days.join(", ")}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
                          <span className="font-semibold text-[#0f172a]">
                            {batch.startTime}–{batch.endTime}
                          </span>
                          {batch.startDate ? <span className="text-[#64748b]">· Starts {batch.startDate}</span> : null}
                        </div>
                        {batch.location ? (
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
                            <span className="truncate">{batch.location}</span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between pt-1 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1 text-[#334155]">
                            <Users className="h-3.5 w-3.5 text-[#64748b]" />
                            {batch.seatsRemaining}/{batch.capacity} seats left
                          </span>
                          <span className="text-[#0f172a]">
                            {formatPaise(batch.monthlyFeeMinor)}/mo + {formatPaise(batch.admissionFeeMinor)} adm
                          </span>
                        </div>
                      </div>

                      {!isClosed && batch.upcomingSlots.length > 0 ? (
                        <div className="mt-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                            Next Live Slots
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {batch.upcomingSlots.slice(0, 3).map((slot) => (
                              <button
                                key={slot.date}
                                type="button"
                                disabled={disabledBook || Boolean(existingEnrollment)}
                                onClick={() => openSlotModal(batch, slot.date)}
                                className="rounded-lg border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-1 text-[11px] font-bold text-[#9f1239] transition hover:bg-[#ffe4e6] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {slot.isToday ? "Today" : slot.shortWeekday}, {slot.displayDate} · {slot.startTime}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#f1f5f9] pt-3">
                      <button
                        type="button"
                        onClick={() => openViewBatch(batch)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>

                      {existingEnrollment ? (
                        existingEnrollment.canPay ? (
                          <button
                            type="button"
                            disabled={quickPayBusyId === existingEnrollment.id}
                            onClick={() => void startQuickPayment(existingEnrollment.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            {quickPayBusyId === existingEnrollment.id ? "Opening Razorpay…" : "Pay via Razorpay"}
                          </button>
                        ) : existingEnrollment.applicationStatus === "PENDING_REVIEW" ? (
                          <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                            Request Sent
                          </span>
                        ) : (
                          <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                            Confirmed Enrolled
                          </span>
                        )
                      ) : isClosed ? (
                        <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                          Batch Closed
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={disabledBook}
                          onClick={() => openSlotModal(batch)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#e11d48] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {batch.isMinorRestricted ? "Adult Batch Only" : batch.seatsRemaining <= 0 ? "Batch Full" : "Book Slot"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* 2. MY BOOKINGS & ENROLLMENTS SECTION (<article> preserved strictly for E2E tests) */}
      {showBookingsSection ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-[#0f172a]">My Bookings &amp; Slot Requests</h2>
              <p className="text-xs text-[#64748b]">
                Track booking status, complete Razorpay payments after approval, and unlock your attendance QR &amp; session code.
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#fecdd3] bg-white p-8 text-center">
              <p className="font-semibold text-[#0f172a]">No applications yet.</p>
              <p className="mt-1 text-xs text-[#64748b]">
                Pick a batch card above to request a training slot or browse all verified centres.
              </p>
              <Link
                className="mt-3 inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white"
                href="/centres/allcentres"
              >
                Find a centre
              </Link>
            </div>
          ) : null}

          <div className="grid gap-4">
            {items.map((item) => {
              const slotDate = formatDateChip(item.proposedStart);
              const isPaid = item.paymentStatus === "PAID";
              const isUnlocked = Boolean(item.qrUnlocked && item.sessionCode);
              return (
                <article key={item.id} className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-[#0f172a]">{item.batch.name}</h3>
                      <p className="text-sm text-[#64748b]">
                        {item.centre.name} · {item.batch.discipline} · Ref:{" "}
                        <span className="font-mono">{item.reference}</span>
                      </p>
                      {slotDate ? (
                        <p className="mt-0.5 text-xs font-semibold text-[#334155]">
                          Requested Slot: <span className="text-[#0f172a]">{slotDate}</span> ·{" "}
                          {item.slotTime || `${item.batch.startTime}–${item.batch.endTime}`}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                      <span className="rounded-full bg-[#fff1f2] px-2.5 py-1 text-[#9f1239]">
                        {APP_STATUS_BADGE[item.applicationStatus] || item.applicationStatus}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[#0f172a]">
                        {ENROLL_STATUS_BADGE[item.enrollmentStatus] || item.enrollmentStatus}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                        {PAY_STATUS_BADGE[item.paymentStatus] || item.paymentStatus}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-[#334155]">
                    Current Belt/Rank: <strong>{item.currentRank}</strong> · Fee:{" "}
                    <strong>{item.amountMinor ? formatPaise(item.amountMinor) : "No charge"}</strong> · Attendance:{" "}
                    <strong>
                      {item.attendanceSummary.rate !== null
                        ? `${item.attendanceSummary.rate}% (${item.attendanceSummary.presentCount + item.attendanceSummary.lateCount}/${item.attendanceSummary.recordedCount})`
                        : "No recorded sessions yet"}
                    </strong>
                  </p>

                  {/* Locked vs Unlocked Attendance QR & Session Code */}
                  {isUnlocked ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Unlock className="h-4 w-4 shrink-0 text-emerald-700" />
                        <div>
                          <p className="font-bold text-emerald-950">Attendance QR Pass &amp; Session Code Unlocked</p>
                          <p className="text-emerald-800">
                            Session Code:{" "}
                            <span className="rounded bg-white px-2 py-0.5 font-mono font-bold text-[#0f172a]">
                              {item.sessionCode}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openViewEnrollment(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                      >
                        <QrCode className="h-3.5 w-3.5" /> Open Scanner &amp; QR
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-xs text-[#475569]">
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0 text-[#9f1239]" />
                        <span>
                          Attendance QR scanner &amp; session code stay locked until payment is completed.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openViewEnrollment(item)}
                        className="font-bold text-[#e11d48] hover:underline"
                      >
                        View Batch Details
                      </button>
                    </div>
                  )}

                  {item.canPay ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                      Trainer accepted your slot request! Click <strong>Complete payment</strong> below to confirm your seat via Razorpay and unlock QR attendance.
                    </div>
                  ) : null}

                  {item.batch.meetingLink ? (
                    <p className="text-xs text-[#0f172a]">
                      Live session link:{" "}
                      <a
                        href={item.batch.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#e11d48] underline"
                      >
                        {item.batch.meetingLink}
                      </a>
                    </p>
                  ) : null}

                  {item.rejectionReason ? (
                    <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#9f1239]">
                      <strong>Centre note:</strong> {item.rejectionReason}
                    </p>
                  ) : null}

                  {item.attendanceSummary.recentMarks.length > 0 ? (
                    <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Recent Attendance History</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {item.attendanceSummary.recentMarks.map((mark) => (
                          <span key={mark.id} className="rounded-lg border bg-white px-2.5 py-1 text-xs">
                            <strong>{mark.occurrenceDate}</strong> · {mark.status} ({mark.method})
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {item.exams.length > 0 ? (
                    <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Belt Assessments &amp; Promotions</p>
                      <div className="mt-1.5 space-y-1 text-xs text-[#334155]">
                        {item.exams.map((exam) => (
                          <p key={exam.id}>
                            Target: <strong>{exam.targetRank}</strong> ({exam.discipline}) · {exam.status}
                            {exam.overallScore !== null ? ` · Score ${exam.overallScore}%` : ""}
                            {exam.feedback ? ` · "${exam.feedback}"` : ""}
                          </p>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openViewEnrollment(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                    <Link className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold" href={`/centres/details/${item.centre.id}`}>
                      View centre
                    </Link>
                    {item.canPay ? <PayButton enrollmentId={item.id} /> : null}
                    {item.applicationStatus === "PENDING_REVIEW" || item.canPay ? (
                      <WithdrawApplicationButton enrollmentId={item.id} />
                    ) : null}
                    {isPaid || item.invoiceFileId ? (
                      <button
                        type="button"
                        onClick={() => setInvoiceItem(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        <FileText className="h-3.5 w-3.5" /> Download receipt
                      </button>
                    ) : null}
                    {isPaid && item.paymentOrderId ? (
                      <a
                        className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                        href={`/api/payments/orders/${item.paymentOrderId}/invoice`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="h-3.5 w-3.5" /> Tax Invoice PDF
                      </a>
                    ) : null}
                    {item.certificates.map((certificate) =>
                      certificate.fileId ? (
                        <a
                          key={certificate.id}
                          href={`/api/files/${certificate.fileId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239] hover:bg-[#ffe4e6]"
                        >
                          Download {certificate.rank} Certificate ({certificate.reference})
                        </a>
                      ) : (
                        <span key={certificate.id} className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239]">
                          {certificate.rank}
                        </span>
                      ),
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 3. ATTENDANCE TAB / CHECK-IN SECTION (Dedicated Attendance tab only) */}
      {activeTab === "attendance" ? (
        <section className="space-y-5">
          <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-[#0f172a]">Your Active Passes &amp; Live Attendance QR</h2>
                <p className="text-xs text-[#64748b]">
                  Batch QR passes &amp; session codes unlock automatically once you complete Razorpay payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void syncAll(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] px-3 py-1.5 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh attendance
              </button>
            </div>

            {unlockedEnrollments.length === 0 ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-[#fecdd3] bg-[#fff1f2]/50 p-5 text-xs text-[#9f1239]">
                <Lock className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold">Attendance Scanner &amp; Session Codes Locked</p>
                  <p className="mt-0.5 text-[#475569]">
                    Once your batch request is accepted and paid via Razorpay, your batch QR pass and session code appear right here automatically.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {unlockedEnrollments.map((enr) => (
                  <div key={enr.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <BatchQrImage sessionCode={enr.sessionCode!} />
                    <div className="flex-1 space-y-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                        <Unlock className="h-3 w-3" /> Paid Pass Unlocked
                      </span>
                      <p className="text-base font-extrabold text-[#0f172a]">{enr.batch.name}</p>
                      <p className="text-[#64748b]">
                        {enr.centre.name} · {enr.batch.startTime}–{enr.batch.endTime}
                      </p>
                      <div className="rounded-xl border border-[#e2e8f0] bg-white p-2.5">
                        <p className="text-[10px] font-bold uppercase text-[#64748b]">Session Check-In Code</p>
                        <p className="mt-0.5 font-mono text-sm font-black text-[#0f172a]">{enr.sessionCode}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copySessionCode(enr.sessionCode!)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {copiedCode === enr.sessionCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedCode === enr.sessionCode ? "Code Copied" : "Copy Code for Check-In"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6">
            <h2 className="font-bold text-[#0f172a]">Session Check-In (Code, QR PNG, or Camera)</h2>
            <p className="mb-3 text-sm text-[#64748b]">
              Enter your unlocked batch session code or scan/upload the trainer&apos;s QR code to mark real-time attendance.
            </p>
            <CheckInForm />
          </div>

          <div className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white">
            <div className="border-b border-[#f1f5f9] p-5">
              <h2 className="text-base font-black text-[#0f172a]">Full Attendance Log</h2>
              <p className="text-xs text-[#64748b]">Synced in real time across QR scans and desk roster marks.</p>
            </div>
            {items.every((i) => i.attendanceSummary.recentMarks.length === 0) ? (
              <p className="p-8 text-center text-sm text-[#64748b]">No attendance sessions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#f8fafc] uppercase text-[#64748b]">
                      <th className="p-3">Date</th>
                      <th className="p-3">Batch &amp; Centre</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Method</th>
                      <th className="p-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f5f9]">
                    {items.flatMap((enr) =>
                      enr.attendanceSummary.recentMarks.map((mark) => (
                        <tr key={mark.id}>
                          <td className="p-3 font-bold text-[#0f172a]">{mark.occurrenceDate}</td>
                          <td className="p-3">
                            <p className="font-semibold text-[#0f172a]">{enr.batch.name}</p>
                            <p className="text-[#64748b]">{enr.centre.name}</p>
                          </td>
                          <td className="p-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                mark.status === "PRESENT"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : mark.status === "LATE"
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {mark.status}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-[#334155]">{mark.method}</td>
                          <td className="p-3 text-[#64748b]">{mark.notes || "—"}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* 4. PAYMENTS TAB */}
      {activeTab === "payments" ? (
        <section className="space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6">
          <div>
            <h2 className="text-xl font-black text-[#0f172a]">Payments &amp; Enrollment Invoices</h2>
            <p className="text-xs text-[#64748b]">
              View Razorpay transactions, pay approved requests, inspect invoice details, and download tax PDFs.
            </p>
          </div>
          {items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#e2e8f0] p-8 text-center text-sm text-[#64748b]">
              No payment records yet. Payments unlock after a trainer accepts your batch slot request.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#e2e8f0]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] uppercase text-[#64748b]">
                    <th className="p-3">Reference</th>
                    <th className="p-3">Batch &amp; Centre</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Method</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Action &amp; Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e2e8f0]">
                  {items.map((item) => {
                    const paid = item.paymentStatus === "PAID";
                    return (
                      <tr key={item.id}>
                        <td className="p-3 font-mono font-semibold text-[#0f172a]">{item.reference}</td>
                        <td className="p-3">
                          <p className="font-bold text-[#0f172a]">{item.batch.name}</p>
                          <p className="text-[#64748b]">{item.centre.name} · {item.batch.discipline}</p>
                        </td>
                        <td className="p-3 font-black text-[#0f172a]">
                          {item.trial ? "Free Trial (₹0.00)" : formatPaise(item.amountMinor)}
                        </td>
                        <td className="p-3 font-semibold text-[#334155]">
                          {item.paymentProvider || (item.trial ? "TRIAL" : "RAZORPAY")}
                        </td>
                        <td className="p-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              paid
                                ? "bg-emerald-50 text-emerald-700"
                                : item.canPay
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {PAY_STATUS_BADGE[item.paymentStatus] || item.paymentStatus}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.canPay ? <PayButton enrollmentId={item.id} /> : null}
                            {paid && item.paymentOrderId ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setInvoiceItem(item)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 py-1 font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                                >
                                  <FileText className="h-3.5 w-3.5" /> Invoice
                                </button>
                                <a
                                  href={`/api/payments/orders/${item.paymentOrderId}/invoice`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0f172a] px-2.5 py-1 font-bold text-white"
                                >
                                  <Download className="h-3.5 w-3.5" /> PDF
                                </a>
                              </>
                            ) : null}
                            {paid || item.invoiceFileId ? (
                              <button
                                type="button"
                                onClick={() => setInvoiceItem(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 py-1 font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                              >
                                <FileText className="h-3.5 w-3.5" /> Receipt
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* 5. BELT GRADING TAB */}
      {activeTab === "grading" ? (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#0f172a]">Belt Grading &amp; Rank Progress</h2>
              <p className="text-xs text-[#64748b]">
                Belts assigned by your training centres, scheduled examinations, assessment scores, and downloadable certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void syncAll(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {gradingEnrollments.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-10 text-center">
              <Award className="mx-auto h-9 w-9 text-[#94a3b8]" />
              <h3 className="mt-3 text-base font-black text-[#0f172a]">No belt grading records yet</h3>
              <p className="mt-1 text-xs text-[#64748b]">
                Once your booking is confirmed and a trainer assigns a belt or schedules an examination, it will appear here in real time.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className="mt-4 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white hover:bg-[#e11d48]"
              >
                Browse Batches
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {gradingEnrollments.map((item) => {
                const beltHistory = item.beltProgress || [];
                return (
                  <article
                    key={item.id}
                    className="space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] px-3 py-1 text-xs font-bold text-white">
                            <Award className="h-3.5 w-3.5 text-amber-300" />
                            Current Belt: {item.currentRank}
                          </span>
                          <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                            {item.batch.discipline}
                          </span>
                        </div>
                        <h3 className="text-base font-black text-[#0f172a]">
                          {item.centre.name}
                          {item.centre.city ? ` · ${item.centre.city}` : ""}
                        </h3>
                        <p className="text-xs text-[#64748b]">
                          Batch: <strong className="text-[#334155]">{item.batch.name}</strong>
                          {item.batch.instructorName ? ` · Trainer: ${item.batch.instructorName}` : ""}
                        </p>
                      </div>
                      <Link
                        href={`/centres/details/${item.centre.id}`}
                        className="rounded-xl border border-[#e2e8f0] px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        View Centre
                      </Link>
                    </div>

                    {/* Assigned Belts History */}
                    <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                        Assigned Belts ({beltHistory.length})
                      </p>
                      {beltHistory.length === 0 ? (
                        <p className="mt-1.5 text-xs text-[#64748b]">
                          Current starting rank at {item.centre.name} is <strong>{item.currentRank}</strong>. No new belt promotions recorded yet.
                        </p>
                      ) : (
                        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                          {beltHistory.map((bp) => (
                            <div
                              key={bp.id}
                              className="flex items-start justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-white p-3"
                            >
                              <div>
                                <p className="text-sm font-black text-[#0f172a]">{bp.belt} Belt</p>
                                <p className="text-xs font-semibold text-[#e11d48]">
                                  Assigned by {item.centre.name}
                                </p>
                                {bp.notes ? (
                                  <p className="mt-0.5 text-[11px] text-[#64748b]">{bp.notes}</p>
                                ) : null}
                              </div>
                              {bp.awardedAt ? (
                                <span className="shrink-0 rounded-lg bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                                  {formatDateChip(bp.awardedAt)}
                                </span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Belt Examinations & Scores */}
                    {item.exams.length > 0 ? (
                      <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                          Belt Examinations &amp; Scores ({item.exams.length})
                        </p>
                        <div className="mt-2.5 space-y-2">
                          {item.exams.map((exam) => (
                            <div
                              key={exam.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-white p-3 text-xs"
                            >
                              <div>
                                <p className="font-bold text-[#0f172a]">
                                  {exam.currentRank ? `${exam.currentRank} → ` : "Target: "}
                                  {exam.targetRank} ({exam.discipline})
                                </p>
                                <p className="text-[#64748b]">
                                  Centre: {item.centre.name}
                                  {exam.examDate ? ` · Exam Date: ${formatDateChip(exam.examDate)}` : ""}
                                  {exam.examinerName ? ` · Examiner: ${exam.examinerName}` : ""}
                                </p>
                                {exam.feedback ? (
                                  <p className="mt-0.5 italic text-[#475569]">&ldquo;{exam.feedback}&rdquo;</p>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-2">
                                {exam.overallScore !== null ? (
                                  <span className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 font-bold text-[#0f172a]">
                                    Score: {exam.overallScore}%
                                  </span>
                                ) : null}
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    exam.status === "PROMOTED"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : exam.status === "FAILED"
                                        ? "bg-rose-50 text-rose-700"
                                        : "bg-amber-50 text-amber-800"
                                  }`}
                                >
                                  {exam.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {/* Certificates */}
                    {item.certificates.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {item.certificates.map((certificate) =>
                          certificate.fileId ? (
                            <a
                              key={certificate.id}
                              href={`/api/files/${certificate.fileId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239] hover:bg-[#ffe4e6]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download {certificate.rank} Certificate ({certificate.reference})
                            </a>
                          ) : (
                            <span
                              key={certificate.id}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-bold text-[#9f1239]"
                            >
                              <Award className="h-3.5 w-3.5" />
                              {certificate.rank} ({certificate.reference})
                            </span>
                          ),
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* 6. REVIEWS TAB (Rate & Review Trainer + View Trainer Replies) */}
      {activeTab === "reviews" ? (
        <section className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6 lg:col-span-5">
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Rate &amp; Review Your Centre</h2>
              <p className="mt-0.5 text-xs text-[#64748b]">
                Reviews unlock automatically once your attendance has been checked in (Present/Late) at a centre.
              </p>
            </div>
            {reviewsData.eligibleCentres.length === 0 ? (
              <div className="space-y-2 rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-5 text-center text-xs">
                <ShieldCheck className="mx-auto h-7 w-7 text-[#64748b]" />
                <p className="font-bold text-[#0f172a]">
                  {reviewsData.reviews.length > 0
                    ? "All attended centres reviewed"
                    : "Check in to a session first"}
                </p>
                <p className="text-[#64748b]">
                  {reviewsData.reviews.length > 0
                    ? "Thank you! You can see your published ratings and any trainer replies on the right."
                    : "After paying for a batch, check in via the Attendance QR/Code to unlock rating and reviews."}
                </p>
                {reviewsData.reviews.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab("attendance")}
                    className="mt-2 rounded-xl bg-[#f43f5e] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    Go to Attendance &amp; QR Check-In
                  </button>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-3 text-xs">
                <label className="block font-bold text-[#0f172a]">
                  Attended Centre
                  <select
                    value={reviewCentreId}
                    onChange={(e) => setReviewCentreId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 font-semibold"
                  >
                    {reviewsData.eligibleCentres.map((c) => (
                      <option key={c.centreId} value={c.centreId}>
                        {c.centreName} ({c.batches.join(", ")})
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <span className="block font-bold text-[#0f172a]">Star Rating</span>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setReviewRating(val)}
                        aria-label={`Rate ${val} stars`}
                        className={`rounded-lg border p-2 transition ${
                          val <= reviewRating
                            ? "border-amber-300 bg-amber-50 text-amber-500"
                            : "border-[#e2e8f0] bg-white text-slate-300"
                        }`}
                      >
                        <Star className={`h-4 w-4 ${val <= reviewRating ? "fill-amber-400 text-amber-500" : ""}`} />
                      </button>
                    ))}
                    <span className="ml-2 font-bold text-[#0f172a]">{reviewRating} / 5</span>
                  </div>
                </div>

                <label className="block font-bold text-[#0f172a]">
                  Written Feedback (Min 10 characters)
                  <textarea
                    rows={4}
                    required
                    minLength={10}
                    maxLength={1000}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your feedback on coaching, discipline structure, and safety…"
                    className="mt-1 w-full rounded-xl border border-[#e2e8f0] p-2.5 text-xs font-normal"
                  />
                </label>
                {reviewError ? <p className="rounded-xl bg-[#fff1f2] p-2.5 font-semibold text-[#e11d48]">{reviewError}</p> : null}
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="w-full rounded-xl bg-[#f43f5e] py-2.5 font-bold text-white hover:bg-[#e11d48] disabled:opacity-60"
                >
                  {reviewBusy ? "Publishing…" : "Submit Verified Review"}
                </button>
              </form>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
              <div>
                <h2 className="text-base font-black text-[#0f172a]">Your Reviews &amp; Trainer Replies</h2>
                <p className="text-xs text-[#64748b]">All ratings you submitted and responses from the centre.</p>
              </div>
              <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
                {reviewsData.reviews.length} total
              </span>
            </div>

            {reviewsData.reviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] p-8 text-center text-xs text-[#64748b]">
                You haven&apos;t submitted any Martial Arts reviews yet.
              </div>
            ) : (
              <div className="space-y-3">
                {reviewsData.reviews.map((rev) => (
                  <div key={rev.id} className="space-y-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#0f172a]">{rev.centreName}</p>
                        <p className="text-[11px] text-[#64748b]">
                          {new Date(rev.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                      </div>
                      <span className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 font-bold text-amber-600">
                        {rev.rating} ★
                      </span>
                    </div>
                    <p className="text-[#334155]">{rev.comment}</p>
                    {rev.reply ? (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-950">
                        <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                        <div>
                          <p className="font-bold text-emerald-800">Trainer / Centre Reply</p>
                          <p className="mt-0.5">{rev.reply}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] italic text-[#64748b]">Awaiting reply from centre trainer.</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* VIEW BATCH DETAILS & QR LOCK/UNLOCK MODAL */}
      {viewTarget ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/55 p-4 backdrop-blur-xs"
          onClick={() => setViewTarget(null)}
        >
          <div
            className="w-full max-w-xl space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] pb-3">
              <div>
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                  {viewTarget.discipline} · {viewTarget.status}
                </span>
                <h3 className="mt-1.5 text-xl font-black text-[#0f172a]">{viewTarget.name}</h3>
                <p className="text-xs font-semibold text-[#64748b]">
                  {viewTarget.centreName} ({viewTarget.centreCity}) · {viewTarget.instructorName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close view modal"
                onClick={() => setViewTarget(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-bold uppercase tracking-wider text-[#64748b]">Training Days</p>
                <p className="mt-0.5 font-semibold text-[#0f172a]">{viewTarget.days.join(", ")}</p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-[#64748b]">Session Time</p>
                <p className="mt-0.5 font-semibold text-[#0f172a]">
                  {viewTarget.startTime}–{viewTarget.endTime}
                  {viewTarget.startDate ? ` (Starts ${viewTarget.startDate})` : ""}
                </p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-[#64748b]">Location / Mode</p>
                <p className="mt-0.5 font-semibold text-[#0f172a]">
                  {viewTarget.trainingMode === "ONLINE" ? "Live Virtual" : viewTarget.location || "Offline Studio"}
                </p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-[#64748b]">Fee Breakdown</p>
                <p className="mt-0.5 font-semibold text-[#0f172a]">
                  {formatPaise(viewTarget.monthlyFeeMinor)} monthly + {formatPaise(viewTarget.admissionFeeMinor)} adm
                </p>
              </div>
            </div>

            {/* Locked vs Unlocked Attendance QR & Session Code */}
            {viewTarget.qrUnlocked && viewTarget.sessionCode ? (
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <BatchQrImage sessionCode={viewTarget.sessionCode} />
                <div className="flex-1 space-y-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                    <Unlock className="h-3 w-3" /> Attendance Pass Unlocked
                  </span>
                  <p className="font-bold text-[#0f172a]">Session Check-In Code</p>
                  <p className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 font-mono text-sm font-black text-[#0f172a]">
                    {viewTarget.sessionCode}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copySessionCode(viewTarget.sessionCode!)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white px-3 py-1.5 font-bold text-[#0f172a]"
                    >
                      {copiedCode === viewTarget.sessionCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedCode === viewTarget.sessionCode ? "Copied" : "Copy Code"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewTarget(null);
                        setActiveTab("attendance");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0f172a] px-3 py-1.5 font-bold text-white"
                    >
                      <QrCode className="h-3.5 w-3.5" /> Open Check-In Scanner
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#fecdd3] bg-[#fff1f2]/60 p-6 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-full bg-white text-[#e11d48] shadow-xs">
                  <Lock className="h-6 w-6" />
                </div>
                <h4 className="mt-3 text-sm font-extrabold text-[#0f172a]">
                  Scanner &amp; Session Code Locked
                </h4>
                <p className="mt-1 max-w-sm text-xs text-[#64748b]">
                  To protect training access, the live QR scanner and session check-in code remain hidden until your booking is accepted and paid via Razorpay.
                </p>
                {viewTarget.enrollment?.canPay ? (
                  <button
                    type="button"
                    onClick={() => {
                      const enrId = viewTarget.enrollment!.id;
                      setViewTarget(null);
                      void startQuickPayment(enrId);
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Pay via Razorpay to Unlock
                  </button>
                ) : viewTarget.batch && !viewTarget.enrollment && viewTarget.batch.status !== "CLOSED" ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetBatch = viewTarget.batch!;
                      setViewTarget(null);
                      openSlotModal(targetBatch);
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white hover:bg-[#e11d48]"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Book Slot to Request Access
                  </button>
                ) : null}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#334155]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* PAYMENT INVOICE PREVIEW MODAL */}
      {invoiceItem ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
          onClick={() => setInvoiceItem(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#f1f5f9] pb-3">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Paid Enrollment Receipt
                </span>
                <h3 className="mt-1 text-lg font-black text-[#0f172a]">Fight D Fear — Payment Receipt</h3>
                <p className="text-xs text-[#64748b]">
                  {invoiceItem.centre.name} · Ref {invoiceItem.reference || invoiceItem.id}
                </p>
              </div>
              <button type="button" onClick={() => setInvoiceItem(null)} className="rounded-lg p-1 text-[#64748b]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748b]">Receipt / Invoice No.</span>
                <span className="font-mono font-bold text-[#0f172a]">{invoiceItem.invoiceNumber || invoiceItem.reference || invoiceItem.id.slice(0, 10).toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Academy / Centre</span>
                <span className="font-bold text-[#0f172a]">{invoiceItem.centre.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Program / Batch</span>
                <span className="font-bold text-[#0f172a]">{invoiceItem.batch.name} ({invoiceItem.batch.discipline})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Schedule &amp; Slot</span>
                <span className="font-semibold text-[#334155]">
                  {invoiceItem.proposedStart ? `${invoiceItem.proposedStart} · ` : ""}
                  {invoiceItem.slotTime || `${invoiceItem.batch.startTime}–${invoiceItem.batch.endTime}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748b]">Payment Method</span>
                <span className="font-bold text-[#0f172a]">{invoiceItem.paymentProvider || "RAZORPAY"}</span>
              </div>
              {invoiceItem.providerPaymentId ? (
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Transaction ID</span>
                  <span className="font-mono font-semibold text-[#0f172a]">{invoiceItem.providerPaymentId}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-[#64748b]">Status</span>
                <span className="font-bold text-emerald-700">{invoiceItem.paymentStatus || "PAID"}</span>
              </div>
              <div className="flex justify-between border-t border-[#e2e8f0] pt-2 text-sm font-black text-[#0f172a]">
                <span>Total Paid</span>
                <span className="text-emerald-700">{formatPaise(invoiceItem.amountMinor)}</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvoiceItem(null)}
                className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") window.print();
                }}
                className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
              >
                Print Receipt
              </button>
              {invoiceItem.paymentOrderId ? (
                <a
                  href={`/api/payments/orders/${invoiceItem.paymentOrderId}/invoice`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Download Invoice PDF
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* SLOT BOOKING REQUEST MODAL */}
      {bookingBatch ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#0f172a]/50 p-4 backdrop-blur-xs"
          onClick={() => setBookingBatch(null)}
        >
          <form
            onSubmit={submitSlotBooking}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#f1f5f9] pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#e11d48]">
                  {bookingBatch.discipline} · {bookingBatch.centreName}
                </span>
                <h3 className="text-xl font-black text-[#0f172a]">Request Training Slot — {bookingBatch.name}</h3>
                <p className="text-xs text-[#64748b]">
                  {bookingBatch.startTime}–{bookingBatch.endTime} · {bookingBatch.days.join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingBatch(null)}
                aria-label="Close slot booking modal"
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                Choose Upcoming Date &amp; Time Slot
              </p>
              {bookingBatch.upcomingSlots.length > 0 ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {bookingBatch.upcomingSlots.map((slot) => {
                    const active = selectedDate === slot.date;
                    return (
                      <button
                        key={slot.date}
                        type="button"
                        onClick={() => setSelectedDate(slot.date)}
                        className={`rounded-xl border p-2.5 text-left text-xs transition ${
                          active
                            ? "border-[#f43f5e] bg-[#fff1f2] text-[#9f1239] ring-1 ring-[#f43f5e]"
                            : "border-[#e2e8f0] bg-white text-[#334155] hover:border-[#fda4af]"
                        }`}
                      >
                        <p className="font-bold">
                          {slot.isToday ? "Today" : slot.weekday}, {slot.displayDate}
                        </p>
                        <p className="text-[11px] opacity-80">
                          {slot.startTime}–{slot.endTime} ({slot.date})
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                  className="mt-2 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm"
                />
              )}
            </div>

            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
              <div className="flex justify-between text-[#334155]">
                <span>Monthly training fee</span>
                <span className="font-semibold">{formatPaise(bookingBatch.monthlyFeeMinor)}</span>
              </div>
              <div className="mt-1 flex justify-between text-[#334155]">
                <span>Admission fee</span>
                <span className="font-semibold">{formatPaise(bookingBatch.admissionFeeMinor)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#e2e8f0] pt-2 text-sm font-black text-[#0f172a]">
                <span>Payable on Razorpay after approval</span>
                <span>{trial ? "₹0.00 (Free Trial)" : formatPaise(bookingBatch.totalMinor)}</span>
              </div>
            </div>

            <label className="block text-xs font-bold text-[#334155]">
              Training goal (optional)
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Self-defense & belt progression"
                className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm font-normal"
              />
            </label>

            {bookingBatch.freeTrial ? (
              <label className="flex items-center gap-2 text-xs font-semibold text-[#334155]">
                <input type="checkbox" checked={trial} onChange={(e) => setTrial(e.target.checked)} />
                Request free trial demonstration instead of paid batch
              </label>
            ) : null}

            <label className="flex items-start gap-2 text-xs text-[#475569]">
              <input type="checkbox" checked={declarations} onChange={(e) => setDeclarations(e.target.checked)} />
              <span>
                Send my slot request to <strong>{bookingBatch.centreName}</strong>. Once accepted, complete Razorpay payment to unlock QR attendance.
              </span>
            </label>

            {modalError ? (
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs font-semibold text-[#e11d48]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBookingBatch(null)}
                className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#334155] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#f43f5e] px-5 py-2 text-xs font-bold text-white hover:bg-[#e11d48] disabled:opacity-60"
              >
                {submitting ? "Sending request…" : "Send Slot Request"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
