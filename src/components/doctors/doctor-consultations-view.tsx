"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  FileText,
  History,
  Loader2,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Stethoscope,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  evaluateConsultationEligibility,
  formatCountdownDuration,
  formatElapsedSeconds,
} from "@/lib/consultation-lifecycle";
import { formatPaise } from "@/lib/money";
import {
  CompletionSuccessModal,
  ConfirmCompletionModal,
} from "@/components/doctors/completion-modals";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { useToasts } from "@/components/ui/toast";

export type ConsultationRow = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  mode: string | null;
  amountMinor: number;
  createdAt: string;
  updatedAt: string;
  cancelReason: string | null;
  consultationStartedAt?: string | null;
  consultationCompletedAt?: string | null;
  consultationDurationSeconds?: number | null;
  member: {
    id: string;
    name: string;
    avatarKey: string | null;
  };
  paymentOrder: {
    id: string;
    status: string;
    amountMinor: number;
    provider: string;
    providerPaymentId: string | null;
    paidAt: string | null;
  } | null;
  prescription: { id: string; createdAt: string } | null;
};

export type ConsultationsResponse = {
  serverNow?: string;
  items: ConsultationRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  counts: {
    all: number;
    today: number;
    upcoming: number;
    pending?: number;
    confirmed?: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  };
};

type TabKey = "all" | "today" | "upcoming" | "inProgress" | "completed" | "cancelled";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "all", label: "All Consultations" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "inProgress", label: "In Progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function humanMode(mode: string | null | undefined): string {
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Consultation";
}

function isOnlineMode(mode: string | null | undefined): boolean {
  return mode === "VIDEO" || mode === "AUDIO" || mode === "CHAT" || mode === "ONLINE";
}

function humanStatus(status: string): string {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "IN_PROGRESS") return "In Progress";
  if (status === "COMPLETED") return "Completed";
  if (status === "PENDING") return "Awaiting Approval";
  if (status === "PENDING_PAYMENT") return "Awaiting Payment";
  if (status === "CANCELLED") return "Cancelled";
  if (status === "REJECTED") return "Declined";
  if (status === "REFUNDED") return "Refunded";
  if (status === "NO_SHOW") return "No Show";
  return status;
}

function statusBadgeClass(status: string): string {
  if (status === "CONFIRMED" || status === "COMPLETED") return "border-emerald-200 bg-[#ECFDF5] text-[#059669]";
  if (status === "IN_PROGRESS") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "border-amber-200 bg-amber-50 text-[#D97706]";
  return "border-rose-200 bg-[#FFF1F2] text-[#DC2626]";
}

