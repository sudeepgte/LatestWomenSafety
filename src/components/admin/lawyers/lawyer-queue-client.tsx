"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FilterX,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import {
  assertLawyerQueuePayload,
  describeLawyerMode,
  type LawyerQueuePayload,
  type LawyerQueueRow,
} from "@/lib/lawyer-admin";
import {
  AdminDetailDrawer,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
} from "@/components/admin/admin-ops-shared";
import {
  LawyerAvatarChip,
  LawyerDecisionModal,
  LawyerEmptyState,
  LawyerReadinessMeter,
  LawyerVerificationBadge,
  type LawyerDecisionTarget,
} from "@/components/admin/lawyers/lawyer-shared-ui";
import { useToasts } from "@/components/ui/toast";

const QUEUE_TABS = [
  { key: "PENDING_REVIEW", label: "Pending Review", href: "/admin/pending-lawyers" },
  { key: "APPROVED", label: "Verified Advocates", href: "/admin/verified-lawyers" },
  { key: "CHANGES_REQUESTED", label: "Changes Requested", href: "/admin/changes-requested-lawyers" },
  { key: "REJECTED", label: "Rejected", href: "/admin/rejected-lawyers" },
  { key: "SUSPENDED", label: "Suspended", href: "/admin/suspended-lawyers" },
] as const;

const QUEUE_HEADERS: Record<string, { title: string; subtitle: string; emptyTitle: string; emptyBody: string }> = {
  PENDING_REVIEW: {
    title: "Pending Advocate Verifications",
    subtitle: "Review Bar Council enrollment IDs, legal qualifications, chamber verification, and statutory declarations before directory approval.",
    emptyTitle: "No Pending Advocate Applications",
    emptyBody: "Every submitted advocate credential dossier has been processed.",
  },
  APPROVED: {
    title: "Verified Women Advocates Directory",
    subtitle: "Active Bar Council verified lawyers open for client consultations and confidential legal matters.",
    emptyTitle: "No Verified Advocates Found",
    emptyBody: "No advocates match the active filters in the verified directory.",
  },
  CHANGES_REQUESTED: {
    title: "Advocate Applications Awaiting Corrections",
    subtitle: "Track returned advocate applications, review feedback instructions, and send reminders for resubmission.",
    emptyTitle: "No Pending Change Requests",
    emptyBody: "There are currently no advocate applications awaiting corrections.",
  },
  REJECTED: {
    title: "Rejected Advocate Applications",
    subtitle: "Review declined submissions and administrative compliance reasons, or reopen applications for updated credential submission.",
    emptyTitle: "No Rejected Advocate Applications",
    emptyBody: "There are zero rejected advocate applications on record.",
  },
  SUSPENDED: {
    title: "Suspended Advocates",
    subtitle: "Temporarily unlisted advocates with preserved client matter history. Reactivate only after compliance clearance.",
    emptyTitle: "No Suspended Advocates",
    emptyBody: "All verified advocates are currently in good standing with zero active suspensions.",
  },
};

