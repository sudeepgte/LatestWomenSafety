"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  History,
  Loader2,
  MessageSquare,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { PaginationControls } from "@/components/doctors/pagination-controls";
import { useToasts } from "@/components/ui/toast";

export type PatientDirectoryItem = {
  id: string;
  name: string;
  avatarKey: string | null;
  totalAppointments: number;
  completedCount: number;
  upcomingCount: number;
  prescriptionCount: number;
  lastCompletedAt: string | null;
  nextUpcomingAt: string | null;
  modes: string[];
  visitBadge: string;
  hasConversation: boolean;
};

export type PatientsDirectoryResponse = {
  items: PatientDirectoryItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  stats: {
    totalPatients: number;
    newThisMonth: number;
    withUpcoming: number;
    withCompleted: number;
    returningPatients: number;
    withPrescriptions: number;
    awaitingFirstCompleted: number;
  };
  tabCounts: {
    all: number;
    upcoming: number;
    previouslyConsulted: number;
    returning: number;
  };
  upcomingVisits: Array<{
    bookingId: string;
    patientId: string;
    patientName: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
  }>;
  recentActivity: Array<{
    id: string;
    type: string;
    title: string;
    patientName: string;
    timestamp: string;
  }>;
};

type PatientDetailResponse = {
  patient: {
    id: string;
    name: string;
    avatarKey: string | null;
    firstAppointmentAt: string;
    totalAppointments: number;
    completedCount: number;
    upcomingCount: number;
    hasConversation: boolean;
  };
  appointments: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
    amountMinor: number;
    paymentStatus: string | null;
    prescriptionId: string | null;
  }>;
  prescriptions: Array<{
    id: string;
    bookingId: string;
    createdAt: string;
    appointmentDate: string;
    mode: string | null;
  }>;
  upcomingVisits: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
  }>;
  timeline: Array<{
    label: string;
    time: string;
    ref: string;
  }>;
};

type TabKey = "all" | "upcoming" | "previouslyConsulted" | "returning";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "all", label: "All Patients" },
  { key: "upcoming", label: "Upcoming Visits" },
  { key: "previouslyConsulted", label: "Previously Consulted" },
  { key: "returning", label: "Returning Patients" },
];

function humanMode(mode: string | null | undefined) {
  if (mode === "VIDEO") return "Video";
  if (mode === "AUDIO") return "Audio";
  if (mode === "CHAT") return "Chat";
  if (mode === "ONLINE") return "Online";
  return "In-Person";
}

function humanStatus(status: string) {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "IN_PROGRESS") return "In Progress";
  if (status === "COMPLETED") return "Completed";
  if (status === "PENDING") return "Awaiting Approval";
  if (status === "PENDING_PAYMENT") return "Awaiting Payment";
  if (status === "CANCELLED") return "Cancelled";
  if (status === "REJECTED") return "Declined";
  if (status === "REFUNDED") return "Refunded";
  return status;
}

