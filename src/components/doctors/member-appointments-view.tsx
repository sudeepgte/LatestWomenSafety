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
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  FileDown,
  FileText,
  Filter,
  History,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Stethoscope,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { cancellationDecision } from "@/lib/booking-state";
import { formatPaise } from "@/lib/money";
import { ReviewForm } from "@/components/forms/review-form";
import { DoctorLiveStatusBadge } from "@/components/doctors/doctor-live-status-badge";
import { useRealtimeCall } from "@/components/chat/realtime-call-provider";
import { useToasts } from "@/components/ui/toast";

export type MemberAppointmentItem = {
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
    avatarFileId: string | null;
    isVerified: boolean;
    specialization: string;
    clinicName: string;
    clinicAddress: string;
    city: string;
  };
  prescription: { id: string; createdAt: string } | null;
  review: {
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    doctorReply: string | null;
    doctorRepliedAt: string | null;
    createdAt: string;
  } | null;
  paymentOrder: {
    id: string;
    status: string;
    amountMinor: number;
    provider: string;
    providerPaymentId: string | null;
    paidAt: string | null;
    createdAt: string;
    refunds: Array<{
      id: string;
      amountMinor: number;
      status: string;
      reason: string;
      createdAt: string;
    }>;
  } | null;
};

type CategoryKey = "all" | "upcoming" | "pending" | "completed" | "cancelled";
type DateRangeKey = "all" | "today" | "next7" | "next30" | "past30";
type SortKey = "newest" | "oldest" | "soonest";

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
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function isOnlineMode(mode: string | null | undefined): boolean {
  return mode === "ONLINE" || mode === "VIDEO" || mode === "AUDIO" || mode === "CHAT";
}

function humanAppointmentStatus(status: string): string {
  if (status === "CONFIRMED") return "Appointment Confirmed";
  if (status === "PENDING") return "Awaiting Confirmation";
  if (status === "PENDING_PAYMENT") return "Awaiting Payment";
  if (status === "COMPLETED") return "Consultation Completed";
  if (status === "CANCELLED") return "Appointment Cancelled";
  if (status === "REJECTED") return "Appointment Declined";
  if (status === "REFUNDED") return "Appointment Refunded";
  if (status === "IN_PROGRESS") return "Consultation in Progress";
  if (status === "NO_SHOW") return "Missed Appointment";
  return status;
}

function humanPaymentStatus(item: MemberAppointmentItem): string {
  if (item.amountMinor === 0 && !item.paymentOrder) return "Free Consultation";
  const status = item.paymentOrder?.status;
  if (!status) return isCancelledStatus(item.status) ? "Payment Not Completed" : "Awaiting Payment";
  if (status === "PAID") return "Payment Successful";
  if (status === "REFUNDED") return "Payment Refunded";
  if (status === "PARTIALLY_REFUNDED") return "Partially Refunded";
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
  if (status === "IN_PROGRESS") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (status === "PENDING" || status === "PENDING_PAYMENT") {
    return "border-amber-200 bg-amber-50 text-[#D97706]";
  }
  return "border-rose-200 bg-[#FFF1F2] text-[#DC2626]";
}

