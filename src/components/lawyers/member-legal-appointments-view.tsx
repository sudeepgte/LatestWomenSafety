"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  FileDown,
  FileText,
  History,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { cancellationDecision } from "@/lib/booking-state";
import { formatPaise } from "@/lib/money";
import { ReviewForm } from "@/components/forms/review-form";
import { useToasts } from "@/components/ui/toast";

export type LegalConsultationItem = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  amountMinor: number;
  mode: string | null;
  cancelReason: string | null;
  meetingLink: string | null;
  createdAt: string;
  updatedAt: string;
  provider: {
    id: string;
    name: string;
    lawyerProfile: {
      practiceAreas: string;
      city: string;
      officeAddress: string;
      professionalData: unknown;
    } | null;
  };
  legalMatter: {
    id: string;
    matterNumber: string;
    title: string;
    category: string;
    description: string | null;
    status: string;
    conflictStatus: string;
    documents?: Array<{
      id: string;
      fileId: string;
      file?: {
        id: string;
        fileName: string;
        mimeType: string;
      } | null;
    }>;
  } | null;
  paymentOrder: {
    id: string;
    status: string;
    amountMinor: number;
    provider: string;
    providerPaymentId?: string | null;
    paidAt?: string | null;
    createdAt?: string;
    refunds: Array<{
      id: string;
      status: string;
      amountMinor: number;
      reason?: string;
      createdAt?: string;
    }>;
  } | null;
  review: {
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    doctorReply: string | null;
    doctorRepliedAt: string | null;
    createdAt: string;
  } | null;
};

type CategoryKey = "all" | "upcoming" | "pending" | "completed" | "cancelled";
type DateRangeKey = "all" | "today" | "next7" | "next30" | "past30";
type SortKey = "newest" | "oldest" | "soonest";

type SlotItem = {
  start: string;
  end: string;
};

const CATEGORY_TABS: Array<{ key: CategoryKey; label: string }> = [
  { key: "all", label: "All Appointments" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function isUpcomingStatus(status: string) {
  return status === "CONFIRMED" || status === "IN_PROGRESS";
}

function isPendingStatus(status: string) {
  return status === "PENDING" || status === "PENDING_PAYMENT";
}

function isCompletedStatus(status: string) {
  return status === "COMPLETED";
}

function isCancelledStatus(status: string) {
  return status === "CANCELLED" || status === "REJECTED" || status === "REFUNDED" || status === "NO_SHOW";
}

function humanMode(mode: string | null | undefined): string {
  if (mode === "IN_PERSON") return "In-Person Consultation";
  return "Online Consultation";
}

function isOnlineMode(mode: string | null | undefined): boolean {
  return mode !== "IN_PERSON";
}

function humanAppointmentStatus(status: string): string {
  if (status === "CONFIRMED") return "Appointment Confirmed";
  if (status === "PENDING") return "Awaiting Confirmation";
  if (status === "PENDING_PAYMENT") return "Awaiting Payment";
  if (status === "COMPLETED") return "Consultation Completed";
  if (status === "CANCELLED") return "Appointment Cancelled";
  if (status === "REJECTED") return "Appointment Declined";
  if (status === "REFUNDED") return "Appointment Refunded";
  if (status === "RESCHEDULED") return "Appointment Rescheduled";
  if (status === "IN_PROGRESS") return "Consultation in Progress";
  if (status === "NO_SHOW") return "Missed Appointment";
  return status;
}

function humanPaymentStatus(item: LegalConsultationItem): string {
  if (item.amountMinor === 0 && !item.paymentOrder) return "Free Consultation";
  const refundStatus = item.paymentOrder?.refunds?.[0]?.status;
  if (refundStatus === "PENDING") return "Refund Pending";
  if (refundStatus === "REFUNDED" || item.paymentOrder?.status === "REFUNDED") return "Payment Refunded";
  const status = item.paymentOrder?.status;
  if (!status) return isCancelledStatus(item.status) ? "Payment Not Completed" : "Awaiting Payment";
  if (status === "PAID") return "Payment Successful";
  if (status === "FAILED") return "Payment Failed";
  if (status === "CREATED" || status === "PENDING") {
    return isCancelledStatus(item.status) ? "Payment Not Completed" : "Awaiting Payment";
  }
  return status;
}

function appointmentBadgeClasses(status: string): string {
  if (status === "CONFIRMED" || status === "COMPLETED") {
    return "border-emerald-200 bg-[#ECFDF5] text-[#059669]";
  }
  if (status === "IN_PROGRESS" || status === "RESCHEDULED") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (status === "PENDING" || status === "PENDING_PAYMENT") {
    return "border-amber-200 bg-amber-50 text-[#D97706]";
  }
  return "border-rose-200 bg-[#FFF1F2] text-[#DC2626]";
}

function paymentBadgeClasses(item: LegalConsultationItem): string {
  const refundStatus = item.paymentOrder?.refunds?.[0]?.status;
  if (refundStatus === "REFUNDED" || item.paymentOrder?.status === "REFUNDED") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (refundStatus === "PENDING") {
    return "border-amber-200 bg-amber-50 text-[#D97706]";
  }
  const status = item.paymentOrder?.status;
  if (status === "PAID" || (item.amountMinor === 0 && !isCancelledStatus(item.status))) {
    return "border-emerald-200 bg-[#ECFDF5] text-[#059669]";
  }
  if (status === "FAILED") {
    return "border-rose-200 bg-[#FFF1F2] text-[#DC2626]";
  }
  if (isCancelledStatus(item.status) || item.status === "RESCHEDULED") {
    return "border-slate-200 bg-slate-100 text-[#64748B]";
  }
  return "border-amber-200 bg-amber-50 text-[#D97706]";
}

function formatIstDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatIstDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function istCalendarParts(iso: string): { month: string; day: string; weekday: string; ymd: string } {
  const d = new Date(iso);
  const month = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" })
    .format(d)
    .toUpperCase();
  const day = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit" }).format(d);
  const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(d);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
  return { month, day, weekday, ymd };
}

function formatDateChipLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(Date.UTC(y, (m || 1) - 1, d || 1, 6, 0, 0)));
}

function displayLawyerName(name: string): string {
  return name.trim().startsWith("Adv.") ? name.trim() : `Adv. ${name.trim()}`;
}