export function LawyerQueueClient({
  status,
  initialData,
}: {
  status: string;
  initialData: LawyerQueuePayload;
}) {
  const { push } = useToasts();
  const [data, setData] = useState<LawyerQueuePayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [practiceArea, setPracticeArea] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState("");
  const [city, setCity] = useState("");
  const [court, setCourt] = useState("");
  const [experienceBand, setExperienceBand] = useState("");
  const [docStatus, setDocStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("submitted_desc");
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [pageSize, setPageSize] = useState(initialData.meta.pageSize || 10);

  const [inspectRow, setInspectRow] = useState<LawyerQueueRow | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<LawyerDecisionTarget | null>(null);
  const [remindingId, setRemindingId] = useState<string | null>(null);

  const fetchQueue = useCallback(
    async (overrides?: {
      page?: number;
      pageSize?: number;
      q?: string;
      practiceArea?: string;
      stateBarCouncil?: string;
      city?: string;
      court?: string;
      experienceBand?: string;
      docStatus?: string;
      dateFrom?: string;
      dateTo?: string;
      sort?: string;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams({
          status,
          page: String(overrides?.page ?? page),
          pageSize: String(overrides?.pageSize ?? pageSize),
          sort: overrides?.sort ?? sort,
        });
        const nextQ = overrides?.q ?? q;
        const nextPa = overrides?.practiceArea ?? practiceArea;
        const nextBar = overrides?.stateBarCouncil ?? stateBarCouncil;
        const nextCity = overrides?.city ?? city;
        const nextCourt = overrides?.court ?? court;
        const nextExp = overrides?.experienceBand ?? experienceBand;
        const nextDoc = overrides?.docStatus ?? docStatus;
        const nextFrom = overrides?.dateFrom ?? dateFrom;
        const nextTo = overrides?.dateTo ?? dateTo;
        if (nextQ.trim()) sp.set("q", nextQ.trim());
        if (nextPa) sp.set("practiceArea", nextPa);
        if (nextBar) sp.set("stateBarCouncil", nextBar);
        if (nextCity) sp.set("city", nextCity);
        if (nextCourt) sp.set("court", nextCourt);
        if (nextExp) sp.set("experienceBand", nextExp);
        if (nextDoc) sp.set("docStatus", nextDoc);
        if (nextFrom) sp.set("dateFrom", nextFrom);
        if (nextTo) sp.set("dateTo", nextTo);

        const raw = await api<unknown>(`/api/admin/lawyers/queues?${sp.toString()}`);
        setData(assertLawyerQueuePayload(raw));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load advocate queue.");
      } finally {
        setLoading(false);
      }
    },
    [status, page, pageSize, sort, q, practiceArea, stateBarCouncil, city, court, experienceBand, docStatus, dateFrom, dateTo],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  function clearFilters() {
    setQ("");
    setPracticeArea("");
    setStateBarCouncil("");
    setCity("");
    setCourt("");
    setExperienceBand("");
    setDocStatus("");
    setDateFrom("");
    setDateTo("");
    setSort("submitted_desc");
    setPage(1);
    void fetchQueue({
      page: 1,
      q: "",
      practiceArea: "",
      stateBarCouncil: "",
      city: "",
      court: "",
      experienceBand: "",
      docStatus: "",
      dateFrom: "",
      dateTo: "",
      sort: "submitted_desc",
    });
  }

  async function sendReminder(row: LawyerQueueRow) {
    setRemindingId(row.userId);
    try {
      await api(`/api/admin/lawyers/applications/${row.userId}/remind`, { method: "POST" });
      push(`Reminder sent to ${row.name}.`, "ok");
    } catch (err) {
      push(err instanceof ApiClientError ? err.message : "Could not dispatch reminder.", "err");
    } finally {
      setRemindingId(null);
    }
  }

  const headerInfo = QUEUE_HEADERS[status] || QUEUE_HEADERS.PENDING_REVIEW;
  const hasFilters = Boolean(
    q || practiceArea || stateBarCouncil || city || court || experienceBand || docStatus || dateFrom || dateTo,
  );

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle={headerInfo.title}
        title={headerInfo.title}
        subtitle={headerInfo.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/lawyer-overview"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              Overview
            </Link>
            <RefreshActionButton
              loading={loading}
              onClick={() => void fetchQueue()}
            />
          </div>
        }
      />

      {/* Queue Navigation Summary Tabs */}
      <nav aria-label="Advocate Verification Queues" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {QUEUE_TABS.map((tab) => {
          const active = status === tab.key;
          const count = data.summary[tab.key] ?? 0;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              className={`rounded-2xl border px-4 py-3 text-xs transition-all flex items-center justify-between ${
                active
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--navy)] shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              <span className="font-bold">{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums ${
                  active ? "bg-[var(--primary-button)] text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  void fetchQueue({ page: 1, q });
                }
              }}
              placeholder="Search advocate name, email, Bar Council ID, city, or practice area..."
              aria-label="Search advocates"
              className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                void fetchQueue({ page: 1 });
              }}
              className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Apply Search
            </button>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FilterX className="h-3.5 w-3.5" /> Clear Filters
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 text-xs">
          <select
            aria-label="Filter by practice area"
            value={practiceArea}
            onChange={(e) => {
              const v = e.target.value;
              setPracticeArea(v);
              setPage(1);
              void fetchQueue({ page: 1, practiceArea: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">All Practice Areas</option>
            {data.filterOptions.practiceAreas.map((pa) => (
              <option key={pa} value={pa}>
                {pa}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by State Bar Council"
            value={stateBarCouncil}
            onChange={(e) => {
              const v = e.target.value;
              setStateBarCouncil(v);
              setPage(1);
              void fetchQueue({ page: 1, stateBarCouncil: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">All State Bar Councils</option>
            {data.filterOptions.stateBarCouncils.map((bc) => (
              <option key={bc} value={bc}>
                {bc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => {
              const v = e.target.value;
              setCity(v);
              setPage(1);
              void fetchQueue({ page: 1, city: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">All Cities</option>
            {data.filterOptions.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by experience band"
            value={experienceBand}
            onChange={(e) => {
              const v = e.target.value;
              setExperienceBand(v);
              setPage(1);
              void fetchQueue({ page: 1, experienceBand: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">All Experience Levels</option>
            <option value="0-3">0–3 Years</option>
            <option value="4-7">4–7 Years</option>
            <option value="8-15">8–15 Years</option>
            <option value="15+">15+ Years</option>
          </select>

          <select
            aria-label="Filter by credential readiness"
            value={docStatus}
            onChange={(e) => {
              const v = e.target.value;
              setDocStatus(v);
              setPage(1);
              void fetchQueue({ page: 1, docStatus: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">All Readiness States</option>
            <option value="COMPLETE_PROFILE">Complete Profile (Ready)</option>
            <option value="INCOMPLETE_PROFILE">Incomplete Declarations/Details</option>
            <option value="HAS_DOCS">With Uploaded Docs (&gt;0)</option>
            <option value="NO_DOCS">Zero Uploaded Docs</option>
          </select>

          <select
            aria-label="Sort advocates"
            value={sort}
            onChange={(e) => {
              const v = e.target.value;
              setSort(v);
              setPage(1);
              void fetchQueue({ page: 1, sort: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-[var(--navy)]"
          >
            <option value="submitted_desc">Newest Submitted</option>
            <option value="submitted_asc">Oldest Submitted</option>
            <option value="name_asc">Name A–Z</option>
            <option value="name_desc">Name Z–A</option>
            <option value="exp_desc">Most Experienced</option>
            <option value="fee_asc">Fee Low–High</option>
            <option value="fee_desc">Fee High–Low</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500">Submitted between:</span>
          <input
            type="date"
            aria-label="Submitted from date"
            value={dateFrom}
            onChange={(e) => {
              const v = e.target.value;
              setDateFrom(v);
              setPage(1);
              void fetchQueue({ page: 1, dateFrom: v });
            }}
            className="!w-40 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          />
          <span className="text-slate-400">and</span>
          <input
            type="date"
            aria-label="Submitted to date"
            value={dateTo}
            onChange={(e) => {
              const v = e.target.value;
              setDateTo(v);
              setPage(1);
              void fetchQueue({ page: 1, dateTo: v });
            }}
            className="!w-40 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          />
        </div>
      </section>

      <StaleDataAlert error={error ? { message: error } : null} onRetry={() => void fetchQueue()} onDismiss={() => setError(null)} />

      {/* Main Table / Empty State */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <LawyerEmptyState
              title={hasFilters ? "No Advocates Match Active Filters" : headerInfo.emptyTitle}
              description={
                hasFilters
                  ? "Adjust search terms, State Bar Council, or readiness filters to see matching advocates."
                  : headerInfo.emptyBody
              }
              icon={hasFilters ? "search" : "scale"}
              primaryAction={
                hasFilters
                  ? { label: "Reset Filters", onClick: clearFilters }
                  : { label: "Go to Lawyer Overview", href: "/admin/lawyer-overview" }
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Advocate &amp; Bar ID</th>
                    <th className="px-3 py-3">Practice &amp; Bar Council</th>
                    <th className="px-3 py-3">Exp &amp; Tariffs</th>
                    <th className="px-3 py-3">Readiness &amp; Docs</th>
                    {status === "APPROVED" ? (
                      <th className="px-3 py-3">Activity</th>
                    ) : (
                      <th className="px-3 py-3">Submitted / Note</th>
                    )}
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((row) => (
                    <tr key={row.requestId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-3 align-top max-w-[230px]">
                        <LawyerAvatarChip
                          name={row.name}
                          isDemo={row.isDemo}
                          subtitle={`${row.email} · ${row.city}`}
                        />
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {row.barCouncilId}
                          </span>
                          <LawyerVerificationBadge status={row.verificationStatus} />
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top max-w-[175px]">
                        <p className="font-bold text-[var(--navy)] truncate" title={row.primaryPracticeArea}>{row.primaryPracticeArea}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{row.stateBarCouncil}</p>
                        {row.primaryCourts.length > 0 ? (
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {row.primaryCourts.slice(0, 2).join(", ")}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <p className="font-bold text-[var(--navy)]">{row.experienceYears} yrs</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{describeLawyerMode(row.modes)}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                          {formatPaise(row.feeOnlineMinor)} / {formatPaise(row.feeInPersonMinor)}
                        </p>
                      </td>

                      <td className="px-3 py-3 align-top">
                        <LawyerReadinessMeter readiness={row.readiness} />
                      </td>

                      <td className="px-3 py-3 align-top max-w-[140px]">
                        {status === "APPROVED" ? (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="font-semibold text-[var(--navy)]">
                              {row.consultationCount} Consults · {row.matterCount} Matters
                            </p>
                            <p className="text-slate-500">
                              {row.reviewCount > 0 ? `${row.averageRating.toFixed(1)}★ (${row.reviewCount})` : "No reviews yet"}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-1 text-[11px]">
                            <p className="text-slate-600 font-medium tabular-nums">
                              {row.submittedAt
                                ? new Date(row.submittedAt).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "Draft / Unsubmitted"}
                            </p>
                            {row.reviewNote ? (
                              <p className="text-[10px] text-slate-500 line-clamp-2" title={row.reviewNote}>
                                {row.reviewNote}
                              </p>
                            ) : null}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 align-top text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Link
                            href={`/admin/lawyer-application/${row.userId}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--primary-button)] hover:bg-rose-100"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Review
                          </Link>
                          <button
                            type="button"
                            onClick={() => setInspectRow(row)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </button>

                          {status === "PENDING_REVIEW" ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setDecisionTarget({
                                    kind: "APPROVE",
                                    requestId: row.requestId,
                                    userId: row.userId,
                                    name: row.name,
                                    barCouncilId: row.barCouncilId,
                                    readiness: row.readiness,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDecisionTarget({
                                    kind: "CHANGES",
                                    requestId: row.requestId,
                                    userId: row.userId,
                                    name: row.name,
                                    barCouncilId: row.barCouncilId,
                                    readiness: row.readiness,
                                  })
                                }
                                className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                              >
                                Request Changes
                              </button>
                            </>
                          ) : null}

                          {status === "APPROVED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionTarget({
                                  kind: "SUSPEND",
                                  requestId: row.requestId,
                                  userId: row.userId,
                                  name: row.name,
                                  barCouncilId: row.barCouncilId,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Suspend
                            </button>
                          ) : null}

                          {status === "CHANGES_REQUESTED" ? (
                            <>
                              <button
                                type="button"
                                disabled={remindingId === row.userId}
                                onClick={() => void sendReminder(row)}
                                className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                              >
                                <BellRing className="h-3.5 w-3.5" />
                                {remindingId === row.userId ? "Sending..." : "Remind"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDecisionTarget({
                                    kind: "REJECT",
                                    requestId: row.requestId,
                                    userId: row.userId,
                                    name: row.name,
                                    barCouncilId: row.barCouncilId,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
                          ) : null}

                          {status === "REJECTED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionTarget({
                                  kind: "REOPEN_REVIEW",
                                  requestId: row.requestId,
                                  userId: row.userId,
                                  name: row.name,
                                  barCouncilId: row.barCouncilId,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reopen
                            </button>
                          ) : null}

                          {status === "SUSPENDED" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionTarget({
                                  kind: "REACTIVATE",
                                  requestId: row.requestId,
                                  userId: row.userId,
                                  name: row.name,
                                  barCouncilId: row.barCouncilId,
                                  readiness: row.readiness,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Reactivate
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
              <AdminPaginationBar
                page={data.meta.page}
                pageSize={data.meta.pageSize}
                total={data.meta.total}
                pageCount={data.meta.pageCount}
                loading={loading}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  void fetchQueue({ page: nextPage });
                }}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                  void fetchQueue({ page: 1, pageSize: nextSize });
                }}
              />
            </div>
          </>
        )}
      </section>

      {/* Quick Inspect Side Drawer */}
      <AdminDetailDrawer
        open={Boolean(inspectRow)}
        onClose={() => setInspectRow(null)}
        title={inspectRow ? inspectRow.name : "Advocate Summary"}
        subtitle={inspectRow ? `${inspectRow.barCouncilId} · ${inspectRow.stateBarCouncil}` : undefined}
      >
        {inspectRow ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <LawyerVerificationBadge status={inspectRow.verificationStatus} />
              <span className="font-mono text-[11px] font-bold text-slate-600">{inspectRow.barCouncilId}</span>
            </div>

            <dl className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Email</dt>
                <dd className="font-semibold text-[var(--navy)]">{inspectRow.email}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Phone</dt>
                <dd className="font-semibold text-[var(--navy)]">{inspectRow.phone || "Not provided"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Primary Practice</dt>
                <dd className="font-semibold text-[var(--navy)] text-right">{inspectRow.primaryPracticeArea}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Experience</dt>
                <dd className="font-semibold text-[var(--navy)]">{inspectRow.experienceYears} years</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Chamber City</dt>
                <dd className="font-semibold text-[var(--navy)]">{inspectRow.city}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Consultations / Matters</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {inspectRow.consultationCount} / {inspectRow.matterCount}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="font-bold text-[var(--navy)]">Credential &amp; Statutory Checklist</h3>
              {inspectRow.readiness.checklist.map((item) => (
                <div key={item.key} className="flex items-start justify-between gap-2 text-[11px]">
                  <span className="text-slate-700 font-medium">{item.label}</span>
                  <span className={item.passed ? "font-bold text-emerald-700" : item.advisoryOnly ? "font-bold text-amber-700" : "font-bold text-rose-700"}>
                    {item.passed ? "Verified" : item.advisoryOnly ? "Pending" : "Missing"}
                  </span>
                </div>
              ))}
            </div>

            {inspectRow.reviewNote ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                <p className="font-bold text-[11px] uppercase tracking-wider">Latest Review Note</p>
                <p className="mt-1">{inspectRow.reviewNote}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <Link
                href={`/admin/lawyer-application/${inspectRow.userId}`}
                className="flex-1 text-center rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                Open Full Dossier Review →
              </Link>
              <Link
                href={`/admin/lawyer-consultations?q=${encodeURIComponent(inspectRow.name)}`}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Consultations
              </Link>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>

      <LawyerDecisionModal
        target={decisionTarget}
        onClose={() => setDecisionTarget(null)}
        onSuccess={() => void fetchQueue()}
      />
    </div>
  );
}