function visitBadgeClass(badge: string) {
  if (badge === "Returning Patient") return "border-emerald-200 bg-[#ECFDF5] text-[#059669]";
  if (badge === "Upcoming Visit") return "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]";
  if (badge === "Previously Consulted") return "border-slate-200 bg-slate-100 text-[#0F172A]";
  return "border-amber-200 bg-amber-50 text-[#D97706]";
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

export function DoctorPatientsView({
  initialData,
  todayLabel,
}: {
  initialData: PatientsDirectoryResponse;
  todayLabel: string;
}) {
  const push = useToasts((state) => state.push);

  const [data, setData] = useState<PatientsDirectoryResponse>(initialData);
  const [tab, setTab] = useState<TabKey>("all");
  const [visitStatus, setVisitStatus] = useState("ALL");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("recently_booked");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<PatientDetailResponse | null>(null);
  const [detailTab, setDetailTab] = useState<"appointments" | "prescriptions" | "timeline">("appointments");

  const fetchDirectory = useCallback(
    async (overrides?: Partial<{
      tab: TabKey;
      visitStatus: string;
      q: string;
      mode: string;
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
        visitStatus,
        q,
        mode,
        from,
        to,
        sort,
        page,
        pageSize,
        ...overrides,
      };
      const sp = new URLSearchParams();
      sp.set("tab", next.tab);
      if (next.visitStatus !== "ALL") sp.set("visitStatus", next.visitStatus);
      if (next.q.trim()) sp.set("q", next.q.trim());
      if (next.mode !== "ALL") sp.set("mode", next.mode);
      if (next.from) sp.set("from", next.from);
      if (next.to) sp.set("to", next.to);
      sp.set("sort", next.sort);
      sp.set("page", String(next.page));
      sp.set("pageSize", String(next.pageSize));

      try {
        const res = await api<PatientsDirectoryResponse>(`/api/doctors/provider/patients?${sp.toString()}`);
        setData(res);
      } catch {
        setErrorMsg("Could not load patient records right now. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [tab, visitStatus, q, mode, from, to, sort, page, pageSize],
  );

  async function openPatientModal(patientId: string, initialSection: "appointments" | "prescriptions" | "timeline" = "appointments") {
    setDetailModalOpen(true);
    setDetailTab(initialSection);
    setDetailLoading(true);
    setDetailError(null);
    setDetailData(null);
    try {
      const res = await api<PatientDetailResponse>(`/api/doctors/provider/patients/${patientId}`);
      setDetailData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load patient details.";
      setDetailError(msg);
      push(msg, "err");
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDetailModalOpen(false);
        setMobileFiltersOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!detailModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [detailModalOpen]);

  function handleTabChange(nextTab: TabKey) {
    setTab(nextTab);
    setVisitStatus("ALL");
    setPage(1);
    void fetchDirectory({ tab: nextTab, visitStatus: "ALL", page: 1 });
  }

  function handleReset() {
    setTab("all");
    setVisitStatus("ALL");
    setQ("");
    setMode("ALL");
    setFrom("");
    setTo("");
    setSort("recently_booked");
    setPage(1);
    void fetchDirectory({
      tab: "all",
      visitStatus: "ALL",
      q: "",
      mode: "ALL",
      from: "",
      to: "",
      sort: "recently_booked",
      page: 1,
    });
  }

  const statCards = [
    {
      label: "Total Patients",
      value: data.stats.totalPatients,
      desc: "Unique patients in practice",
      icon: Users,
      navy: true,
      accent: "",
      onClick: () => handleTabChange("all"),
    },
    {
      label: "New This Month",
      value: data.stats.newThisMonth,
      desc: "First visit this month",
      icon: UserPlus,
      navy: false,
      accent: "border-t-[#F43F5E]",
      onClick: () => {
        setTab("all");
        setVisitStatus("NEW");
        setPage(1);
        void fetchDirectory({ tab: "all", visitStatus: "NEW", page: 1 });
      },
    },
    {
      label: "Upcoming Visits",
      value: data.stats.withUpcoming,
      desc: "Patients scheduled next",
      icon: CalendarClock,
      navy: false,
      accent: "border-t-[#D97706]",
      onClick: () => handleTabChange("upcoming"),
    },
    {
      label: "Completed Visits",
      value: data.stats.withCompleted,
      desc: "Consulted at least once",
      icon: CheckCircle2,
      navy: false,
      accent: "border-t-[#059669]",
      onClick: () => handleTabChange("previouslyConsulted"),
    },
    {
      label: "Returning Patients",
      value: data.stats.returningPatients,
      desc: "2+ completed visits",
      icon: Repeat,
      navy: false,
      accent: "border-t-[#059669]",
      onClick: () => handleTabChange("returning"),
    },
    {
      label: "With Prescriptions",
      value: data.stats.withPrescriptions,
      desc: "Issued clinical notes",
      icon: FileText,
      navy: false,
      accent: "border-t-[#E11D48]",
      onClick: () => {
        setTab("all");
        setVisitStatus("WITH_PRESCRIPTIONS");
        setPage(1);
        void fetchDirectory({ tab: "all", visitStatus: "WITH_PRESCRIPTIONS", page: 1 });
      },
    },
  ];

  const completedPct =
    data.stats.totalPatients > 0
      ? Math.round((data.stats.withCompleted / data.stats.totalPatients) * 100)
      : 0;
  const awaitingPct = data.stats.totalPatients > 0 ? 100 - completedPct : 0;

  return (
    <div className="w-full min-w-0 space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <header className="rounded-3xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF1F2]/60 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#64748B]">
              <Link href="/doctors/dashboard" className="hover:text-[#F43F5E] hover:underline">
                Doctor Portal
              </Link>
              <span>/</span>
              <span className="font-bold text-[#0F172A]">Patients</span>
              <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                {todayLabel}
              </span>
              <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F172A]">
                {data.stats.totalPatients} {data.stats.totalPatients === 1 ? "Patient" : "Patients"}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F43F5E] text-white shadow-2xs">
                <Users className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                Patient Management Centre
              </h1>
            </div>
            <p className="max-w-2xl text-sm text-[#64748B]">
              Manage your patients, review consultation history, track upcoming appointments and access relevant clinical records from one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/doctors/dashboard/appointments"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <CalendarCheck2 className="h-4 w-4" />
              <span>View Appointments</span>
            </Link>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchDirectory()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#F43F5E]" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* 6 Patient Overview Statistic Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`rounded-2xl border p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
                card.navy
                  ? "border-[#0F172A] bg-[#0F172A] text-white"
                  : `border-[#E2E8F0] border-t-4 ${card.accent} bg-white`
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-xl ${
                    card.navy ? "bg-white/10 text-[#FECDD3]" : "bg-[#FFF1F2] text-[#F43F5E]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className={`text-xl font-black ${card.navy ? "text-white" : "text-[#0F172A]"}`}>
                  {card.value}
                </span>
              </div>
              <p className={`mt-2.5 text-xs font-bold ${card.navy ? "text-white" : "text-[#0F172A]"}`}>
                {card.label}
              </p>
              <p className={`mt-0.5 text-[11px] ${card.navy ? "text-slate-300" : "text-[#64748B]"}`}>
                {card.desc}
              </p>
            </button>
          );
        })}
      </section>

      {/* Tabs + Search & Filters */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Patient directory categories">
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
                    {data.tabCounts[t.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#F43F5E]" />
            <span>{mobileFiltersOpen ? "Hide Filters" : "More Filters"}</span>
          </button>
        </div>

        <form
          className={`grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1fr_auto] ${
            mobileFiltersOpen ? "grid" : "hidden lg:grid"
          }`}
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void fetchDirectory({ page: 1 });
          }}
        >
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Patient name or appointment ref…"
              aria-label="Search patients"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </label>

          <select
            aria-label="Patient visit status"
            value={visitStatus}
            onChange={(e) => setVisitStatus(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="ALL">All Patients</option>
            <option value="UPCOMING">Upcoming Visits</option>
            <option value="COMPLETED">Completed Visits</option>
            <option value="NEW">New Patients</option>
            <option value="RETURNING">Returning Patients</option>
            <option value="WITH_PRESCRIPTIONS">Patients With Prescriptions</option>
          </select>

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

          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
          />

          <input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
          />

          <select
            aria-label="Sort patients"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="recently_booked">Recently Booked</option>
            <option value="next_upcoming">Next Upcoming Visit</option>
            <option value="recently_consulted">Recently Consulted</option>
            <option value="most_appointments">Most Appointments</option>
          </select>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </form>
      </section>

      {/* 70% / 30% Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2.3fr)_minmax(0,1fr)] lg:items-start">
        {/* Left 70%: Patient Directory */}
        <div className="min-w-0 space-y-4">
          {errorMsg ? (
            <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
              <XCircle className="mx-auto h-9 w-9 text-[#DC2626]" />
              <p className="mt-2 text-sm font-bold text-[#0F172A]">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void fetchDirectory()}
                className="mt-3 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white"
              >
                Retry
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
              ))}
            </div>
          ) : data.stats.totalPatients === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <Users className="mx-auto h-9 w-9 text-[#F43F5E]" />
              <h2 className="mt-3 text-base font-bold text-[#0F172A]">No patients in your practice yet</h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Patients appear automatically when someone books a consultation with you.
              </p>
            </div>
          ) : data.items.length === 0 ? (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-10 text-center">
              <Search className="mx-auto h-8 w-8 text-[#64748B]" />
              <h2 className="mt-3 text-base font-bold text-[#0F172A]">No patients match your selected filters</h2>
              <p className="mt-1 text-xs text-[#64748B]">Try adjusting your search or resetting active filters.</p>
              <button
                type="button"
                onClick={handleReset}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-bold text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-xs md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Visits</th>
                      <th className="px-4 py-3">Last / Next Visit</th>
                      <th className="px-4 py-3">Modes &amp; Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {data.items.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FFF1F2]/30 transition">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            {p.avatarKey ? (
                              <img
                                src={`/api/files/${p.avatarKey}`}
                                alt={p.name}
                                className="h-10 w-10 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                              />
                            ) : (
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                                {initials(p.name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F172A] [overflow-wrap:anywhere]">{p.name}</p>
                              <p className="text-[11px] text-[#64748B]">
                                {p.prescriptionCount} {p.prescriptionCount === 1 ? "prescription" : "prescriptions"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#0F172A]">{p.totalAppointments} total</p>
                          <p className="text-[11px] text-[#64748B]">
                            {p.completedCount} completed · {p.upcomingCount} upcoming
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-[#334155]">
                            Last: <strong>{p.lastCompletedAt ? formatDate(p.lastCompletedAt) : "—"}</strong>
                          </p>
                          <p className="text-[#059669]">
                            Next: <strong>{p.nextUpcomingAt ? formatDate(p.nextUpcomingAt) : "—"}</strong>
                          </p>
                        </td>
                        <td className="px-4 py-3.5 space-y-1">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${visitBadgeClass(p.visitBadge)}`}>
                            {p.visitBadge}
                          </span>
                          <p className="text-[11px] text-[#64748B]">
                            {p.modes.length ? p.modes.map((m) => humanMode(m)).join(", ") : "In-Person"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openPatientModal(p.id, "appointments")}
                              className="rounded-lg bg-[#F43F5E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#E11D48]"
                            >
                              View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => void openPatientModal(p.id, "appointments")}
                              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              Appointments
                            </button>
                            {p.prescriptionCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => void openPatientModal(p.id, "prescriptions")}
                                className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-bold text-[#E11D48]"
                              >
                                Prescriptions
                              </button>
                            ) : null}
                            {p.hasConversation ? (
                              <Link
                                href={`/messages?with=${p.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                <MessageSquare className="h-3 w-3" />
                                <span>Message</span>
                              </Link>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="grid gap-3 md:hidden">
                {data.items.map((p) => (
                  <article key={p.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                          {initials(p.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0F172A]">{p.name}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {p.totalAppointments} appointments · {p.completedCount} completed
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${visitBadgeClass(p.visitBadge)}`}>
                        {p.visitBadge}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-2.5 text-[11px]">
                      <div>
                        <span className="text-[#64748B]">Last Completed</span>
                        <p className="font-bold text-[#0F172A]">
                          {p.lastCompletedAt ? formatDate(p.lastCompletedAt) : "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#64748B]">Next Scheduled</span>
                        <p className="font-bold text-[#059669]">
                          {p.nextUpcomingAt ? formatDate(p.nextUpcomingAt) : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void openPatientModal(p.id, "appointments")}
                        className="flex-1 rounded-xl bg-[#F43F5E] py-2 text-xs font-bold text-white"
                      >
                        View Patient Details
                      </button>
                      {p.hasConversation ? (
                        <Link
                          href={`/messages?with=${p.id}`}
                          className="rounded-xl bg-[#0F172A] px-3 py-2 text-xs font-bold text-white"
                        >
                          Message
                        </Link>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>

              <PaginationControls
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                pageCount={data.pageCount}
                itemLabel="patients"
                loading={loading}
                onPageChange={(p) => {
                  setPage(p);
                  void fetchDirectory({ page: p });
                }}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                  void fetchDirectory({ pageSize: size, page: 1 });
                }}
              />
            </>
          )}
        </div>

        {/* Right 30%: Upcoming Visits, Recent Activity & Distribution */}
        <aside className="min-w-0 space-y-4">
          {/* Upcoming Patient Visits */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A]">
                <Calendar className="h-4 w-4 text-[#F43F5E]" />
                <span>Upcoming Patient Visits</span>
              </h2>
              <Link href="/doctors/dashboard/appointments" className="text-[11px] font-bold text-[#F43F5E] hover:underline">
                All →
              </Link>
            </div>
            {data.upcomingVisits.length === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#64748B]">No upcoming patient visits scheduled.</p>
            ) : (
              <div className="space-y-2">
                {data.upcomingVisits.map((v) => (
                  <div key={v.bookingId} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-[#0F172A]">{v.patientName}</span>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#E11D48] border border-[#FECDD3]">
                        {humanMode(v.mode)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#334155]">
                      {formatDate(v.startsAt)} · {formatTime(v.startsAt)}
                    </p>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[10px] font-semibold text-[#64748B]">{humanStatus(v.status)}</span>
                      <button
                        type="button"
                        onClick={() => void openPatientModal(v.patientId, "appointments")}
                        className="text-[11px] font-bold text-[#F43F5E] hover:underline"
                      >
                        View Appointment
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Patient Distribution */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-extrabold text-[#0F172A]">Patient Distribution</h2>
            {data.stats.totalPatients === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                Distribution appears once patients book consultations.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-100 flex">
                  <div className="bg-[#059669]" style={{ width: `${completedPct}%` }} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#334155]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                    <span>Completed consultations</span>
                  </span>
                  <strong className="text-[#0F172A]">
                    {data.stats.withCompleted} ({completedPct}%)
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[#334155]">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span>Awaiting first completed</span>
                  </span>
                  <strong className="text-[#0F172A]">
                    {data.stats.awaitingFirstCompleted} ({awaitingPct}%)
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Recent Patient Activity */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A]">
              <Activity className="h-4 w-4 text-[#F43F5E]" />
              <span>Recent Patient Activity</span>
            </h2>
            {data.recentActivity.length === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#64748B]">No recent patient activity.</p>
            ) : (
              <ol className="space-y-2.5 border-l-2 border-[#FECDD3] pl-3.5 text-xs">
                {data.recentActivity.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[19px] top-1 h-2 w-2 rounded-full bg-[#F43F5E]" />
                    <p className="font-semibold text-[#0F172A]">
                      {ev.title} · <span className="text-[#E11D48]">{ev.patientName}</span>
                    </p>
                    <p className="text-[10px] text-[#64748B]">{formatDateTime(ev.timestamp)}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>

      {/* Centered Patient Details Modal */}
      {detailModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="patient-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 backdrop-blur-xs animate-in fade-in duration-150 sm:p-6"
        >
          <div className="flex max-h-[90vh] w-full max-w-[840px] flex-col overflow-hidden rounded-[22px] border border-[#E2E8F0] bg-white shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="shrink-0 flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFF1F2]/60 px-6 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Patient Record</p>
                <h2 id="patient-detail-title" className="text-lg font-extrabold text-[#0F172A]">
                  {detailData?.patient.name || "Loading Patient Details…"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close patient details"
                onClick={() => setDetailModalOpen(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {detailLoading ? (
                <div className="flex items-center justify-center py-12 gap-2 text-sm font-semibold text-[#0F172A]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#F43F5E]" />
                  <span>Loading authorized patient records…</span>
                </div>
              ) : detailError || !detailData ? (
                <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] p-6 text-center text-[#DC2626]">
                  {detailError || "Patient details could not be loaded."}
                </div>
              ) : (
                <>
                  {/* Overview */}
                  <div className="grid gap-3 sm:grid-cols-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div>
                      <p className="text-[#64748B]">First Appointment</p>
                      <p className="mt-0.5 font-bold text-[#0F172A]">{formatDate(detailData.patient.firstAppointmentAt)}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Total Appointments</p>
                      <p className="mt-0.5 font-bold text-[#0F172A]">{detailData.patient.totalAppointments}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Completed Visits</p>
                      <p className="mt-0.5 font-bold text-[#059669]">{detailData.patient.completedCount}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Upcoming Visits</p>
                      <p className="mt-0.5 font-bold text-[#E11D48]">{detailData.patient.upcomingCount}</p>
                    </div>
                  </div>

                  {/* Section Switcher */}
                  <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
                    {(["appointments", "prescriptions", "timeline"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDetailTab(t)}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                          detailTab === t
                            ? "bg-[#F43F5E] text-white"
                            : "border border-[#E2E8F0] bg-white text-[#334155]"
                        }`}
                      >
                        {t === "appointments"
                          ? `Appointment History (${detailData.appointments.length})`
                          : t === "prescriptions"
                            ? `Prescriptions (${detailData.prescriptions.length})`
                            : `Clinical Timeline (${detailData.timeline.length})`}
                      </button>
                    ))}
                  </div>

                  {detailTab === "appointments" ? (
                    <div className="space-y-2">
                      {detailData.appointments.map((a) => (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-3">
                          <div>
                            <p className="font-bold text-[#0F172A]">
                              {formatDate(a.startsAt)} · {formatTime(a.startsAt)} – {formatTime(a.endsAt)}
                            </p>
                            <p className="font-mono text-[11px] text-[#64748B]">
                              Ref: {a.id} · {humanMode(a.mode)}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-bold text-[#0F172A]">
                              {humanStatus(a.status)}
                            </span>
                            <p className="mt-1 text-[11px] text-[#64748B]">
                              {a.amountMinor === 0 ? "Free" : formatPaise(a.amountMinor)} · {a.paymentStatus || "Unpaid"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : detailTab === "prescriptions" ? (
                    detailData.prescriptions.length === 0 ? (
                      <p className="rounded-xl bg-[#F8FAFC] p-6 text-center text-[#64748B]">
                        No prescriptions issued for this patient yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {detailData.prescriptions.map((rx) => (
                          <div key={rx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] p-3">
                            <div>
                              <p className="font-bold text-[#0F172A]">Prescription Ref: {rx.id.slice(0, 10)}</p>
                              <p className="text-[11px] text-[#64748B]">
                                Visit: {formatDate(rx.appointmentDate)} · Created: {formatDateTime(rx.createdAt)}
                              </p>
                            </div>
                            <Link
                              href={`/doctors/prescriptions/${rx.bookingId}`}
                              className="rounded-xl bg-[#FFF1F2] px-3 py-1.5 font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                            >
                              View Prescription
                            </Link>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <ol className="space-y-3 border-l-2 border-[#FECDD3] pl-4">
                      {detailData.timeline.map((ev, i) => (
                        <li key={i} className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#F43F5E]" />
                          <p className="font-semibold text-[#0F172A]">
                            {ev.label} <span className="font-mono text-[11px] text-[#64748B]">({ev.ref})</span>
                          </p>
                          <p className="text-[11px] text-[#64748B]">{formatDateTime(ev.time)}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}
            </div>

            <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5 flex justify-end gap-2">
              {detailData?.patient.hasConversation ? (
                <Link
                  href={`/messages?with=${detailData.patient.id}`}
                  className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white"
                >
                  Open Conversation
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