function initialsOf(name: string): string {
  const clean = name.replace(/^Adv\.\s*/i, "").trim();
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function extractLawyerMeta(item: LegalConsultationItem): {
  avatarFileId: string | null;
  languages: string[];
  practiceAreaLabel: string;
} {
  const pd = (item.provider.lawyerProfile?.professionalData &&
  typeof item.provider.lawyerProfile.professionalData === "object"
    ? item.provider.lawyerProfile.professionalData
    : null) as {
    personal?: { avatarFileId?: string; languages?: unknown };
    practice?: { areas?: unknown };
  } | null;

  const avatarFileId = pd?.personal?.avatarFileId || null;
  const languages = Array.isArray(pd?.personal?.languages)
    ? pd.personal.languages.filter((l): l is string => typeof l === "string" && l.trim().length > 0)
    : [];

  let practiceAreaLabel = item.legalMatter?.category?.trim() || "";
  if (!practiceAreaLabel && Array.isArray(pd?.practice?.areas)) {
    const firstArea = pd.practice.areas.find((a): a is string => typeof a === "string" && a.trim().length > 0);
    if (firstArea) practiceAreaLabel = firstArea.trim();
  }
  if (!practiceAreaLabel) {
    practiceAreaLabel =
      item.provider.lawyerProfile?.practiceAreas?.split(",")[0]?.trim() || "Legal Consultation";
  }

  return { avatarFileId, languages, practiceAreaLabel };
}

function canChatWithLawyer(item: LegalConsultationItem): boolean {
  if (!["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(item.status)) return false;
  if (item.amountMinor > 0 && item.paymentOrder && item.paymentOrder.status !== "PAID") return false;
  return true;
}

function shortRef(id: string): string {
  return `FDF-${id.slice(-8).toUpperCase()}`;
}

function officeMapsUrl(item: LegalConsultationItem): string | null {
  const query = [item.provider.lawyerProfile?.officeAddress, item.provider.lawyerProfile?.city]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function MemberLegalAppointmentsView({
  initialItems,
  initialTab = "all",
  cancelWindowHours,
}: {
  initialItems: LegalConsultationItem[];
  initialTab?: string;
  cancelWindowHours: number;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const normalizedInitialTab: CategoryKey = CATEGORY_TABS.some((t) => t.key === initialTab)
    ? (initialTab as CategoryKey)
    : "all";

  const [items, setItems] = useState<LegalConsultationItem[]>(initialItems);
  const [activeTab, setActiveTab] = useState<CategoryKey>(normalizedInitialTab);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [detailsItem, setDetailsItem] = useState<LegalConsultationItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const detailsCloseRef = useRef<HTMLButtonElement | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<LegalConsultationItem | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [rescheduleSuccess, setRescheduleSuccess] = useState<{
    lawyerName: string;
    when: string;
    mode: string | null;
  } | null>(null);

  const [cancelTarget, setCancelTarget] = useState<LegalConsultationItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState<{
    lawyerName: string;
    when: string;
  } | null>(null);

  const [reviewTarget, setReviewTarget] = useState<LegalConsultationItem | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const refreshAppointments = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      setLoadError(null);
      try {
        const fresh = await api<LegalConsultationItem[]>("/api/lawyer/consultations/me");
        setItems(fresh);
        router.refresh();
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : "Could not load legal appointments.");
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [router],
  );

  const openDetails = useCallback((item: LegalConsultationItem, trigger?: HTMLElement | null) => {
    detailsTriggerRef.current = trigger || null;
    setDetailsItem(item);
    setOpenMenuId(null);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsItem(null);
    detailsTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!detailsItem) return;
    detailsCloseRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDetails();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailsItem, closeDetails]);

  const counts = useMemo(() => {
    return {
      all: items.length,
      upcoming: items.filter((i) => isUpcomingStatus(i.status)).length,
      pending: items.filter((i) => isPendingStatus(i.status)).length,
      completed: items.filter((i) => isCompletedStatus(i.status)).length,
      cancelled: items.filter((i) => isCancelledStatus(i.status)).length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const todayYmd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
    const nowMs = now.getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    const list = items.filter((item) => {
      if (activeTab === "upcoming" && !isUpcomingStatus(item.status)) return false;
      if (activeTab === "pending" && !isPendingStatus(item.status)) return false;
      if (activeTab === "completed" && !isCompletedStatus(item.status)) return false;
      if (activeTab === "cancelled" && !isCancelledStatus(item.status)) return false;

      if (modeFilter !== "all" && item.mode !== modeFilter) return false;

      if (paymentFilter !== "all") {
        const payStatus = item.paymentOrder?.status;
        const refundStatus = item.paymentOrder?.refunds?.[0]?.status;
        if (paymentFilter === "PAID" && payStatus !== "PAID") return false;
        if (paymentFilter === "AWAITING" && (payStatus === "PAID" || payStatus === "REFUNDED" || payStatus === "FAILED")) {
          return false;
        }
        if (paymentFilter === "REFUNDED" && payStatus !== "REFUNDED" && refundStatus !== "REFUNDED") return false;
        if (paymentFilter === "FAILED" && payStatus !== "FAILED") return false;
      }

      if (dateRange !== "all") {
        const startsMs = new Date(item.startsAt).getTime();
        const itemYmd = istCalendarParts(item.startsAt).ymd;
        if (dateRange === "today" && itemYmd !== todayYmd) return false;
        if (dateRange === "next7" && (startsMs < nowMs - dayMs || startsMs > nowMs + 7 * dayMs)) return false;
        if (dateRange === "next30" && (startsMs < nowMs - dayMs || startsMs > nowMs + 30 * dayMs)) return false;
        if (dateRange === "past30" && (startsMs > nowMs || startsMs < nowMs - 30 * dayMs)) return false;
      }

      if (q) {
        const meta = extractLawyerMeta(item);
        const haystack = [
          displayLawyerName(item.provider.name),
          meta.practiceAreaLabel,
          item.provider.lawyerProfile?.city || "",
          item.id,
          shortRef(item.id),
          item.legalMatter?.matterNumber || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      }
      if (sortBy === "soonest") {
        const aFuture = new Date(a.startsAt).getTime() >= nowMs && isUpcomingStatus(a.status);
        const bFuture = new Date(b.startsAt).getTime() >= nowMs && isUpcomingStatus(b.status);
        if (aFuture && !bFuture) return -1;
        if (!aFuture && bFuture) return 1;
        if (aFuture && bFuture) return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, activeTab, search, dateRange, modeFilter, paymentFilter, sortBy]);

  const hasActiveFilters =
    activeTab !== "all" ||
    search.trim().length > 0 ||
    dateRange !== "all" ||
    modeFilter !== "all" ||
    paymentFilter !== "all";

  function clearFilters() {
    setActiveTab("all");
    setSearch("");
    setDateRange("all");
    setModeFilter("all");
    setPaymentFilter("all");
    setSortBy("newest");
  }

  // Load slots for Reschedule modal
  useEffect(() => {
    if (!rescheduleTarget) return;
    let active = true;
    setSlotsLoading(true);
    setRescheduleError(null);
    setSelectedSlot(null);

    api<SlotItem[]>(`/api/marketplace/providers/${rescheduleTarget.provider.id}/slots`)
      .then((res) => {
        if (!active) return;
        const future = (res || []).filter((s) => new Date(s.start).getTime() > Date.now());
        setSlots(future);
        if (future.length > 0) {
          setSelectedDate(istCalendarParts(future[0].start).ymd);
        } else {
          setSelectedDate("");
        }
      })
      .catch((err) => {
        if (!active) return;
        setRescheduleError(err instanceof Error ? err.message : "Could not load available slots.");
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rescheduleTarget]);

  const groupedSlots = useMemo(() => {
    const map = new Map<string, SlotItem[]>();
    for (const s of slots) {
      const key = istCalendarParts(s.start).ymd;
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [slots]);

  const slotDates = useMemo(() => Array.from(groupedSlots.keys()), [groupedSlots]);
  const daySlots = useMemo(
    () => (selectedDate ? groupedSlots.get(selectedDate) || [] : []),
    [groupedSlots, selectedDate],
  );

  async function confirmReschedule() {
    if (!rescheduleTarget || !selectedSlot) return;
    setRescheduling(true);
    setRescheduleError(null);
    try {
      await api(`/api/bookings/${rescheduleTarget.id}/reschedule`, {
        method: "POST",
        body: JSON.stringify({
          startsAt: selectedSlot.start,
          endsAt: selectedSlot.end,
        }),
      });
      const lawyerName = displayLawyerName(rescheduleTarget.provider.name);
      const when = `${formatIstDate(selectedSlot.start)} · ${formatIstTime(selectedSlot.start)}`;
      const mode = rescheduleTarget.mode;
      setRescheduleTarget(null);
      setDetailsItem(null);
      setRescheduleSuccess({ lawyerName, when, mode });
      push("Appointment Rescheduled Successfully!", "ok");
      await refreshAppointments(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reschedule appointment.";
      setRescheduleError(msg);
      push(msg, "err");
    } finally {
      setRescheduling(false);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by member from My Legal Appointments",
        }),
      });
      const lawyerName = displayLawyerName(cancelTarget.provider.name);
      const when = `${formatIstDate(cancelTarget.startsAt)}, ${formatIstTime(cancelTarget.startsAt)}`;
      setCancelTarget(null);
      setCancelReason("");
      setDetailsItem(null);
      setCancelSuccess({ lawyerName, when });
      push("Appointment Cancelled Successfully", "ok");
      await refreshAppointments(true);
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not cancel appointment.", "err");
    } finally {
      setCancelling(false);
    }
  }

  async function copyRef(refId: string) {
    try {
      await navigator.clipboard.writeText(refId);
      setCopiedId(refId);
      push("Appointment reference copied.", "ok");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      push("Copy is unavailable in this browser.", "err");
    }
  }

  const statCards: Array<{
    key: CategoryKey;
    label: string;
    value: number;
    desc: string;
    icon: typeof Calendar;
    accent: string;
    iconBg: string;
  }> = [
    {
      key: "all",
      label: "Total Appointments",
      value: counts.all,
      desc: "All recorded consultations",
      icon: Calendar,
      accent: "border-t-[#F43F5E]",
      iconBg: "bg-[#FFF1F2] text-[#F43F5E]",
    },
    {
      key: "upcoming",
      label: "Upcoming",
      value: counts.upcoming,
      desc: "Confirmed & active sessions",
      icon: CalendarCheck2,
      accent: "border-t-[#0F172A]",
      iconBg: "bg-slate-100 text-[#0F172A]",
    },
    {
      key: "pending",
      label: "Pending",
      value: counts.pending,
      desc: "Awaiting payment or approval",
      icon: CalendarClock,
      accent: "border-t-[#D97706]",
      iconBg: "bg-amber-50 text-[#D97706]",
    },
    {
      key: "completed",
      label: "Completed",
      value: counts.completed,
      desc: "Finished consultations",
      icon: CheckCircle2,
      accent: "border-t-[#059669]",
      iconBg: "bg-[#ECFDF5] text-[#059669]",
    },
    {
      key: "cancelled",
      label: "Cancelled",
      value: counts.cancelled,
      desc: "Cancelled or refunded",
      icon: CalendarX2,
      accent: "border-t-[#DC2626]",
      iconBg: "bg-[#FFF1F2] text-[#DC2626]",
    },
  ];

  const cancelDecisionInfo = cancelTarget
    ? cancelTarget.status === "PENDING_PAYMENT"
      ? { allowed: true, refundEligible: false, isUnpaid: true }
      : {
          ...cancellationDecision(new Date(cancelTarget.startsAt), new Date(), cancelWindowHours),
          isUnpaid: false,
        }
    : null;

  return (
    <div className="w-full min-w-0 space-y-6 animate-in fade-in duration-200">
      {/* 1. Compact Legal Hero Header (Matches Doctor Module) */}
      <header className="relative overflow-hidden rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-xs sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full border border-[#FECDD3]/60 bg-[#FFE4E6]/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 right-20 h-28 w-28 rounded-full border border-[#FECDD3]/50 bg-[#FFF1F2]/70"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FECDD3] bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#E11D48]">
              <Scale className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>Confidential Legal Workspace</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              My Legal Appointments
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#64748B]">
              Manage your legal consultations, track appointment updates and connect with your advocate in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/lawyers"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <Scale className="h-4 w-4" />
              <span>Find a Lawyer</span>
            </Link>
            <Link
              href="/payments"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
            >
              <CreditCard className="h-4 w-4 text-[#F43F5E]" />
              <span>Payment History</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Interactive Appointment Statistics (Matches Doctor 5-Card Row) */}
      <section aria-label="Appointment statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          const selected = activeTab === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveTab(card.key)}
              className={`group rounded-2xl border border-t-4 bg-white p-4 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                card.accent
              } ${
                selected ? "border-[#FECDD3] ring-2 ring-[#F43F5E]/20" : "border-[#E2E8F0]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${card.iconBg}`}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="text-2xl font-black text-[#0F172A]">{card.value}</span>
              </div>
              <p className="mt-3 text-xs font-bold text-[#0F172A]">{card.label}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">{card.desc}</p>
            </button>
          );
        })}
      </section>

      {/* 3. Appointment Filter Toolbar (Matches Doctor Module) */}
      <section aria-label="Filter appointments" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Appointment categories">
            {CATEGORY_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#F43F5E] text-white shadow-xs"
                      : "border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-[#0F172A]"
                    }`}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>Filters</span>
            </button>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Filters</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void refreshAppointments(false)}
              disabled={refreshing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#F43F5E]" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Desktop Search & Select Filters */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lawyer, practice area, or reference…"
              aria-label="Search appointments"
              className="has-left-icon h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="relative hidden lg:block">
            <select
              aria-label="Filter by date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
              style={{ appearance: "none", WebkitAppearance: "none", paddingTop: 0, paddingBottom: 0, paddingLeft: "0.75rem", paddingRight: "2rem" }}
              className="h-10 w-full appearance-none whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="next7">Next 7 Days</option>
              <option value="next30">Next 30 Days</option>
              <option value="past30">Past 30 Days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          </div>

          <div className="relative hidden lg:block">
            <select
              aria-label="Filter by consultation mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              style={{ appearance: "none", WebkitAppearance: "none", paddingTop: 0, paddingBottom: 0, paddingLeft: "0.75rem", paddingRight: "2rem" }}
              className="h-10 w-full appearance-none whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="all">All Modes</option>
              <option value="IN_PERSON">In-Person Consultation</option>
              <option value="ONLINE">Online Consultation</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          </div>

          <div className="relative hidden lg:block">
            <select
              aria-label="Filter by payment status"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              style={{ appearance: "none", WebkitAppearance: "none", paddingTop: 0, paddingBottom: 0, paddingLeft: "0.75rem", paddingRight: "2rem" }}
              className="h-10 w-full appearance-none whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="all">All Payment Statuses</option>
              <option value="PAID">Payment Successful</option>
              <option value="AWAITING">Awaiting Payment</option>
              <option value="REFUNDED">Payment Refunded</option>
              <option value="FAILED">Payment Failed</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          </div>

          <div className="relative hidden lg:block">
            <select
              aria-label="Sort appointments"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              style={{ appearance: "none", WebkitAppearance: "none", paddingTop: 0, paddingBottom: 0, paddingLeft: "0.75rem", paddingRight: "2rem" }}
              className="h-10 w-full appearance-none whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="soonest">Sort: Upcoming Soonest</option>
              <option value="oldest">Sort: Oldest First</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
          </div>
        </div>
      </section>

      {/* 4. Error / Loading / Empty / Exact Doctor-Matched Appointment Cards */}
      {loadError ? (
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <XCircle className="mx-auto h-10 w-10 text-[#DC2626]" />
          <h2 className="mt-3 text-lg font-bold text-[#0F172A]">Unable to Load Appointments</h2>
          <p className="mt-1 text-sm text-[#64748B]">{loadError}</p>
          <button
            type="button"
            onClick={() => void refreshAppointments(false)}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white hover:bg-[#E11D48]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : refreshing ? (
        <div className="space-y-3.5 animate-pulse" aria-label="Loading legal appointments">
          {[0, 1].map((idx) => (
            <div key={idx} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
              <div className="grid gap-4 lg:grid-cols-[1.2fr_1.1fr_0.95fr] lg:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="h-14 w-14 shrink-0 rounded-2xl bg-slate-200" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-44 rounded bg-slate-200" />
                    <div className="h-3 w-32 rounded bg-rose-100" />
                    <div className="h-3 w-36 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="h-24 rounded-2xl bg-slate-50" />
                <div className="flex flex-col items-end gap-3">
                  <div className="h-6 w-24 rounded bg-slate-200" />
                  <div className="flex gap-2">
                    <div className="h-9 w-28 rounded-xl bg-rose-200" />
                    <div className="h-9 w-24 rounded-xl bg-slate-100" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#FECDD3] bg-white p-10 text-center shadow-xs">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E]">
            <Scale className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-[#0F172A]">No Legal Appointments Yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#64748B]">
            Find a verified women advocate and schedule your first confidential legal consultation.
          </p>
          <Link
            href="/lawyers"
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F43F5E] px-6 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
          >
            <Scale className="h-4 w-4" />
            <span>Find a Lawyer</span>
          </Link>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center shadow-xs">
          <Calendar className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-lg font-extrabold text-[#0F172A]">No Appointments Found</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            No legal consultations match your current filters or search query.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear Filters</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredItems.map((item) => {
            const cal = istCalendarParts(item.startsAt);
            const dur = Math.max(
              15,
              Math.round((new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime()) / 60000),
            );
            const meta = extractLawyerMeta(item);
            const lawyerName = displayLawyerName(item.provider.name);
            const canPay =
              (item.status === "PENDING_PAYMENT" || item.paymentOrder?.status === "FAILED") &&
              Boolean(item.paymentOrder);
            const canCancel = item.status === "CONFIRMED" || item.status === "PENDING_PAYMENT" || item.status === "PENDING";
            const canReschedule = item.status === "CONFIRMED";
            const chatAllowed = canChatWithLawyer(item);
            const canDownloadInvoice = item.paymentOrder?.status === "PAID";
            const mapsUrl = !isOnlineMode(item.mode) ? officeMapsUrl(item) : null;
            const menuOpen = openMenuId === item.id;
            const conciseLocation = isOnlineMode(item.mode)
              ? item.provider.lawyerProfile?.city || "Online Chambers"
              : [item.provider.lawyerProfile?.city, item.provider.lawyerProfile?.officeAddress]
                  .filter(Boolean)
                  .join(" · ");

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition duration-200 hover:border-[#FECDD3] hover:shadow-md sm:p-5"
              >
                <div className="grid min-w-0 gap-4 lg:grid-cols-[1.2fr_1.1fr_0.95fr] lg:items-center">
                  {/* Left Section: Lawyer Information (Exact Doctor Module Match) */}
                  <div className="flex min-w-0 items-start gap-3.5">
                    {meta.avatarFileId ? (
                      <img
                        src={`/api/files/${meta.avatarFileId}`}
                        alt={lawyerName}
                        className="h-14 w-14 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-sm font-extrabold text-white">
                        {initialsOf(lawyerName)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="min-w-0 [overflow-wrap:anywhere] text-base font-extrabold text-[#0F172A]">
                          {lawyerName}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Verified</span>
                        </span>
                      </div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                        {meta.practiceAreaLabel}
                      </p>
                      {conciseLocation ? (
                        <p className="flex items-center gap-1 text-xs text-[#64748B] min-w-0">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{conciseLocation}</span>
                        </p>
                      ) : null}
                      <Link
                        href={`/lawyers/view/${item.provider.id}`}
                        className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-[#E11D48] hover:underline"
                      >
                        <span>View Lawyer Profile</span>
                        <ChevronRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>

                  {/* Middle Section: Compact Calendar Block & Appointment Info (Exact Doctor Module Match) */}
                  <div className="flex min-w-0 items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-[#FECDD3] bg-white py-2 text-center shadow-2xs">
                      <span className="text-[10px] font-extrabold tracking-wider text-[#F43F5E]">
                        {cal.month}
                      </span>
                      <span className="text-xl font-black leading-tight text-[#0F172A]">{cal.day}</span>
                      <span className="text-[10px] font-semibold text-[#64748B]">{cal.weekday}</span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
                        <span>
                          {formatIstTime(item.startsAt)} – {formatIstTime(item.endsAt)} ({dur} min)
                        </span>
                      </p>
                      <p className="font-semibold text-[#334155]">{humanMode(item.mode)}</p>
                      <p className="truncate font-mono text-[11px] text-[#64748B]">Ref: {shortRef(item.id)}</p>
                      <div className="pt-0.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${appointmentBadgeClasses(
                            item.status,
                          )}`}
                        >
                          {humanAppointmentStatus(item.status)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Section: Payment & Contextual Actions (Exact Doctor Module Match) */}
                  <div className="flex min-w-0 flex-col justify-between gap-3 lg:items-end">
                    <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-end">
                      <p className="text-lg font-black text-[#0F172A]">
                        {item.amountMinor === 0 ? "Free" : formatPaise(item.amountMinor)}
                      </p>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${paymentBadgeClasses(
                          item,
                        )}`}
                      >
                        {humanPaymentStatus(item)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      {canPay && item.paymentOrder ? (
                        <Link
                          href={`/payments/checkout?orderId=${item.paymentOrder.id}`}
                          className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#059669] px-3.5 text-xs font-bold text-white transition hover:bg-[#047857]"
                        >
                          {item.paymentOrder.status === "FAILED" ? "Retry Payment" : "Complete Payment"}
                        </Link>
                      ) : null}

                      {chatAllowed ? (
                        <Link
                          href={`/messages?with=${item.provider.id}`}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white transition hover:bg-[#E11D48]"
                        >
                          {isOnlineMode(item.mode) ? (
                            <Video className="h-3.5 w-3.5" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                          <span>Chat With Lawyer</span>
                        </Link>
                      ) : null}

                      {item.status === "COMPLETED" && !item.review ? (
                        <button
                          type="button"
                          onClick={() => setReviewTarget(item)}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-bold text-white transition hover:bg-[#E11D48]"
                        >
                          <Star className="h-3.5 w-3.5" />
                          <span>Write a Review</span>
                        </button>
                      ) : item.status === "COMPLETED" && item.review ? (
                        <Link
                          href="/reviews"
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                        >
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          <span>View My Review</span>
                        </Link>
                      ) : null}

                      <button
                        type="button"
                        onClick={(e) => openDetails(item, e.currentTarget)}
                        className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                      >
                        View Details
                      </button>

                      {/* Accessible Action Menu (Matches Doctor Module) */}
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More actions for appointment ${shortRef(item.id)}`}
                          aria-expanded={menuOpen}
                          onClick={() => setOpenMenuId((prev) => (prev === item.id ? null : item.id))}
                          className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] transition hover:bg-slate-50"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {menuOpen ? (
                          <div
                            role="menu"
                            className="absolute right-0 z-20 mt-1.5 w-52 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 text-xs shadow-xl"
                          >
                            {canReschedule ? (
                              <button
                                role="menuitem"
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setRescheduleTarget(item);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <CalendarClock className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>Reschedule Appointment</span>
                              </button>
                            ) : null}
                            {canDownloadInvoice && item.paymentOrder ? (
                              <a
                                role="menuitem"
                                href={`/api/payments/orders/${item.paymentOrder.id}/invoice`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <FileDown className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>Download Invoice</span>
                              </a>
                            ) : null}
                            {chatAllowed ? (
                              <Link
                                role="menuitem"
                                href={`/messages?with=${item.provider.id}`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>Chat With Lawyer</span>
                              </Link>
                            ) : null}
                            {mapsUrl ? (
                              <a
                                role="menuitem"
                                href={mapsUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>View Chamber Location</span>
                              </a>
                            ) : null}
                            {item.status === "COMPLETED" || isCancelledStatus(item.status) ? (
                              <Link
                                role="menuitem"
                                href={`/lawyers/view/${item.provider.id}`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>Book Again</span>
                              </Link>
                            ) : null}
                            {canCancel ? (
                              <button
                                role="menuitem"
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setCancelTarget(item);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#DC2626] hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Cancel Appointment</span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Submitted Review Strip if Completed & Reviewed (Matches Doctor Module) */}
                {item.status === "COMPLETED" && item.review ? (
                  <div className="mt-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>Lawyer Review · {item.review.rating}/5</span>
                      </span>
                      <Link href="/reviews" className="font-semibold text-[#E11D48] hover:underline">
                        View in Reviews →
                      </Link>
                    </div>
                    {item.review.title ? <p className="font-semibold text-[#0F172A]">{item.review.title}</p> : null}
                    <p className="text-[#334155] [overflow-wrap:anywhere]">{item.review.comment}</p>
                    {item.review.doctorReply ? (
                      <p className="rounded-xl bg-[#FFF1F2] p-2.5 text-[#0F172A]">
                        <span className="font-bold text-[#E11D48]">Advocate Reply:</span> {item.review.doctorReply}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {/* Mobile Filter Drawer (Matches Doctor Module) */}
      {mobileFiltersOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter appointments"
          className="fixed inset-0 z-50 flex items-end bg-[#0F172A]/50 backdrop-blur-xs lg:hidden"
        >
          <div className="w-full rounded-t-3xl bg-white p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[#0F172A]">Filter &amp; Sort</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3">
              <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                Date Range
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="next7">Next 7 Days</option>
                  <option value="next30">Next 30 Days</option>
                  <option value="past30">Past 30 Days</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                Legal Consultation Mode
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="all">All Modes</option>
                  <option value="IN_PERSON">In-Person Consultation</option>
                  <option value="ONLINE">Online Consultation</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                Payment Status
                <select
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="all">All Payment Statuses</option>
                  <option value="PAID">Payment Successful</option>
                  <option value="AWAITING">Awaiting Payment</option>
                  <option value="REFUNDED">Payment Refunded</option>
                  <option value="FAILED">Payment Failed</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
                Sort Order
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="newest">Newest First</option>
                  <option value="soonest">Upcoming Soonest</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </label>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  clearFilters();
                  setMobileFiltersOpen(false);
                }}
                className="flex-1 rounded-xl border border-[#E2E8F0] py-2.5 text-xs font-bold text-[#0F172A]"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="flex-1 rounded-xl bg-[#F43F5E] py-2.5 text-xs font-bold text-white"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Legal Appointment Details — Centered Modal (Exact Doctor Module Match) */}
      {detailsItem
        ? (() => {
            const d = detailsItem;
            const meta = extractLawyerMeta(d);
            const lawyerName = displayLawyerName(d.provider.name);
            const dur = Math.max(
              15,
              Math.round((new Date(d.endsAt).getTime() - new Date(d.startsAt).getTime()) / 60000),
            );
            const timeline: Array<{ label: string; time: string; tone: "rose" | "green" | "amber" | "red" }> = [
              { label: "Appointment reserved", time: formatIstDateTime(d.createdAt), tone: "rose" },
            ];
            if (d.paymentOrder?.paidAt) {
              timeline.push({
                label: "Payment completed",
                time: formatIstDateTime(d.paymentOrder.paidAt),
                tone: "green",
              });
            }
            if (d.status === "CONFIRMED") {
              timeline.push({ label: "Appointment confirmed", time: formatIstDateTime(d.updatedAt), tone: "green" });
            } else if (d.status === "IN_PROGRESS") {
              timeline.push({ label: "Consultation started", time: formatIstDateTime(d.updatedAt), tone: "green" });
            } else if (d.status === "COMPLETED") {
              timeline.push({ label: "Consultation completed", time: formatIstDateTime(d.updatedAt), tone: "green" });
            } else if (d.status === "RESCHEDULED") {
              timeline.push({ label: "Appointment rescheduled", time: formatIstDateTime(d.updatedAt), tone: "amber" });
            } else if (d.status === "CANCELLED" || d.status === "REJECTED") {
              timeline.push({
                label: d.status === "REJECTED" ? "Appointment declined" : "Appointment cancelled",
                time: formatIstDateTime(d.updatedAt),
                tone: "red",
              });
            }
            for (const rf of d.paymentOrder?.refunds || []) {
              if (rf.createdAt) {
                timeline.push({
                  label: rf.status === "REFUNDED" ? "Refund completed" : "Refund initiated",
                  time: `${formatIstDateTime(rf.createdAt)} · ${formatPaise(rf.amountMinor)}`,
                  tone: rf.status === "REFUNDED" ? "green" : "amber",
                });
              }
            }

            const canCancel = d.status === "CONFIRMED" || d.status === "PENDING_PAYMENT" || d.status === "PENDING";
            const canReschedule = d.status === "CONFIRMED";
            const chatAllowed = canChatWithLawyer(d);
            const locationText = [d.provider.lawyerProfile?.officeAddress, d.provider.lawyerProfile?.city]
              .filter(Boolean)
              .join(", ");
            const showChamberInfo = !isOnlineMode(d.mode) && Boolean(locationText);
            const mapsUrl = officeMapsUrl(d);

            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="legal-appointment-details-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) closeDetails();
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 backdrop-blur-xs animate-in fade-in duration-200 sm:p-6"
              >
                <div className="flex max-h-[90vh] w-full max-w-[840px] flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white shadow-2xl animate-in zoom-in-95 fade-in duration-200">
                  {/* Sticky Modal Header */}
                  <div className="shrink-0 border-b border-[#E2E8F0] bg-gradient-to-r from-[#FFF1F2]/70 via-white to-white px-5 py-4 sm:px-7 sm:py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3.5">
                        {meta.avatarFileId ? (
                          <img
                            src={`/api/files/${meta.avatarFileId}`}
                            alt={lawyerName}
                            className="h-14 w-14 shrink-0 rounded-2xl border border-[#FECDD3] object-cover shadow-2xs"
                          />
                        ) : (
                          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-sm font-extrabold text-white">
                            {initialsOf(lawyerName)}
                          </span>
                        )}
                        <div className="min-w-0 space-y-1">
                          <h2
                            id="legal-appointment-details-title"
                            className="text-lg font-extrabold text-[#0F172A] [overflow-wrap:anywhere] sm:text-xl"
                          >
                            {lawyerName}
                          </h2>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                            {meta.practiceAreaLabel}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                            <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                              Ref: {shortRef(d.id)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void copyRef(shortRef(d.id))}
                              aria-label="Copy appointment reference"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#334155] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                            >
                              {copiedId === shortRef(d.id) ? (
                                <Check className="h-3 w-3 text-[#059669]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedId === shortRef(d.id) ? "Copied" : "Copy"}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        ref={detailsCloseRef}
                        type="button"
                        aria-label="Close legal appointment details"
                        onClick={closeDetails}
                        className="shrink-0 rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#64748B] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#0F172A]"
                      >
                        <X className="h-4.5 w-4.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${appointmentBadgeClasses(
                          d.status,
                        )}`}
                      >
                        {humanAppointmentStatus(d.status)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold ${paymentBadgeClasses(
                          d,
                        )}`}
                      >
                        {humanPaymentStatus(d)}
                      </span>
                    </div>
                  </div>

                  {/* Scrollable Modal Body */}
                  <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 space-y-5 text-xs">
                    <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                      <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                        Legal Appointment Details
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <p className="text-[#64748B]">Appointment Date</p>
                          <p className="mt-0.5 font-bold text-[#0F172A]">{formatIstDate(d.startsAt)}</p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Appointment Time</p>
                          <p className="mt-0.5 font-bold text-[#0F172A]">
                            {formatIstTime(d.startsAt)} – {formatIstTime(d.endsAt)} ({dur} mins)
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Legal Consultation Mode</p>
                          <p className="mt-0.5 font-bold text-[#0F172A]">{humanMode(d.mode)}</p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Legal Consultation Fee</p>
                          <p className="mt-0.5 font-bold text-[#059669]">
                            {d.amountMinor === 0 ? "Free" : formatPaise(d.amountMinor)}
                          </p>
                        </div>
                        {meta.languages.length > 0 ? (
                          <div className="sm:col-span-2">
                            <p className="text-[#64748B]">Languages Known</p>
                            <p className="mt-0.5 font-semibold text-[#0F172A]">{meta.languages.join(", ")}</p>
                          </div>
                        ) : null}
                      </div>
                    </section>

                    {showChamberInfo ? (
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                            Lawyer Chamber Location
                          </h3>
                          {mapsUrl ? (
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#E11D48] hover:underline"
                            >
                              Open in Maps →
                            </a>
                          ) : null}
                        </div>
                        <p className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">{locationText}</p>
                      </section>
                    ) : null}

                    {d.legalMatter ? (
                      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                            Legal Consultation Summary
                          </h3>
                          <Link
                            href={`/lawyers/matters/${d.legalMatter.id}`}
                            className="font-bold text-[#E11D48] hover:underline"
                          >
                            Open Legal Matter →
                          </Link>
                        </div>
                        <p className="font-bold text-[#0F172A]">{d.legalMatter.title}</p>
                        {d.legalMatter.description ? (
                          <p className="text-[#334155] [overflow-wrap:anywhere]">{d.legalMatter.description}</p>
                        ) : null}
                        {d.legalMatter.documents && d.legalMatter.documents.length > 0 ? (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {d.legalMatter.documents.map((doc) => (
                              <a
                                key={doc.id}
                                href={`/api/files/${doc.fileId}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-semibold text-[#0F172A] hover:border-[#FECDD3]"
                              >
                                <FileText className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>{doc.file?.fileName || "Document"}</span>
                              </a>
                            ))}
                          </div>
                        ) : null}
                      </section>
                    ) : null}

                    {/* Appointment Status Timeline */}
                    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                      <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                        <History className="h-3.5 w-3.5 text-[#F43F5E]" />
                        <span>Appointment Timeline</span>
                      </h3>
                      <ol className="space-y-2.5">
                        {timeline.map((step, idx) => (
                          <li key={idx} className="flex items-start justify-between gap-3">
                            <span className="flex items-center gap-2 font-semibold text-[#0F172A]">
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  step.tone === "green"
                                    ? "bg-[#059669]"
                                    : step.tone === "amber"
                                      ? "bg-[#D97706]"
                                      : step.tone === "red"
                                        ? "bg-[#DC2626]"
                                        : "bg-[#F43F5E]"
                                }`}
                              />
                              {step.label}
                            </span>
                            <span className="text-[#64748B]">{step.time}</span>
                          </li>
                        ))}
                      </ol>
                    </section>

                    {(d.cancelReason || (d.paymentOrder?.refunds && d.paymentOrder.refunds.length > 0)) ? (
                      <section className="rounded-2xl border border-rose-200 bg-[#FFF1F2]/70 p-4 space-y-2">
                        <p className="font-bold text-[#DC2626]">Cancellation &amp; Refund Details</p>
                        {d.cancelReason ? (
                          <p className="text-[#334155] [overflow-wrap:anywhere]">
                            <strong>Reason:</strong> {d.cancelReason}
                          </p>
                        ) : null}
                        {d.paymentOrder?.refunds.map((rf) => (
                          <p key={rf.id} className="text-[#334155] [overflow-wrap:anywhere]">
                            <strong>Refund ({rf.status}):</strong> {formatPaise(rf.amountMinor)}
                            {rf.reason ? ` · ${rf.reason}` : ""}
                          </p>
                        ))}
                      </section>
                    ) : null}
                  </div>

                  {/* Sticky Modal Footer (Matches Doctor Module) */}
                  <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 sm:px-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
                    <button
                      type="button"
                      onClick={closeDetails}
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 text-xs font-bold text-[#0F172A] transition hover:bg-slate-50 sm:w-auto"
                    >
                      Close
                    </button>
                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(d)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-rose-200 bg-white px-5 text-xs font-bold text-[#DC2626] transition hover:bg-rose-50 sm:w-auto"
                      >
                        Cancel Appointment
                      </button>
                    ) : null}
                    {canReschedule ? (
                      <button
                        type="button"
                        onClick={() => setRescheduleTarget(d)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-5 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] sm:w-auto"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-[#F43F5E]" />
                        <span>Reschedule</span>
                      </button>
                    ) : null}
                    {d.status === "PENDING_PAYMENT" && d.paymentOrder ? (
                      <Link
                        href={`/payments/checkout?orderId=${d.paymentOrder.id}`}
                        className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#059669] px-5 text-xs font-bold text-white transition hover:bg-[#047857] sm:w-auto"
                      >
                        Complete Payment
                      </Link>
                    ) : null}
                    {chatAllowed ? (
                      <Link
                        href={`/messages?with=${d.provider.id}`}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white transition hover:bg-[#E11D48] sm:w-auto"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Chat With Lawyer</span>
                      </Link>
                    ) : null}
                    {d.status === "COMPLETED" && !d.review ? (
                      <button
                        type="button"
                        onClick={() => {
                          closeDetails();
                          setReviewTarget(d);
                        }}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white transition hover:bg-[#E11D48] sm:w-auto"
                      >
                        <Star className="h-3.5 w-3.5" />
                        <span>Write a Review</span>
                      </button>
                    ) : null}
                    {d.paymentOrder?.status === "PAID" ? (
                      <a
                        href={`/api/payments/orders/${d.paymentOrder.id}/invoice`}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6] sm:w-auto"
                      >
                        <FileDown className="h-4 w-4" />
                        <span>Download Invoice</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })()
        : null}

      {/* Reschedule Appointment Modal */}
      {rescheduleTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="reschedule-modal-title" className="text-base font-extrabold text-[#0F172A]">
                    Reschedule Appointment
                  </h2>
                  <p className="text-xs font-semibold text-[#64748B]">
                    {displayLawyerName(rescheduleTarget.provider.name)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close reschedule modal"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
              <p className="text-[#64748B]">
                Current Slot:{" "}
                <strong className="text-[#0F172A]">
                  {formatIstDate(rescheduleTarget.startsAt)} · {formatIstTime(rescheduleTarget.startsAt)}
                </strong>
              </p>
              <p className="text-[#64748B]">
                Mode: <strong className="text-[#0F172A]">{humanMode(rescheduleTarget.mode)}</strong>
              </p>
            </div>

            {slotsLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#F43F5E]" />
                <span>Loading available slots…</span>
              </div>
            ) : slotDates.length === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                No upcoming replacement slots are available for this advocate right now.
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Select Date
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {slotDates.slice(0, 7).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d);
                          setSelectedSlot(null);
                        }}
                        className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          selectedDate === d
                            ? "border-[#F43F5E] bg-[#F43F5E] text-white"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#FECDD3]"
                        }`}
                      >
                        {formatDateChipLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Select Time Slot
                  </p>
                  <div className="grid max-h-44 grid-cols-3 gap-2 overflow-y-auto pr-1">
                    {daySlots.map((slot) => {
                      const active = selectedSlot?.start === slot.start;
                      return (
                        <button
                          key={slot.start}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                            active
                              ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48] ring-1 ring-[#F43F5E]"
                              : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:bg-[#FFF1F2]/40"
                          }`}
                        >
                          {formatIstTime(slot.start)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {rescheduleError ? (
              <p className="rounded-xl border border-rose-200 bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                {rescheduleError}
              </p>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={rescheduling}
                onClick={() => setRescheduleTarget(null)}
                className="min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rescheduling || !selectedSlot}
                onClick={() => void confirmReschedule()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48] disabled:opacity-50"
              >
                {rescheduling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{rescheduling ? "Rescheduling…" : "Confirm Reschedule"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reschedule Success Modal (Matches Doctor Cancellation Success Modal) */}
      {rescheduleSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5]">
              <CheckCircle2 className="h-8 w-8 text-[#059669]" />
            </div>
            <h2 id="reschedule-success-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
              Appointment Rescheduled
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              Your legal consultation with <strong>{rescheduleSuccess.lawyerName}</strong> has been moved to{" "}
              <strong>{rescheduleSuccess.when}</strong> ({humanMode(rescheduleSuccess.mode)}).
            </p>
            <button
              type="button"
              onClick={() => setRescheduleSuccess(null)}
              className="mt-5 min-h-[42px] w-full rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}

      {/* Cancellation Confirmation Modal (Exact Doctor Module Match) */}
      {cancelTarget && cancelDecisionInfo ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-appointment-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF1F2]">
              <AlertTriangle className="h-7 w-7 text-[#DC2626]" />
            </div>
            <div className="text-center">
              <h2 id="cancel-appointment-title" className="text-lg font-extrabold text-[#0F172A]">
                Cancel Appointment?
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Please review the appointment details and cancellation policy before confirming.
              </p>
            </div>

            <dl className="space-y-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Lawyer</dt>
                <dd className="font-bold text-[#0F172A]">{displayLawyerName(cancelTarget.provider.name)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Date &amp; Time</dt>
                <dd className="font-semibold text-[#0F172A]">
                  {formatIstDate(cancelTarget.startsAt)} · {formatIstTime(cancelTarget.startsAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Amount Paid</dt>
                <dd className="font-semibold text-[#0F172A]">
                  {cancelTarget.paymentOrder?.status === "PAID"
                    ? formatPaise(cancelTarget.amountMinor)
                    : "Not Paid"}
                </dd>
              </div>
            </dl>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {cancelDecisionInfo.isUnpaid ? (
                <p>This is an unpaid reservation. Cancelling releases the slot immediately with no charge.</p>
              ) : !cancelDecisionInfo.allowed ? (
                <p>This appointment can no longer be cancelled online because the scheduled start time has passed.</p>
              ) : cancelDecisionInfo.refundEligible ? (
                <p>
                  <strong>Eligible for full refund:</strong> Cancelling at least {cancelWindowHours} hours before
                  the appointment initiates a full refund.
                </p>
              ) : (
                <p>
                  <strong>Outside {cancelWindowHours}-hour refund window:</strong> You can still cancel, but this
                  appointment is outside the automatic refund window.
                </p>
              )}
            </div>

            <label className="grid gap-1 text-xs font-semibold text-[#0F172A]">
              Cancellation Reason (optional)
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Share a brief reason for cancelling…"
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs font-normal text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason("");
                }}
                className="min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-slate-50"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={cancelling || !cancelDecisionInfo.allowed}
                onClick={() => void confirmCancel()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                <span>{cancelling ? "Cancelling…" : "Confirm Cancellation"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Cancellation Success Modal (Exact Doctor Module Match) */}
      {cancelSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5]">
              <CheckCircle2 className="h-8 w-8 text-[#059669]" />
            </div>
            <h2 id="cancel-success-title" className="mt-4 text-lg font-extrabold text-[#0F172A]">
              Appointment Cancelled
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
              Your appointment with <strong>{cancelSuccess.lawyerName}</strong> on {cancelSuccess.when} has been
              cancelled. Any eligible refund has been initiated.
            </p>
            <button
              type="button"
              onClick={() => setCancelSuccess(null)}
              className="mt-5 min-h-[42px] w-full rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}

      {/* Write a Review Modal (Exact Doctor Module Match) */}
      {reviewTarget
        ? (() => {
            const meta = extractLawyerMeta(reviewTarget);
            const lawyerName = displayLawyerName(reviewTarget.provider.name);
            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="review-modal-title"
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
              >
                <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 id="review-modal-title" className="text-base font-extrabold text-[#0F172A]">
                      Review Consultation with {lawyerName}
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
                  <p className="mt-2 text-xs text-[#64748B]">
                    Do not include confidential case details in a public review.
                  </p>
                  <div className="mt-3">
                    <ReviewForm
                      bookingId={reviewTarget.id}
                      doctorName={lawyerName}
                      doctorSpecialization={meta.practiceAreaLabel}
                      doctorAvatarFileId={meta.avatarFileId}
                      consultationDate={formatIstDateTime(reviewTarget.startsAt)}
                      consultationMode={reviewTarget.mode}
                      defaultExpanded
                      onCancel={() => setReviewTarget(null)}
                    />
                  </div>
                </div>
              </div>
            );
          })()
        : null}
    </div>
  );
}