function paymentBadgeClasses(item: MemberAppointmentItem): string {
  const status = item.paymentOrder?.status;
  if (status === "PAID" || (item.amountMinor === 0 && !isCancelledStatus(item.status))) {
    return "border-emerald-200 bg-[#ECFDF5] text-[#059669]";
  }
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  if (status === "FAILED") {
    return "border-rose-200 bg-[#FFF1F2] text-[#DC2626]";
  }
  if (isCancelledStatus(item.status)) {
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

function timeUntilLabel(startsAtIso: string): string | null {
  const diffMs = new Date(startsAtIso).getTime() - Date.now();
  if (diffMs <= 0) return "Happening now";
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `In ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `In ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(hours / 24);
  return `In ${days} ${days === 1 ? "day" : "days"}`;
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function clinicMapsUrl(item: MemberAppointmentItem): string | null {
  const query = [item.provider.clinicName, item.provider.clinicAddress, item.provider.city]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function MemberAppointmentsView({
  initialItems,
  initialTab = "all",
  patientName,
  cancelWindowHours,
}: {
  initialItems: MemberAppointmentItem[];
  initialTab?: string;
  patientName: string;
  cancelWindowHours: number;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const { socket } = useRealtimeCall();

  useEffect(() => {
    const onFocusOrVisible = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        router.refresh();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    if (!socket) {
      return () => {
        window.removeEventListener("focus", onFocusOrVisible);
        document.removeEventListener("visibilitychange", onFocusOrVisible);
      };
    }

    const onUpdate = (ev: { kind?: string; module?: string; status?: string }) => {
      if (ev?.kind === "booking" && (!ev.module || ev.module === "DOCTORS")) {
        if (ev.status === "IN_PROGRESS") {
          push("Your doctor has started your scheduled consultation.", "ok");
        } else if (ev.status === "COMPLETED") {
          push("Consultation Completed — you can now view records and submit feedback.", "ok");
        }
        router.refresh();
      }
    };
    const onReconnect = () => router.refresh();
    socket.on("update", onUpdate);
    socket.on("connect", onReconnect);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      socket.off("update", onUpdate);
      socket.off("connect", onReconnect);
    };
  }, [socket, router, push]);

  const normalizedInitialTab: CategoryKey = CATEGORY_TABS.some((t) => t.key === initialTab)
    ? (initialTab as CategoryKey)
    : "all";

  const [items, setItems] = useState<MemberAppointmentItem[]>(initialItems);
  const [activeTab, setActiveTab] = useState<CategoryKey>(normalizedInitialTab);
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [detailsItem, setDetailsItem] = useState<MemberAppointmentItem | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const detailsCloseRef = useRef<HTMLButtonElement | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const openDetails = useCallback((item: MemberAppointmentItem, trigger?: HTMLButtonElement | null) => {
    detailsTriggerRef.current = trigger ?? null;
    setDetailsItem(item);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsItem(null);
    requestAnimationFrame(() => {
      detailsTriggerRef.current?.focus();
    });
  }, []);

  const [cancelTarget, setCancelTarget] = useState<MemberAppointmentItem | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState<{ doctorName: string; when: string } | null>(null);

  const [reviewTarget, setReviewTarget] = useState<MemberAppointmentItem | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (detailsItem) closeDetails();
        setCancelTarget(null);
        setReviewTarget(null);
        setMobileFiltersOpen(false);
        setOpenMenuId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailsItem, closeDetails]);

  useEffect(() => {
    if (!detailsItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      detailsCloseRef.current?.focus();
    });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [detailsItem]);

  async function handleInvoiceDownload(orderId: string) {
    if (downloadingInvoiceId) return;
    setDownloadingInvoiceId(orderId);
    try {
      const res = await fetch(`/api/payments/orders/${orderId}/invoice`, { credentials: "same-origin" });
      if (!res.ok) throw new Error("Unable to download invoice right now.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `FightDFear-Invoice-${orderId.slice(-6).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      push("Invoice downloaded successfully.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not download invoice.", "err");
    } finally {
      setDownloadingInvoiceId(null);
    }
  }

  const refreshAppointments = useCallback(async () => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const fresh = await api<MemberAppointmentItem[]>("/api/doctors/appointments/me");
      setItems(fresh);
      router.refresh();
    } catch {
      setLoadError("We could not refresh your appointments right now. Please try again.");
    } finally {
      setRefreshing(false);
    }
  }, [router]);

  const counts = useMemo(() => {
    let upcoming = 0;
    let pending = 0;
    let completed = 0;
    let cancelled = 0;
    for (const item of items) {
      if (isUpcomingStatus(item.status)) upcoming += 1;
      else if (isPendingStatus(item.status)) pending += 1;
      else if (isCompletedStatus(item.status)) completed += 1;
      else if (isCancelledStatus(item.status)) cancelled += 1;
    }
    return {
      all: items.length,
      upcoming,
      pending,
      completed,
      cancelled,
    };
  }, [items]);

  const nextAppointment = useMemo(() => {
    const now = Date.now();
    const candidates = items
      .filter(
        (item) =>
          item.status === "IN_PROGRESS" ||
          (item.status === "CONFIRMED" && new Date(item.endsAt).getTime() > now),
      )
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    return candidates[0] || null;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const todayYmd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const list = items.filter((item) => {
      if (activeTab === "upcoming" && !isUpcomingStatus(item.status)) return false;
      if (activeTab === "pending" && !isPendingStatus(item.status)) return false;
      if (activeTab === "completed" && !isCompletedStatus(item.status)) return false;
      if (activeTab === "cancelled" && !isCancelledStatus(item.status)) return false;

      if (q) {
        const hay = `${item.provider.name} ${item.provider.specialization} ${item.id} ${item.provider.clinicName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (modeFilter !== "all") {
        const effectiveMode = item.mode || "IN_PERSON";
        if (effectiveMode !== modeFilter) return false;
      }

      if (paymentFilter !== "all") {
        const pStatus = item.paymentOrder?.status;
        if (paymentFilter === "PAID" && pStatus !== "PAID") return false;
        if (paymentFilter === "AWAITING" && !(pStatus === "CREATED" || pStatus === "PENDING")) return false;
        if (paymentFilter === "REFUNDED" && !(pStatus === "REFUNDED" || pStatus === "PARTIALLY_REFUNDED")) return false;
        if (paymentFilter === "FAILED" && pStatus !== "FAILED") return false;
      }

      if (dateRange !== "all") {
        const startMs = new Date(item.startsAt).getTime();
        const itemYmd = istCalendarParts(item.startsAt).ymd;
        if (dateRange === "today" && itemYmd !== todayYmd) return false;
        if (dateRange === "next7" && (startMs < now || startMs > now + 7 * 86400000)) return false;
        if (dateRange === "next30" && (startMs < now || startMs > now + 30 * 86400000)) return false;
        if (dateRange === "past30" && (startMs > now || startMs < now - 30 * 86400000)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.startsAt).getTime();
      const tb = new Date(b.startsAt).getTime();
      if (sortBy === "oldest") return ta - tb;
      if (sortBy === "soonest") {
        const aFuture = ta >= now;
        const bFuture = tb >= now;
        if (aFuture && !bFuture) return -1;
        if (!aFuture && bFuture) return 1;
        return aFuture ? ta - tb : tb - ta;
      }
      return tb - ta;
    });
  }, [items, activeTab, search, modeFilter, paymentFilter, dateRange, sortBy]);

  const hasActiveFilters =
    activeTab !== "all" ||
    search.trim() !== "" ||
    dateRange !== "all" ||
    modeFilter !== "all" ||
    paymentFilter !== "all" ||
    sortBy !== "newest";

  function clearFilters() {
    setActiveTab("all");
    setSearch("");
    setDateRange("all");
    setModeFilter("all");
    setPaymentFilter("all");
    setSortBy("newest");
  }

  async function copyRef(refId: string) {
    try {
      await navigator.clipboard.writeText(refId);
      setCopiedId(refId);
      setTimeout(() => setCopiedId((prev) => (prev === refId ? null : prev)), 2000);
    } catch {
      push("Could not copy reference ID.", "err");
    }
  }

  async function confirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await api(`/api/bookings/${cancelTarget.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by patient from My Doctor Appointments",
        }),
      });
      const cancelledDoc = cancelTarget.provider.name;
      const cancelledWhen = `${formatIstDate(cancelTarget.startsAt)}, ${formatIstTime(cancelTarget.startsAt)}`;
      setCancelTarget(null);
      setCancelReason("");
      setDetailsItem(null);
      setCancelSuccess({ doctorName: cancelledDoc, when: cancelledWhen });
      await refreshAppointments();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not cancel appointment.", "err");
    } finally {
      setCancelling(false);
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
      desc: "Confirmed & active visits",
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
      {/* 1. Compact Healthcare Hero Header */}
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
              <Stethoscope className="h-3.5 w-3.5 text-[#F43F5E]" />
              <span>Member Healthcare Workspace</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              My Doctor Appointments
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#64748B]">
              Manage your consultations, track appointment updates and access your healthcare records in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/doctors"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <Sparkles className="h-4 w-4" />
              <span>Book New Appointment</span>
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

      {/* 2. Interactive Appointment Statistics */}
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
                selected
                  ? "border-[#FECDD3] ring-2 ring-[#F43F5E]/20"
                  : "border-[#E2E8F0]"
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

      {/* 3. Next Appointment Spotlight */}
      {nextAppointment ? (() => {
        const dur = Math.max(
          10,
          Math.round(
            (new Date(nextAppointment.endsAt).getTime() - new Date(nextAppointment.startsAt).getTime()) / 60000,
          ),
        );
        const mapsUrl = !isOnlineMode(nextAppointment.mode) ? clinicMapsUrl(nextAppointment) : null;
        const canMessage = isOnlineMode(nextAppointment.mode) && isUpcomingStatus(nextAppointment.status);
        const canDownload = nextAppointment.paymentOrder?.status === "PAID";
        const countdown = timeUntilLabel(nextAppointment.startsAt);

        return (
          <section
            aria-label="Your next appointment"
            className="rounded-3xl border border-[#FECDD3] bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#E11D48]">
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  <span>Your Next Appointment</span>
                </span>
                {countdown ? (
                  <span className="rounded-full border border-emerald-200 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                    {countdown}
                  </span>
                ) : null}
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${appointmentBadgeClasses(
                  nextAppointment.status,
                )}`}
              >
                {humanAppointmentStatus(nextAppointment.status)}
              </span>
            </div>

            <div className="mt-4 grid gap-5 lg:grid-cols-[1.2fr_1fr_auto] lg:items-center">
              <div className="flex min-w-0 items-center gap-4">
                {nextAppointment.provider.avatarFileId ? (
                  <img
                    src={`/api/files/${nextAppointment.provider.avatarFileId}`}
                    alt={nextAppointment.provider.name}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-[#FECDD3] object-cover shadow-xs"
                  />
                ) : (
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-lg font-extrabold text-white">
                    {initialsOf(nextAppointment.provider.name)}
                  </span>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-extrabold text-[#0F172A]">
                      {nextAppointment.provider.name}
                    </h2>
                    {nextAppointment.provider.isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#059669]">
                        <ShieldCheck className="h-3 w-3" />
                        <span>Verified</span>
                      </span>
                    ) : null}
                    <DoctorLiveStatusBadge doctorUserId={nextAppointment.provider.id} variant="pill" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                    {nextAppointment.provider.specialization}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-[#64748B]">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {nextAppointment.provider.clinicName || nextAppointment.provider.clinicAddress}
                      {nextAppointment.provider.city ? `, ${nextAppointment.provider.city}` : ""}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                <div>
                  <p className="text-[11px] font-semibold text-[#64748B]">Date &amp; Time</p>
                  <p className="mt-0.5 font-bold text-[#0F172A]">{formatIstDate(nextAppointment.startsAt)}</p>
                  <p className="font-semibold text-[#334155]">
                    {formatIstTime(nextAppointment.startsAt)} – {formatIstTime(nextAppointment.endsAt)} ({dur}m)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#64748B]">Mode &amp; Payment</p>
                  <p className="mt-0.5 font-bold text-[#0F172A]">{humanMode(nextAppointment.mode)}</p>
                  <p className="font-semibold text-[#059669]">
                    {formatPaise(nextAppointment.amountMinor)} · {humanPaymentStatus(nextAppointment)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => openDetails(nextAppointment, e.currentTarget)}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48]"
                >
                  View Details
                </button>
                {canMessage ? (
                  <Link
                    href={`/messages?with=${nextAppointment.provider.id}`}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                  >
                    {nextAppointment.mode === "VIDEO" || nextAppointment.mode === "ONLINE" ? (
                      <Video className="h-3.5 w-3.5 text-[#F43F5E]" />
                    ) : (
                      <MessageSquare className="h-3.5 w-3.5 text-[#F43F5E]" />
                    )}
                    <span>{nextAppointment.mode === "CHAT" ? "Message Doctor" : "Join Consultation"}</span>
                  </Link>
                ) : null}
                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>Clinic Map</span>
                  </a>
                ) : null}
                {canDownload && nextAppointment.paymentOrder ? (
                  <a
                    href={`/api/payments/orders/${nextAppointment.paymentOrder.id}/invoice`}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>Invoice</span>
                  </a>
                ) : null}
              </div>
            </div>
          </section>
        );
      })() : null}

      {/* 4. Appointment Filter Toolbar */}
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
              onClick={() => void refreshAppointments()}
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
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, specialization, or reference…"
              aria-label="Search appointments"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </label>

          <select
            aria-label="Filter by date range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
            className="hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] lg:block"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="next7">Next 7 Days</option>
            <option value="next30">Next 30 Days</option>
            <option value="past30">Past 30 Days</option>
          </select>

          <select
            aria-label="Filter by consultation mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] lg:block"
          >
            <option value="all">All Modes</option>
            <option value="IN_PERSON">In-Person Consultation</option>
            <option value="VIDEO">Video Consultation</option>
            <option value="AUDIO">Audio Consultation</option>
            <option value="CHAT">Chat Consultation</option>
            <option value="ONLINE">Online Consultation</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] lg:block"
          >
            <option value="all">All Payment Statuses</option>
            <option value="PAID">Payment Successful</option>
            <option value="AWAITING">Awaiting Payment</option>
            <option value="REFUNDED">Payment Refunded</option>
            <option value="FAILED">Payment Failed</option>
          </select>

          <select
            aria-label="Sort appointments"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] lg:block"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="soonest">Sort: Upcoming Soonest</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>
        </div>
      </section>

      {/* 5. Error / Loading / Empty / Appointment Cards */}
      {loadError ? (
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <XCircle className="mx-auto h-10 w-10 text-[#DC2626]" />
          <h2 className="mt-3 text-lg font-bold text-[#0F172A]">Unable to Load Appointments</h2>
          <p className="mt-1 text-sm text-[#64748B]">{loadError}</p>
          <button
            type="button"
            onClick={() => void refreshAppointments()}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white hover:bg-[#E11D48]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : refreshing ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading appointments">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white p-5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E]">
            <Calendar className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#0F172A]">No appointments scheduled yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#64748B]">
            Find a verified women doctor and schedule your first consultation.
          </p>
          <Link
            href="/doctors"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#F43F5E] px-6 text-sm font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
          >
            Find a Doctor
          </Link>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center shadow-xs">
          <Filter className="mx-auto h-8 w-8 text-[#64748B]" />
          <h2 className="mt-3 text-base font-bold text-[#0F172A]">
            No appointments match your selected filters.
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Try adjusting your search query, date range, or status filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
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
              10,
              Math.round((new Date(item.endsAt).getTime() - new Date(item.startsAt).getTime()) / 60000),
            );
            const canPay = item.status === "PENDING_PAYMENT" && Boolean(item.paymentOrder);
            const canCancel = item.status === "CONFIRMED" || item.status === "PENDING_PAYMENT" || item.status === "PENDING";
            const canMessage = isOnlineMode(item.mode) && isUpcomingStatus(item.status);
            const canDownloadInvoice = item.paymentOrder?.status === "PAID";
            const mapsUrl = !isOnlineMode(item.mode) ? clinicMapsUrl(item) : null;
            const menuOpen = openMenuId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition duration-200 hover:border-[#FECDD3] hover:shadow-md sm:p-5"
              >
                <div className="grid min-w-0 gap-4 lg:grid-cols-[1.2fr_1.1fr_0.95fr] lg:items-center">
                  {/* Left Section: Doctor Information */}
                  <div className="flex min-w-0 items-start gap-3.5">
                    {item.provider.avatarFileId ? (
                      <img
                        src={`/api/files/${item.provider.avatarFileId}`}
                        alt={item.provider.name}
                        className="h-14 w-14 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-sm font-extrabold text-white">
                        {initialsOf(item.provider.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="min-w-0 [overflow-wrap:anywhere] text-base font-extrabold text-[#0F172A]">
                          {item.provider.name}
                        </h3>
                        {item.provider.isVerified ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                            <ShieldCheck className="h-3 w-3" />
                            <span>Verified</span>
                          </span>
                        ) : null}
                        <DoctorLiveStatusBadge doctorUserId={item.provider.id} variant="pill" />
                      </div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                        {item.provider.specialization}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-[#64748B] [overflow-wrap:anywhere]">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          {item.provider.clinicName || item.provider.clinicAddress}
                          {item.provider.city ? ` · ${item.provider.city}` : ""}
                        </span>
                      </p>
                      <Link
                        href={`/doctors/view/${item.provider.id}`}
                        className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-[#E11D48] hover:underline"
                      >
                        <span>View Doctor Profile</span>
                        <ChevronRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>

                  {/* Middle Section: Appointment Information with Calendar Block */}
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
                      <p className="truncate font-mono text-[11px] text-[#64748B]">Ref: {item.id}</p>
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

                  {/* Right Section: Payment & Contextual Actions */}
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
                          Complete Payment
                        </Link>
                      ) : null}

                      {item.status === "COMPLETED" && item.prescription ? (
                        <Link
                          href={`/doctors/prescriptions/${item.id}`}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Prescription</span>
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

                      {/* Accessible Action Menu */}
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More actions for appointment ${item.id}`}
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
                            {canMessage ? (
                              <Link
                                role="menuitem"
                                href={`/messages?with=${item.provider.id}`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#0F172A] hover:bg-[#FFF1F2]"
                              >
                                <MessageSquare className="h-3.5 w-3.5 text-[#F43F5E]" />
                                <span>Message Doctor</span>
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
                                <span>View Clinic Location</span>
                              </a>
                            ) : null}
                            {(item.status === "COMPLETED" || isCancelledStatus(item.status)) ? (
                              <Link
                                role="menuitem"
                                href={`/doctors/view/${item.provider.id}`}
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

                {/* Submitted Review Strip if Completed & Reviewed */}
                {item.status === "COMPLETED" && item.review ? (
                  <div className="mt-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>Your Review · {item.review.rating}/5</span>
                      </span>
                      <Link href="/reviews" className="font-semibold text-[#E11D48] hover:underline">
                        View in Reviews →
                      </Link>
                    </div>
                    {item.review.title ? <p className="font-semibold text-[#0F172A]">{item.review.title}</p> : null}
                    <p className="text-[#334155] [overflow-wrap:anywhere]">{item.review.comment}</p>
                    {item.review.doctorReply ? (
                      <p className="rounded-xl bg-[#FFF1F2] p-2.5 text-[#0F172A]">
                        <span className="font-bold text-[#E11D48]">Doctor Reply:</span> {item.review.doctorReply}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {/* Mobile Filter Drawer */}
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
                Consultation Mode
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="all">All Modes</option>
                  <option value="IN_PERSON">In-Person Consultation</option>
                  <option value="VIDEO">Video Consultation</option>
                  <option value="AUDIO">Audio Consultation</option>
                  <option value="CHAT">Chat Consultation</option>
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

      {/* Appointment Details — Centered Modal */}
      {detailsItem ? (() => {
        const d = detailsItem;
        const dur = Math.max(
          10,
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
        } else if (d.status === "CANCELLED" || d.status === "REJECTED") {
          timeline.push({
            label: d.status === "REJECTED" ? "Appointment declined" : "Appointment cancelled",
            time: formatIstDateTime(d.updatedAt),
            tone: "red",
          });
        }
        if (d.prescription) {
          timeline.push({
            label: "Prescription issued",
            time: formatIstDateTime(d.prescription.createdAt),
            tone: "green",
          });
        }
        for (const rf of d.paymentOrder?.refunds || []) {
          timeline.push({
            label: rf.status === "REFUNDED" ? "Refund completed" : "Refund initiated",
            time: `${formatIstDateTime(rf.createdAt)} · ${formatPaise(rf.amountMinor)}`,
            tone: rf.status === "REFUNDED" ? "green" : "amber",
          });
        }

        const canCancel = d.status === "CONFIRMED" || d.status === "PENDING_PAYMENT" || d.status === "PENDING";
        const showClinicInfo = !isOnlineMode(d.mode) && Boolean(d.provider.clinicName || d.provider.clinicAddress);
        const isDownloading = Boolean(d.paymentOrder && downloadingInvoiceId === d.paymentOrder.id);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="appointment-details-title"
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
                    {d.provider.avatarFileId ? (
                      <img
                        src={`/api/files/${d.provider.avatarFileId}`}
                        alt={d.provider.name}
                        className="h-14 w-14 shrink-0 rounded-2xl border border-[#FECDD3] object-cover shadow-2xs"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-sm font-extrabold text-white">
                        {initialsOf(d.provider.name)}
                      </span>
                    )}
                    <div className="min-w-0 space-y-1">
                      <h2
                        id="appointment-details-title"
                        className="text-lg font-extrabold text-[#0F172A] [overflow-wrap:anywhere] sm:text-xl"
                      >
                        {d.provider.name}
                      </h2>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">
                        {d.provider.specialization}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                        <span className="font-mono text-[11px] font-semibold text-[#64748B] [overflow-wrap:anywhere]">
                          Ref: {d.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyRef(d.id)}
                          aria-label="Copy appointment reference"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#334155] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                        >
                          {copiedId === d.id ? (
                            <Check className="h-3 w-3 text-[#059669]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === d.id ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    ref={detailsCloseRef}
                    type="button"
                    aria-label="Close appointment details"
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
              <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 space-y-5 text-xs sm:p-7">
                {/* Consultation Information */}
                <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 space-y-3">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                    <Stethoscope className="h-4 w-4 text-[#F43F5E]" />
                    <span>Consultation Information</span>
                  </h3>
                  <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3">
                      <dt className="text-[11px] font-medium text-[#64748B]">Specialization</dt>
                      <dd className="mt-0.5 font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                        {d.provider.specialization}
                      </dd>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3">
                      <dt className="text-[11px] font-medium text-[#64748B]">Consultation Mode</dt>
                      <dd className="mt-0.5 font-bold text-[#0F172A]">{humanMode(d.mode)}</dd>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3">
                      <dt className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                        <Calendar className="h-3 w-3 text-[#F43F5E]" />
                        <span>Appointment Date</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-[#0F172A]">{formatIstDate(d.startsAt)}</dd>
                    </div>
                    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3">
                      <dt className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                        <Clock className="h-3 w-3 text-[#F43F5E]" />
                        <span>Time &amp; Duration</span>
                      </dt>
                      <dd className="mt-0.5 font-bold text-[#0F172A]">
                        {formatIstTime(d.startsAt)} – {formatIstTime(d.endsAt)} ({dur} min)
                      </dd>
                    </div>
                    {showClinicInfo ? (
                      <>
                        {d.provider.clinicName ? (
                          <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3">
                            <dt className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                              <Building2 className="h-3 w-3 text-[#F43F5E]" />
                              <span>Clinic / Hospital</span>
                            </dt>
                            <dd className="mt-0.5 font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                              {d.provider.clinicName}
                            </dd>
                          </div>
                        ) : null}
                        <div className={`min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-3 ${d.provider.clinicName ? "" : "sm:col-span-2"}`}>
                          <dt className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                            <MapPin className="h-3 w-3 text-[#F43F5E]" />
                            <span>Clinic Location</span>
                          </dt>
                          <dd className="mt-0.5 font-bold text-[#0F172A] [overflow-wrap:anywhere]">
                            {[d.provider.clinicAddress, d.provider.city].filter(Boolean).join(", ")}
                          </dd>
                        </div>
                      </>
                    ) : null}
                  </dl>
                </section>

                {/* Payment Summary & Activity Timeline */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                      <CreditCard className="h-4 w-4 text-[#F43F5E]" />
                      <span>Payment Summary</span>
                    </h3>
                    <dl className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#64748B]">Consultation Amount</dt>
                        <dd className="font-semibold text-[#0F172A]">
                          {d.amountMinor === 0 ? "Free" : formatPaise(d.amountMinor)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#64748B]">
                          {d.paymentOrder?.status === "PAID" ? "Final Paid Amount" : "Payable Amount"}
                        </dt>
                        <dd className="text-sm font-extrabold text-[#0F172A]">
                          {d.amountMinor === 0 ? "Free" : formatPaise(d.paymentOrder?.amountMinor ?? d.amountMinor)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#64748B]">Payment Status</dt>
                        <dd className="font-bold text-[#0F172A]">{humanPaymentStatus(d)}</dd>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <dt className="shrink-0 text-[#64748B]">Transaction Ref</dt>
                        <dd className="min-w-0 text-right font-mono font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
                          {d.paymentOrder?.providerPaymentId || d.paymentOrder?.id || "—"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                        <dt className="text-[#64748B]">Booked On</dt>
                        <dd className="font-semibold text-[#0F172A]">{formatIstDateTime(d.createdAt)}</dd>
                      </div>
                    </dl>
                  </section>

                  <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                      <History className="h-4 w-4 text-[#F43F5E]" />
                      <span>Appointment Activity Timeline</span>
                    </h3>
                    <ol className="space-y-3 border-l-2 border-[#FECDD3] pl-4">
                      {timeline.map((ev, idx) => (
                        <li key={idx} className="relative">
                          <span
                            className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ${
                              ev.tone === "green"
                                ? "bg-[#059669]"
                                : ev.tone === "amber"
                                  ? "bg-[#D97706]"
                                  : ev.tone === "red"
                                    ? "bg-[#DC2626]"
                                    : "bg-[#F43F5E]"
                            }`}
                          />
                          <p className="font-semibold text-[#0F172A]">{ev.label}</p>
                          <p className="text-[11px] text-[#64748B]">{ev.time}</p>
                        </li>
                      ))}
                    </ol>
                  </section>
                </div>

                {/* Cancellation & Refund Details */}
                {(d.cancelReason || (d.paymentOrder?.refunds.length ?? 0) > 0) ? (
                  <section className="rounded-2xl border border-rose-200 bg-[#FFF1F2]/70 p-4 space-y-1.5">
                    <p className="font-bold text-[#DC2626]">Cancellation &amp; Refund Details</p>
                    {d.cancelReason ? (
                      <p className="text-[#334155] [overflow-wrap:anywhere]">
                        <strong>Reason:</strong> {d.cancelReason}
                      </p>
                    ) : null}
                    {d.paymentOrder?.refunds.map((rf) => (
                      <p key={rf.id} className="text-[#334155] [overflow-wrap:anywhere]">
                        <strong>Refund ({rf.status}):</strong> {formatPaise(rf.amountMinor)} · {rf.reason}
                      </p>
                    ))}
                  </section>
                ) : null}
              </div>

              {/* Sticky Modal Footer */}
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
                {d.status === "PENDING_PAYMENT" && d.paymentOrder ? (
                  <Link
                    href={`/payments/checkout?orderId=${d.paymentOrder.id}`}
                    className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#059669] px-5 text-xs font-bold text-white transition hover:bg-[#047857] sm:w-auto"
                  >
                    Complete Payment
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
                ) : d.status === "COMPLETED" && d.review ? (
                  <Link
                    href="/reviews"
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 sm:w-auto"
                  >
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>View My Review</span>
                  </Link>
                ) : null}
                {d.paymentOrder?.status === "PAID" ? (
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => void handleInvoiceDownload(d.paymentOrder!.id)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-60 sm:w-auto"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileDown className="h-4 w-4" />
                    )}
                    <span>{isDownloading ? "Preparing Invoice…" : "Download Invoice"}</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })() : null}

      {/* Cancellation Confirmation Modal */}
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
                <dt className="text-[#64748B]">Doctor</dt>
                <dd className="font-bold text-[#0F172A]">{cancelTarget.provider.name}</dd>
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

      {/* Cancellation Success Modal */}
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
              Your appointment with <strong>{cancelSuccess.doctorName}</strong> on {cancelSuccess.when} has been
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

      {/* Write a Review Modal */}
      {reviewTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="review-modal-title" className="text-base font-extrabold text-[#0F172A]">
                Review Consultation with {reviewTarget.provider.name}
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
              Do not include private clinical details in a public review.
            </p>
            <div className="mt-3">
              <ReviewForm
                bookingId={reviewTarget.id}
                doctorName={reviewTarget.provider.name}
                doctorSpecialization={reviewTarget.provider.specialization}
                doctorAvatarFileId={reviewTarget.provider.avatarFileId}
                consultationDate={formatIstDateTime(reviewTarget.startsAt)}
                consultationMode={reviewTarget.mode}
                patientName={patientName}
                defaultExpanded
                onCancel={() => setReviewTarget(null)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