function paymentStatusLabel(row: ConsultationRow): string {
  if (row.amountMinor === 0 && !row.paymentOrder) return "Free Visit";
  const st = row.paymentOrder?.status;
  if (st === "PAID") return "Paid";
  if (st === "REFUNDED") return "Refunded";
  if (st === "FAILED") return "Failed";
  if (st === "PENDING" || st === "CREATED") return "Unpaid";
  return "Unpaid";
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function DoctorConsultationsView({
  initialData,
  todayLabel,
}: {
  initialData: ConsultationsResponse;
  todayLabel: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [data, setData] = useState<ConsultationsResponse>(initialData);
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [detailsRow, setDetailsRow] = useState<ConsultationRow | null>(null);
  const [completeConfirmRow, setCompleteConfirmRow] = useState<ConsultationRow | null>(null);
  const [completionSuccessOpen, setCompletionSuccessOpen] = useState(false);
  const [completionMemberNotified, setCompletionMemberNotified] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() =>
    initialData.serverNow ? Date.parse(initialData.serverNow) : Date.now(),
  );
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(() =>
    initialData.serverNow ? Date.parse(initialData.serverNow) - Date.now() : 0,
  );

  useEffect(() => {
    if (data.serverNow) {
      const parsed = Date.parse(data.serverNow);
      if (Number.isFinite(parsed)) {
        setServerOffsetMs(parsed - Date.now());
      }
    }
  }, [data.serverNow]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => clearInterval(timer);
  }, [serverOffsetMs]);

  const fetchConsultations = useCallback(
    async (overrides?: Partial<{
      tab: TabKey;
      q: string;
      mode: string;
      status: string;
      from: string;
      to: string;
      sort: string;
      page: number;
      pageSize: number;
    }>) => {
      setLoading(true);
      setErrorMsg(null);
      const next = {
        tab,
        q,
        mode,
        status,
        from,
        to,
        sort,
        page,
        pageSize,
        ...overrides,
      };
      const sp = new URLSearchParams();
      sp.set("tab", next.tab);
      if (next.q.trim()) sp.set("q", next.q.trim());
      if (next.mode !== "ALL") sp.set("mode", next.mode);
      if (next.status !== "ALL") sp.set("status", next.status);
      if (next.from) sp.set("from", next.from);
      if (next.to) sp.set("to", next.to);
      sp.set("sort", next.sort);
      sp.set("page", String(next.page));
      sp.set("pageSize", String(next.pageSize));

      try {
        const res = await api<ConsultationsResponse>(`/api/doctors/provider/consultations?${sp.toString()}`);
        setData(res);
      } catch {
        setErrorMsg("Could not load consultations right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [tab, q, mode, status, from, to, sort, page, pageSize],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDetailsRow(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!detailsRow) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [detailsRow]);

  async function completeConsultation(row: ConsultationRow) {
    if (actionBusyId) return;
    setActionBusyId(row.id);
    setModalError(null);
    try {
      const res = await api<{ memberNotified?: boolean }>(`/api/doctors/provider/appointments/${row.id}`, {
        method: "POST",
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      setCompleteConfirmRow(null);
      setCompletionMemberNotified(Boolean(res?.memberNotified));
      setCompletionSuccessOpen(true);
      await fetchConsultations();
      try {
        const snap = await api<unknown>("/api/doctors/provider/online-status");
        if (typeof BroadcastChannel !== "undefined") {
          const ch = new BroadcastChannel("fdf-doctor-availability");
          ch.postMessage(snap);
          ch.close();
        }
      } catch {
        // ignore availability refresh error
      }
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not complete consultation.";
      setModalError(msg);
      push(msg, "err");
    } finally {
      setActionBusyId(null);
    }
  }

  function handleTabChange(nextTab: TabKey) {
    setTab(nextTab);
    setPage(1);
    void fetchConsultations({ tab: nextTab, page: 1 });
  }

  function handleReset() {
    setTab("all");
    setQ("");
    setMode("ALL");
    setStatus("ALL");
    setFrom("");
    setTo("");
    setSort("newest");
    setPage(1);
    void fetchConsultations({
      tab: "all",
      q: "",
      mode: "ALL",
      status: "ALL",
      from: "",
      to: "",
      sort: "newest",
      page: 1,
    });
  }

  const summaryCards: Array<{
    key: TabKey;
    label: string;
    value: number;
    desc: string;
    icon: typeof Stethoscope;
    accent: string;
    iconBg: string;
  }> = [
    {
      key: "all",
      label: "Total Consultations",
      value: data.counts.all,
      desc: "All clinical visits",
      icon: Stethoscope,
      accent: "border-t-[#F43F5E]",
      iconBg: "bg-[#FFF1F2] text-[#F43F5E]",
    },
    {
      key: "today",
      label: "Today's Consultations",
      value: data.counts.today,
      desc: "Scheduled for today",
      icon: Calendar,
      accent: "border-t-[#0F172A]",
      iconBg: "bg-slate-100 text-[#0F172A]",
    },
    {
      key: "upcoming",
      label: "Upcoming",
      value: data.counts.upcoming,
      desc: "Confirmed future visits",
      icon: CalendarClock,
      accent: "border-t-[#D97706]",
      iconBg: "bg-amber-50 text-[#D97706]",
    },
    {
      key: "inProgress",
      label: "In Progress",
      value: data.counts.inProgress,
      desc: "Active right now",
      icon: Activity,
      accent: "border-t-sky-600",
      iconBg: "bg-sky-50 text-sky-700",
    },
    {
      key: "completed",
      label: "Completed",
      value: data.counts.completed,
      desc: "Finished consultations",
      icon: CheckCircle2,
      accent: "border-t-[#059669]",
      iconBg: "bg-[#ECFDF5] text-[#059669]",
    },
    {
      key: "cancelled",
      label: "Cancelled",
      value: data.counts.cancelled,
      desc: "Cancelled or declined",
      icon: CalendarX2,
      accent: "border-t-[#DC2626]",
      iconBg: "bg-[#FFF1F2] text-[#DC2626]",
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <header className="relative overflow-hidden rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#64748B]">
              <Link href="/doctors/dashboard" className="hover:text-[#F43F5E] hover:underline">
                Doctor Portal
              </Link>
              <span>/</span>
              <span className="font-bold text-[#0F172A]">Consultations</span>
              <span className="hidden sm:inline">·</span>
              <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                {todayLabel}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Clinical Consultations
            </h1>
            <p className="max-w-2xl text-sm text-[#64748B]">
              Manage active, upcoming, and historical patient consultations, start or complete visits, and issue clinical prescriptions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/doctors/dashboard/appointments"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span>All Appointments</span>
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchConsultations()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#F43F5E]" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* 6 Summary Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const active = tab === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleTabChange(card.key)}
              className={`rounded-2xl border border-t-4 bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
                card.accent
              } ${active ? "border-[#FECDD3] ring-2 ring-[#F43F5E]/20" : "border-[#E2E8F0]"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`grid h-8 w-8 place-items-center rounded-xl ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xl font-black text-[#0F172A]">{card.value}</span>
              </div>
              <p className="mt-2.5 text-xs font-bold text-[#0F172A]">{card.label}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">{card.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Tabs + Filters */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Consultation categories">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#F43F5E] text-white"
                    : "border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-[#0F172A]"
                  }`}
                >
                  {data.counts[t.key]}
                </span>
              </button>
            );
          })}
        </div>

        <form
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void fetchConsultations({ page: 1 });
          }}
        >
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Patient name or ref…"
              aria-label="Search consultations"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </label>

          <select
            aria-label="Consultation mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="ALL">All Modes</option>
            <option value="IN_PERSON">In-Person</option>
            <option value="VIDEO">Video</option>
            <option value="AUDIO">Audio</option>
            <option value="CHAT">Chat</option>
            <option value="ONLINE">Online</option>
          </select>

          <select
            aria-label="Consultation status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="PENDING">Awaiting Approval</option>
            <option value="PENDING_PAYMENT">Awaiting Payment</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REJECTED">Declined</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          />

          <input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          />

          <select
            aria-label="Sort order"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48]"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </form>
      </section>

      {/* Error / Loading / Empty / List */}
      {errorMsg ? (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
          <XCircle className="mx-auto h-9 w-9 text-[#DC2626]" />
          <p className="mt-2 text-sm font-bold text-[#0F172A]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void fetchConsultations()}
            className="mt-3 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white"
          >
            Retry
          </button>
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <Stethoscope className="mx-auto h-9 w-9 text-[#F43F5E]" />
          <h2 className="mt-3 text-base font-bold text-[#0F172A]">No consultations found</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            No consultations match the active tab or filter criteria.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xs lg:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.items.map((row) => {
                  const dur = Math.max(
                    10,
                    Math.round((new Date(row.endsAt).getTime() - new Date(row.startsAt).getTime()) / 60000),
                  );
                  const online = isOnlineMode(row.mode);
                  const eligibility = evaluateConsultationEligibility(
                    {
                      status: row.status,
                      startsAt: row.startsAt,
                      endsAt: row.endsAt,
                      amountMinor: row.amountMinor,
                      paymentStatus: row.paymentOrder?.status ?? null,
                    },
                    nowMs,
                  );
                  const canPrescribe = ["IN_PROGRESS", "COMPLETED"].includes(row.status);
                  const busy = actionBusyId === row.id;
                  const startedMs = row.consultationStartedAt
                    ? Date.parse(row.consultationStartedAt)
                    : Date.parse(row.updatedAt);
                  const elapsedSec =
                    row.status === "IN_PROGRESS" && Number.isFinite(startedMs)
                      ? Math.max(0, Math.floor((nowMs - startedMs) / 1000))
                      : 0;

                  const dynamicBadge =
                    eligibility.phase === "READY"
                      ? { label: "Confirmed", cls: "border-emerald-200 bg-[#ECFDF5] text-[#059669]" }
                      : eligibility.phase === "TODAY_UPCOMING"
                        ? { label: "Today's Appointment", cls: "border-amber-200 bg-amber-50 text-[#D97706]" }
                        : eligibility.phase === "FUTURE"
                          ? { label: "Upcoming", cls: "border-slate-200 bg-slate-100 text-[#334155]" }
                          : eligibility.phase === "ONGOING"
                            ? { label: "In Consultation", cls: "border-sky-200 bg-sky-50 text-sky-700" }
                            : { label: humanStatus(row.status), cls: statusBadgeClass(row.status) };

                  return (
                    <tr key={row.id} className="hover:bg-[#FFF1F2]/30 transition">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {row.member.avatarKey ? (
                            <img
                              src={`/api/files/${row.member.avatarKey}`}
                              alt={row.member.name}
                              className="h-9 w-9 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                            />
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                              {initials(row.member.name)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A]">{row.member.name}</p>
                            <p className="font-mono text-[11px] text-[#64748B]">Ref: {row.id.slice(0, 10)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{formatDate(row.startsAt)}</p>
                        <p className="text-[#64748B]">
                          {formatTime(row.startsAt)} – {formatTime(row.endsAt)} ({dur}m)
                        </p>
                        {eligibility.phase === "TODAY_UPCOMING" && eligibility.countdownMs > 0 ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <Clock className="h-3 w-3" />
                            <span>Starts in {formatCountdownDuration(eligibility.countdownMs)}</span>
                          </p>
                        ) : null}
                        {eligibility.phase === "ONGOING" ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700">
                            <Activity className="h-3 w-3" />
                            <span>Elapsed {formatElapsedSeconds(elapsedSec)}</span>
                          </p>
                        ) : null}
                        {eligibility.phase === "COMPLETED" && row.consultationCompletedAt ? (
                          <p className="mt-0.5 text-[11px] text-emerald-700">
                            Ended {formatTime(row.consultationCompletedAt)}
                            {row.consultationDurationSeconds !== null && row.consultationDurationSeconds !== undefined
                              ? ` · ${Math.max(1, Math.round(row.consultationDurationSeconds / 60))}m`
                              : ""}
                          </p>
                        ) : null}
                        {eligibility.phase === "CANCELLED" && row.cancelReason ? (
                          <p className="mt-0.5 max-w-[200px] truncate text-[11px] text-rose-600" title={row.cancelReason}>
                            {row.cancelReason}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                          {online ? <Video className="h-3 w-3" /> : <Stethoscope className="h-3 w-3" />}
                          <span>{humanMode(row.mode)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${dynamicBadge.cls}`}>
                          {dynamicBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0F172A]">
                          {row.amountMinor === 0 ? "Free" : formatPaise(row.amountMinor)}
                        </p>
                        <p className="text-[11px] text-[#64748B]">{paymentStatusLabel(row)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {online && ["CONFIRMED", "IN_PROGRESS"].includes(row.status) ? (
                            <Link
                              href={`/doctors/dashboard/messages?with=${row.member.id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                            >
                              {row.mode === "CHAT" ? <MessageSquare className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                              <span>{row.mode === "CHAT" ? "Chat" : "Messages"}</span>
                            </Link>
                          ) : null}
                          {eligibility.canComplete ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setModalError(null);
                                setCompleteConfirmRow(row);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#047857] disabled:opacity-50"
                            >
                              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              <span>Mark as Completed</span>
                            </button>
                          ) : null}
                          {canPrescribe ? (
                            <Link
                              href={`/doctors/prescriptions/${row.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                            >
                              <FileText className="h-3 w-3" />
                              <span>{row.prescription ? "View Rx" : "Prescribe"}</span>
                            </Link>
                          ) : null}
                          <button
                            type="button"
                            title={!eligibility.canComplete ? eligibility.reason : "View consultation details"}
                            onClick={() => setDetailsRow(row)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F172A] hover:bg-slate-50"
                          >
                            View Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-3 lg:hidden">
            {data.items.map((row) => {
              const dur = Math.max(
                10,
                Math.round((new Date(row.endsAt).getTime() - new Date(row.startsAt).getTime()) / 60000),
              );
              const online = isOnlineMode(row.mode);
              const eligibility = evaluateConsultationEligibility(
                {
                  status: row.status,
                  startsAt: row.startsAt,
                  endsAt: row.endsAt,
                  amountMinor: row.amountMinor,
                  paymentStatus: row.paymentOrder?.status ?? null,
                },
                nowMs,
              );
              const canPrescribe = ["IN_PROGRESS", "COMPLETED"].includes(row.status);
              const busy = actionBusyId === row.id;

              return (
                <article key={row.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                        {initials(row.member.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#0F172A]">{row.member.name}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">Ref: {row.id.slice(0, 10)}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(row.status)}`}>
                      {humanStatus(row.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Schedule</p>
                      <p className="font-semibold text-[#0F172A]">{formatDate(row.startsAt)}</p>
                      <p className="text-[11px] text-[#334155]">
                        {formatTime(row.startsAt)} – {formatTime(row.endsAt)} ({dur}m)
                      </p>
                      {eligibility.phase === "TODAY_UPCOMING" && eligibility.countdownMs > 0 ? (
                        <p className="mt-0.5 text-[11px] font-semibold text-amber-700">
                          Starts in {formatCountdownDuration(eligibility.countdownMs)}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Mode &amp; Payment</p>
                      <p className="font-semibold text-[#0F172A]">{humanMode(row.mode)}</p>
                      <p className="text-[11px] text-[#334155]">
                        {row.amountMinor === 0 ? "Free" : formatPaise(row.amountMinor)} · {paymentStatusLabel(row)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailsRow(row)}
                      className="flex-1 rounded-xl border border-[#E2E8F0] bg-white py-2 text-xs font-bold text-[#0F172A]"
                    >
                      View Details
                    </button>
                    {online && ["CONFIRMED", "IN_PROGRESS"].includes(row.status) ? (
                      <Link
                        href={`/doctors/dashboard/messages?with=${row.member.id}`}
                        className="flex-1 rounded-xl bg-[#0F172A] py-2 text-center text-xs font-bold text-white"
                      >
                        {row.mode === "CHAT" ? "Chat" : "Messages"}
                      </Link>
                    ) : null}
                    {eligibility.canComplete ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setModalError(null);
                          setCompleteConfirmRow(row);
                        }}
                        className="flex-1 rounded-xl bg-[#059669] py-2 text-xs font-bold text-white"
                      >
                        Mark as Completed
                      </button>
                    ) : null}
                    {canPrescribe ? (
                      <Link
                        href={`/doctors/prescriptions/${row.id}`}
                        className="flex-1 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] py-2 text-center text-xs font-bold text-[#E11D48]"
                      >
                        {row.prescription ? "View Rx" : "Prescribe"}
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <PaginationControls
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            pageCount={data.pageCount}
            itemLabel="consultations"
            loading={loading}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              void fetchConsultations({ page: nextPage });
            }}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
              void fetchConsultations({ pageSize: nextSize, page: 1 });
            }}
          />
        </>
      )}

      {/* Centered Consultation Details Modal */}
      {detailsRow ? (() => {
        const r = detailsRow;
        const dur = Math.max(10, Math.round((new Date(r.endsAt).getTime() - new Date(r.startsAt).getTime()) / 60000));
        const timeline = [
          { label: "Appointment created", time: formatDateTime(r.createdAt) },
          ...(r.paymentOrder?.paidAt ? [{ label: "Payment received", time: formatDateTime(r.paymentOrder.paidAt) }] : []),
          { label: `Current status: ${humanStatus(r.status)}`, time: formatDateTime(r.updatedAt) },
          ...(r.prescription ? [{ label: "Prescription issued", time: formatDateTime(r.prescription.createdAt) }] : []),
        ];

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="consultation-details-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDetailsRow(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 backdrop-blur-xs animate-in fade-in duration-150 sm:p-6"
          >
            <div className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white shadow-2xl animate-in zoom-in-95 duration-150">
              <div className="shrink-0 flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFF1F2]/60 px-6 py-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Consultation Details</p>
                  <h2 id="consultation-details-title" className="text-lg font-extrabold text-[#0F172A]">
                    {r.member.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-[11px] text-[#64748B]">Ref: {r.id}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(r.id);
                        setCopiedId(r.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold"
                    >
                      {copiedId === r.id ? <Check className="h-3 w-3 text-[#059669]" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === r.id ? "Copied" : "Copy"}</span>
                    </button>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(r.status)}`}>
                      {humanStatus(r.status)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close consultation details"
                  onClick={() => setDetailsRow(null)}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <p className="text-[#64748B]">Date &amp; Time</p>
                    <p className="mt-1 font-bold text-[#0F172A]">{formatDate(r.startsAt)}</p>
                    <p className="text-[#334155]">
                      {formatTime(r.startsAt)} – {formatTime(r.endsAt)} ({dur} min)
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <p className="text-[#64748B]">Mode &amp; Payment</p>
                    <p className="mt-1 font-bold text-[#0F172A]">{humanMode(r.mode)}</p>
                    <p className="text-[#334155]">
                      {r.amountMinor === 0 ? "Free" : formatPaise(r.amountMinor)} · {paymentStatusLabel(r)}
                    </p>
                  </div>
                </div>

                {r.cancelReason ? (
                  <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] p-3.5 text-[#DC2626]">
                    <strong>Cancellation Reason:</strong> {r.cancelReason}
                  </div>
                ) : null}

                <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                  <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                    <History className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>Activity Timeline</span>
                  </p>
                  <ol className="space-y-2.5 border-l-2 border-[#FECDD3] pl-4">
                    {timeline.map((ev, i) => (
                      <li key={i} className="relative">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#F43F5E]" />
                        <p className="font-semibold text-[#0F172A]">{ev.label}</p>
                        <p className="text-[11px] text-[#64748B]">{ev.time}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5 flex flex-wrap justify-end gap-2">
                {["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(r.status) ? (
                  <Link
                    href={`/doctors/prescriptions/${r.id}`}
                    className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2 text-xs font-bold text-[#E11D48]"
                  >
                    {r.prescription ? "View Prescription" : "Create Prescription"}
                  </Link>
                ) : null}
                {isOnlineMode(r.mode) && ["CONFIRMED", "IN_PROGRESS"].includes(r.status) ? (
                  <Link
                    href={`/doctors/dashboard/messages?with=${r.member.id}`}
                    className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white"
                  >
                    Open Conversation
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDetailsRow(null)}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#0F172A]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })() : null}
      <ConfirmCompletionModal
        open={Boolean(completeConfirmRow)}
        patientName={completeConfirmRow?.member.name || "Patient"}
        appointmentTime={
          completeConfirmRow
            ? `${formatDate(completeConfirmRow.startsAt)} · ${formatTime(completeConfirmRow.startsAt)}`
            : ""
        }
        modeLabel={humanMode(completeConfirmRow?.mode)}
        reference={completeConfirmRow ? completeConfirmRow.id.slice(0, 12) : ""}
        pending={Boolean(actionBusyId)}
        error={modalError}
        onCancel={() => !actionBusyId && setCompleteConfirmRow(null)}
        onConfirm={() => {
          if (completeConfirmRow) void completeConsultation(completeConfirmRow);
        }}
      />

      <CompletionSuccessModal
        open={completionSuccessOpen}
        memberNotified={completionMemberNotified}
        onClose={() => setCompletionSuccessOpen(false)}
      />
    </div>
  );
}
