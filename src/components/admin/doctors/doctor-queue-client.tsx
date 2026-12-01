"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  Star,
  UserCheck,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import {
  assertDoctorQueuePayload,
  type DoctorQueuePayload,
  type DoctorQueueRow,
} from "@/lib/doctor-admin";
import { formatWhen } from "@/lib/time";
import {
  AdminDetailDrawer,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import {
  DoctorAvatarChip,
  DoctorDecisionModal,
  DoctorEmptyState,
  DoctorReadinessBadge,
  DoctorVerificationBadge,
  type DoctorDecisionTarget,
} from "@/components/admin/doctors/doctor-shared-ui";
import { useToasts } from "@/components/ui/toast";

const QUEUE_META: Record<
  string,
  {
    pageTitle: string;
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyDescription: string;
  }
> = {
  PENDING_REVIEW: {
    pageTitle: "Pending Applications",
    title: "Pending Doctor Verification Queue",
    subtitle: "Inspect medical council registrations, uploaded verification documents, and clinical credentials before approval.",
    emptyTitle: "No pending applications",
    emptyDescription: "All submitted Doctor applications have been reviewed.",
  },
  APPROVED: {
    pageTitle: "Verified Doctors",
    title: "Verified Women Doctors Directory",
    subtitle: "Active credentialed doctors published in the patient marketplace with verified consultations and rating metrics.",
    emptyTitle: "No verified doctors",
    emptyDescription: "Approved doctors will appear here once credential verification is completed.",
  },
  CHANGES_REQUESTED: {
    pageTitle: "Changes Requested",
    title: "Doctor Applications Awaiting Corrections",
    subtitle: "Monitor requested profile updates, reviewing administrators, and practitioner resubmission status.",
    emptyTitle: "No applications awaiting changes",
    emptyDescription: "There are currently no doctor profiles blocked for requested corrections.",
  },
  REJECTED: {
    pageTitle: "Rejected Applications",
    title: "Rejected Doctor Applications Archive",
    subtitle: "Audit trail of declined onboarding submissions, rejection rationales, and controlled reopening options.",
    emptyTitle: "No rejected applications",
    emptyDescription: "There are currently no Doctors in the rejected applications queue.",
  },
  SUSPENDED: {
    pageTitle: "Suspended Doctors",
    title: "Suspended Doctor Accounts",
    subtitle: "Accounts temporarily removed from marketplace scheduling while preserving historical appointments and earnings.",
    emptyTitle: "No suspended Doctors",
    emptyDescription: "There are currently no Doctors suspended on the platform.",
  },
};

export function DoctorQueueClient({
  initialData,
  fixedStatus,
}: {
  initialData: DoctorQueuePayload;
  fixedStatus: "PENDING_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | "SUSPENDED";
}) {
  const router = useRouter();
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DoctorQueuePayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  // Filters
  const [q, setQ] = useState("");
  const [specialization, setSpecialization] = useState("ALL");
  const [city, setCity] = useState("ALL");
  const [documentStatus, setDocumentStatus] = useState("ALL");
  const [practitionerType, setPractitionerType] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("updated_desc");
  const [page, setPage] = useState(initialData.pagination.page);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  // Quick drawer + Decision Modal + Reminder lock
  const [inspectRow, setInspectRow] = useState<DoctorQueueRow | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<DoctorDecisionTarget | null>(null);
  const [remindingUserId, setRemindingUserId] = useState<string | null>(null);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadQueue(overrides?: Partial<{
    page: number;
    pageSize: number;
    q: string;
    specialization: string;
    city: string;
    documentStatus: string;
    practitionerType: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
  }>) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    const nextPage = overrides?.page ?? page;
    const nextPageSize = overrides?.pageSize ?? pageSize;
    const nextQ = overrides?.q ?? q;
    const nextSpec = overrides?.specialization ?? specialization;
    const nextCity = overrides?.city ?? city;
    const nextDoc = overrides?.documentStatus ?? documentStatus;
    const nextType = overrides?.practitionerType ?? practitionerType;
    const nextFrom = overrides?.dateFrom ?? dateFrom;
    const nextTo = overrides?.dateTo ?? dateTo;
    const nextSort = overrides?.sort ?? sort;

    const sp = new URLSearchParams({
      status: fixedStatus,
      page: String(nextPage),
      pageSize: String(nextPageSize),
      sort: nextSort,
    });
    if (nextQ.trim()) sp.set("q", nextQ.trim());
    if (nextSpec !== "ALL") sp.set("specialization", nextSpec);
    if (nextCity !== "ALL") sp.set("city", nextCity);
    if (nextDoc !== "ALL") sp.set("documentStatus", nextDoc);
    if (nextType !== "ALL") sp.set("practitionerType", nextType);
    if (nextFrom) sp.set("dateFrom", nextFrom);
    if (nextTo) sp.set("dateTo", nextTo);

    setLoading(true);
    setSyncError(null);
    try {
      const raw = await api<DoctorQueuePayload>(`/api/admin/doctors/queues?${sp.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== seqRef.current) return;
      const validated = assertDoctorQueuePayload(raw);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load doctor verification queue.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  function handleReset() {
    setQ("");
    setSpecialization("ALL");
    setCity("ALL");
    setDocumentStatus("ALL");
    setPractitionerType("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("updated_desc");
    void loadQueue({
      page: 1,
      q: "",
      specialization: "ALL",
      city: "ALL",
      documentStatus: "ALL",
      practitionerType: "ALL",
      dateFrom: "",
      dateTo: "",
      sort: "updated_desc",
    });
  }

  async function handleRemind(userId: string) {
    if (remindingUserId) return;
    setRemindingUserId(userId);
    try {
      await api(`/api/admin/doctors/applications/${userId}/remind`, { method: "POST" });
      pushToast("Resubmission reminder email sent cleanly.", "ok");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not send reminder.", "err");
    } finally {
      setRemindingUserId(null);
    }
  }

  const meta = QUEUE_META[fixedStatus] ?? QUEUE_META.PENDING_REVIEW;
  const hasFilters = Boolean(
    q.trim() ||
      specialization !== "ALL" ||
      city !== "ALL" ||
      documentStatus !== "ALL" ||
      practitionerType !== "ALL" ||
      dateFrom ||
      dateTo,
  );

  const navQueues = [
    { key: "PENDING_REVIEW", label: "Pending Review", count: data.summaryCounts.pending, href: "/admin/pending-doctors", icon: Clock, tone: "text-amber-700 bg-amber-100" },
    { key: "APPROVED", label: "Verified", count: data.summaryCounts.approved, href: "/admin/verified-doctors", icon: UserCheck, tone: "text-emerald-700 bg-emerald-100" },
    { key: "CHANGES_REQUESTED", label: "Changes Requested", count: data.summaryCounts.changesRequested, href: "/admin/changes-requested-doctors", icon: AlertCircle, tone: "text-blue-700 bg-blue-100" },
    { key: "REJECTED", label: "Rejected", count: data.summaryCounts.rejected, href: "/admin/rejected-doctors", icon: XCircle, tone: "text-rose-700 bg-rose-100" },
    { key: "SUSPENDED", label: "Suspended", count: data.summaryCounts.suspended, href: "/admin/suspended-doctors", icon: ShieldAlert, tone: "text-slate-700 bg-slate-200" },
  ];

  return (
    <div className="space-y-5 pb-12">
      <AdminOpsHeader
        section="Women Doctors"
        pageTitle={meta.pageTitle}
        title={meta.title}
        subtitle={meta.subtitle}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/doctor-overview"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
            >
              Overview
            </Link>
            <RefreshActionButton loading={loading} onClick={() => void loadQueue()} />
          </div>
        }
      />

      {/* Queue Switcher Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {navQueues.map((nq) => {
          const Icon = nq.icon;
          const active = fixedStatus === nq.key;
          return (
            <Link
              key={nq.key}
              href={nq.href}
              className={`flex items-center justify-between rounded-2xl border p-4 transition-all ${
                active
                  ? "border-[var(--primary-button)] bg-[var(--rose-soft)]/50 ring-1 ring-[var(--rose-border)]"
                  : "border-slate-200/80 bg-white hover:border-slate-300"
              }`}
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{nq.label}</p>
                <p className="mt-1 text-2xl font-black text-[var(--navy)] tabular-nums">{nq.count}</p>
              </div>
              <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${nq.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
            </Link>
          );
        })}
      </div>

      <StaleDataAlert error={syncError} onRetry={() => void loadQueue()} onDismiss={() => setSyncError(null)} />

      {/* Search & Filters Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadQueue({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Search Name, Email or Reg #
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Doctor name, email, NMC reg no., clinic..."
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Specialization</label>
            <select
              aria-label="Specialization Filter"
              value={specialization}
              onChange={(e) => {
                const next = e.target.value;
                setSpecialization(next);
                void loadQueue({ page: 1, specialization: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Specializations</option>
              {data.facets.specializations.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">City</label>
            <select
              aria-label="City Filter"
              value={city}
              onChange={(e) => {
                const next = e.target.value;
                setCity(next);
                void loadQueue({ page: 1, city: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Cities</option>
              {data.facets.cities.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Document Status</label>
            <select
              aria-label="Document Status Filter"
              value={documentStatus}
              onChange={(e) => {
                const next = e.target.value;
                setDocumentStatus(next);
                void loadQueue({ page: 1, documentStatus: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Documents</option>
              <option value="COMPLETE">All Mandatory Uploaded (3/3)</option>
              <option value="PARTIAL">Partially Uploaded</option>
              <option value="MISSING">No Documents (0)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Account Type</label>
            <select
              aria-label="Practitioner Type"
              value={practitionerType}
              onChange={(e) => {
                const next = e.target.value;
                setPractitionerType(next);
                void loadQueue({ page: 1, practitionerType: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Practitioners</option>
              <option value="REAL">Genuine Only</option>
              <option value="DEMO">Demo Only</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">From Date</label>
              <input
                type="date"
                aria-label="Queue From Date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">To Date</label>
              <input
                type="date"
                aria-label="Queue To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">Sort Order</label>
              <select
                aria-label="Queue Sort Order"
                value={sort}
                onChange={(e) => {
                  const next = e.target.value;
                  setSort(next);
                  void loadQueue({ page: 1, sort: next });
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="updated_desc">Recently Updated</option>
                <option value="submitted_desc">Latest Submitted</option>
                <option value="oldest">Oldest First</option>
                <option value="name_asc">Name (A → Z)</option>
                <option value="name_desc">Name (Z → A)</option>
                <option value="experience_desc">Highest Experience</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)]"
            >
              <Filter className="h-3.5 w-3.5" /> Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Enterprise Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <DoctorEmptyState
              title={hasFilters ? "No matching doctors found" : meta.emptyTitle}
              description={
                hasFilters
                  ? "No practitioner records matched the active search or filter criteria. Clear filters to inspect all entries."
                  : meta.emptyDescription
              }
              icon={hasFilters ? "search" : "stethoscope"}
              primaryAction={
                hasFilters
                  ? { label: "Reset All Filters", onClick: handleReset }
                  : { label: "Back to Doctor Overview", href: "/admin/doctor-overview" }
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full min-w-[820px] xl:min-w-0 [&_th]:!px-3 [&_td]:!px-3">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialization & Reg #</th>
                  <th>Practice Location</th>
                  {fixedStatus === "APPROVED" ? (
                    <>
                      <th>Consultations & Rating</th>
                      <th>Verified Date</th>
                    </>
                  ) : fixedStatus === "PENDING_REVIEW" ? (
                    <>
                      <th>Document Readiness</th>
                      <th>Submitted</th>
                    </>
                  ) : (
                    <>
                      <th>Administrative Feedback & Reviewer</th>
                      <th>Updated / Submitted</th>
                    </>
                  )}
                  <th>Status</th>
                  <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.requestId}>
                    <td>
                      <DoctorAvatarChip
                        name={row.user.name}
                        avatarFileId={row.profile?.avatarFileId}
                        isDemo={row.user.isDemo}
                        subtitle={row.user.email}
                      />
                    </td>
                    <td className="text-xs">
                      <p className="font-bold text-[var(--navy)]">
                        {row.profile?.specialization || "Not provided"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.profile?.qualifications || "Qualifications unavailable"}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                        {row.profile?.registrationNumber || "No Reg #"}
                      </p>
                    </td>
                    <td className="text-xs">
                      <p className="font-semibold text-[var(--navy)]">{row.profile?.city || "Not provided"}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[170px]">
                        {row.profile?.clinicName || "Clinic not entered"}
                      </p>
                      {row.profile ? (
                        <p className="text-[10px] text-slate-400">{row.profile.experienceYears} yrs exp · {row.profile.modes}</p>
                      ) : null}
                    </td>

                    {fixedStatus === "APPROVED" ? (
                      <>
                        <td className="text-xs tabular-nums">
                          <p className="font-bold text-[var(--navy)]">
                            {row.metrics.consultationCount} consultation(s)
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            {row.metrics.averageRating !== null ? (
                              <>
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                <span>{row.metrics.averageRating} ({row.metrics.reviewCount})</span>
                              </>
                            ) : (
                              "No reviews yet"
                            )}
                          </p>
                        </td>
                        <td className="text-xs text-slate-600">
                          {row.reviewedAt ? formatWhen(row.reviewedAt) : formatWhen(row.updatedAt)}
                        </td>
                      </>
                    ) : fixedStatus === "PENDING_REVIEW" ? (
                      <>
                        <td>
                          <DoctorReadinessBadge readiness={row.readiness} />
                        </td>
                        <td className="text-xs text-slate-600">
                          {formatWhen(row.submittedAt || row.updatedAt)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="text-xs max-w-[230px]">
                          <p className="text-slate-700 font-medium line-clamp-2" title={row.reviewNote || ""}>
                            {row.reviewNote || row.lastTransition?.note || "No note recorded"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Reviewer: {row.reviewer?.name || row.lastTransition?.actorName || "Administrator"}
                          </p>
                        </td>
                        <td className="text-xs text-slate-600">
                          <p>{formatWhen(row.reviewedAt || row.updatedAt)}</p>
                          {fixedStatus === "CHANGES_REQUESTED" ? (
                            <span className="text-[10px] font-semibold text-blue-700">Awaiting doctor update</span>
                          ) : fixedStatus === "REJECTED" ? (
                            <span className="text-[10px] font-semibold text-slate-500">Eligible for reopen</span>
                          ) : null}
                        </td>
                      </>
                    )}

                    <td>
                      <DoctorVerificationBadge status={row.status} />
                    </td>

                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/doctor-application/${row.userId}`}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--navy)] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                        >
                          {fixedStatus === "PENDING_REVIEW" ? "Review Application" : "View Profile"}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setInspectRow(row)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </button>

                        {fixedStatus === "APPROVED" ? (
                          <>
                            <Link
                              href={`/admin/doctor-appointments?q=${encodeURIComponent(row.user.name)}`}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              <CalendarDays className="h-3.5 w-3.5" /> Appts
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                setDecisionTarget({
                                  requestId: row.requestId,
                                  doctorName: row.user.name,
                                  specialization: row.profile?.specialization,
                                  readiness: row.readiness,
                                  kind: "SUSPEND",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                            >
                              Suspend
                            </button>
                          </>
                        ) : null}

                        {fixedStatus === "CHANGES_REQUESTED" ? (
                          <button
                            type="button"
                            disabled={remindingUserId === row.userId}
                            onClick={() => void handleRemind(row.userId)}
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            {remindingUserId === row.userId ? "Sending..." : "Send Reminder"}
                          </button>
                        ) : null}

                        {fixedStatus === "REJECTED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDecisionTarget({
                                requestId: row.requestId,
                                doctorName: row.user.name,
                                specialization: row.profile?.specialization,
                                readiness: row.readiness,
                                kind: "REOPEN",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                          >
                            <RotateCw className="h-3.5 w-3.5" /> Reopen
                          </button>
                        ) : null}

                        {fixedStatus === "SUSPENDED" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDecisionTarget({
                                requestId: row.requestId,
                                doctorName: row.user.name,
                                specialization: row.profile?.specialization,
                                readiness: row.readiness,
                                kind: "REACTIVATE",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Reactivate
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPaginationBar
          page={data.pagination.page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.total}
          pageCount={data.pagination.pageCount}
          loading={loading}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            void loadQueue({ page: nextPage });
          }}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
            void loadQueue({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Inspect Quick Summary Drawer */}
      <AdminDetailDrawer
        open={Boolean(inspectRow)}
        onClose={() => setInspectRow(null)}
        title={inspectRow ? inspectRow.user.name : "Doctor Inspection"}
        subtitle={inspectRow ? `${inspectRow.user.email} · Application ${inspectRow.requestId.slice(-8)}` : undefined}
      >
        {inspectRow ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Current Verification Status</p>
                <div className="mt-1 flex items-center gap-2">
                  <DoctorVerificationBadge status={inspectRow.status} />
                  {inspectRow.user.isDemo ? <TonePill label="Demo Account" tone="neutral" /> : null}
                </div>
              </div>
              <Link
                href={`/admin/doctor-application/${inspectRow.userId}`}
                className="rounded-xl bg-[var(--primary-button)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
              >
                Open Full Review Workspace →
              </Link>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="font-bold text-[var(--navy)]">Submitted Credentials Summary</p>
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div><strong>Specialization:</strong> {inspectRow.profile?.specialization || "—"}</div>
                <div><strong>Reg Number:</strong> <span className="font-mono">{inspectRow.profile?.registrationNumber || "—"}</span></div>
                <div><strong>Qualifications:</strong> {inspectRow.profile?.qualifications || "—"}</div>
                <div><strong>Experience:</strong> {inspectRow.profile ? `${inspectRow.profile.experienceYears} years` : "—"}</div>
                <div><strong>Clinic:</strong> {inspectRow.profile?.clinicName || "—"}</div>
                <div><strong>City:</strong> {inspectRow.profile?.city || "—"}</div>
                <div><strong>Uploaded Docs:</strong> {inspectRow.docCount} / {inspectRow.readiness.requiredDocCount}</div>
                <div><strong>Consultations:</strong> {inspectRow.metrics.consultationCount}</div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <p className="font-bold text-[var(--navy)]">Readiness Assessment ({inspectRow.readiness.percent}%)</p>
              <DoctorReadinessBadge readiness={inspectRow.readiness} />
              {inspectRow.readiness.approvalBlockedReason ? (
                <p className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
                  {inspectRow.readiness.approvalBlockedReason}
                </p>
              ) : null}
            </div>

            {inspectRow.reviewNote || inspectRow.lastTransition ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
                <p className="font-bold text-[var(--navy)]">Latest Administrative Note</p>
                <p className="text-slate-700">&ldquo;{inspectRow.reviewNote || inspectRow.lastTransition?.note || "No note"}&rdquo;</p>
                <p className="text-[11px] text-slate-500">
                  {inspectRow.reviewer?.name || inspectRow.lastTransition?.actorName || "Administrator"} ·{" "}
                  {formatWhen(inspectRow.reviewedAt || inspectRow.updatedAt)}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminDetailDrawer>

      {/* Verification Decision Modal */}
      <DoctorDecisionModal
        target={decisionTarget}
        onClose={() => setDecisionTarget(null)}
        onSuccess={() => {
          void loadQueue();
          router.refresh();
        }}
      />
    </div>
  );
}
