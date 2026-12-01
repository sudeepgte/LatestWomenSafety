"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Eye,
  FilterX,
  FolderLock,
  Lock,
  Search,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  assertLawyerMattersPayload,
  describeLawyerMode,
  type LawyerMatterRow,
  type LawyerMattersPayload,
} from "@/lib/lawyer-admin";
import {
  AdminDetailDrawer,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
} from "@/components/admin/admin-ops-shared";
import {
  ConflictStatusBadge,
  LawyerEmptyState,
  LegalMatterStatusBadge,
} from "@/components/admin/lawyers/lawyer-shared-ui";

export function LawyerMattersClient({ initialData }: { initialData: LawyerMattersPayload }) {
  const [data, setData] = useState<LawyerMattersPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [conflictStatus, setConflictStatus] = useState("");
  const [category, setCategory] = useState("");
  const [urgency, setUrgency] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [sort, setSort] = useState("updated_desc");
  const [page, setPage] = useState(initialData.meta.page || 1);
  const [pageSize, setPageSize] = useState(initialData.meta.pageSize || 10);

  const [selected, setSelected] = useState<LawyerMatterRow | null>(null);

  const load = useCallback(
    async (overrides?: {
      page?: number;
      pageSize?: number;
      q?: string;
      status?: string;
      conflictStatus?: string;
      category?: string;
      urgency?: string;
      jurisdiction?: string;
      sort?: string;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const sp = new URLSearchParams({
          page: String(overrides?.page ?? page),
          pageSize: String(overrides?.pageSize ?? pageSize),
          sort: overrides?.sort ?? sort,
        });
        const nextQ = overrides?.q ?? q;
        const nextStatus = overrides?.status ?? status;
        const nextConflict = overrides?.conflictStatus ?? conflictStatus;
        const nextCategory = overrides?.category ?? category;
        const nextUrgency = overrides?.urgency ?? urgency;
        const nextJurisdiction = overrides?.jurisdiction ?? jurisdiction;

        if (nextQ.trim()) sp.set("q", nextQ.trim());
        if (nextStatus) sp.set("status", nextStatus);
        if (nextConflict) sp.set("conflictStatus", nextConflict);
        if (nextCategory) sp.set("category", nextCategory);
        if (nextUrgency) sp.set("urgency", nextUrgency);
        if (nextJurisdiction) sp.set("jurisdiction", nextJurisdiction);

        const raw = await api<unknown>(`/api/admin/lawyers/matters?${sp.toString()}`);
        setData(assertLawyerMattersPayload(raw));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load legal matter metadata.");
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, sort, q, status, conflictStatus, category, urgency, jurisdiction],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  function clearFilters() {
    setQ("");
    setStatus("");
    setConflictStatus("");
    setCategory("");
    setUrgency("");
    setJurisdiction("");
    setSort("updated_desc");
    setPage(1);
    void load({
      page: 1,
      q: "",
      status: "",
      conflictStatus: "",
      category: "",
      urgency: "",
      jurisdiction: "",
      sort: "updated_desc",
    });
  }

  const hasFilters = Boolean(q || status || conflictStatus || category || urgency || jurisdiction);

  return (
    <div className="space-y-5">
      <AdminOpsHeader
        section="Women Lawyers"
        pageTitle="Legal Matters"
        title="Legal Matters & Conflict Oversight"
        subtitle="Administrative oversight of legal matter workflow statuses and Bar Council conflict-screening indicators without accessing confidential case material."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/lawyer-overview"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              Overview
            </Link>
            <RefreshActionButton loading={loading} onClick={() => void load()} />
          </div>
        }
      />

      {/* Attorney-Client Confidentiality Safeguard Banner */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950 flex items-start gap-3">
        <Lock className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Zero-Access Advocate-Client Confidentiality Isolation</p>
          <p className="leading-relaxed text-blue-900">
            This workspace exposes operational workflow metadata only (Matter ID, category, workflow state, conflict indicator, and sealed attachment counts). Opposing party names, private case descriptions, legal advice, client allegations, and evidentiary files are never returned to admin consoles.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">Total Matters</span>
          <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">{data.summary.total}</p>
          <span className="text-[11px] text-slate-500">All recorded dossiers</span>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-blue-700 text-[10px] flex items-center gap-1">
            <Briefcase className="h-3.5 w-3.5" /> Active Dossiers
          </span>
          <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">{data.summary.active}</p>
          <span className="text-[11px] text-slate-600">Intake &amp; active</span>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-rose-700 text-[10px] flex items-center gap-1">
            <ShieldAlert className="h-3.5 w-3.5" /> Flagged Conflicts
          </span>
          <p className="mt-1.5 text-2xl font-black text-rose-700 tabular-nums">{data.summary.conflictFlagged}</p>
          <span className="text-[11px] text-slate-600">Awaiting advocate resolution</span>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-amber-800 text-[10px] flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> Potential Conflict
          </span>
          <p className="mt-1.5 text-2xl font-black text-amber-800 tabular-nums">{data.summary.potentialConflict}</p>
          <span className="text-[11px] text-slate-600">Intake pre-screening</span>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <span className="font-bold uppercase tracking-wider text-emerald-700 text-[10px] flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Cleared / Concluded
          </span>
          <p className="mt-1.5 text-2xl font-black text-emerald-700 tabular-nums">{data.summary.cleared}</p>
          <span className="text-[11px] text-slate-600">{data.summary.concluded} concluded</span>
        </div>
      </section>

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
                  void load({ page: 1, q });
                }
              }}
              placeholder="Search matter number, matter title, advocate, client, or jurisdiction..."
              aria-label="Search legal matters"
              className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                void load({ page: 1 });
              }}
              className="rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Apply Filter
            </button>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FilterX className="h-3.5 w-3.5" /> Clear
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 text-xs">
          <select
            aria-label="Filter by matter workflow status"
            value={status}
            onChange={(e) => {
              const v = e.target.value;
              setStatus(v);
              setPage(1);
              void load({ page: 1, status: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Workflow States</option>
            <option value="INTAKE">Intake Screening</option>
            <option value="CONFLICT_REVIEW">Conflict Review</option>
            <option value="ACTIVE">Active Representation</option>
            <option value="AWAITING_CLIENT">Awaiting Client</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            aria-label="Filter by conflict status"
            value={conflictStatus}
            onChange={(e) => {
              const v = e.target.value;
              setConflictStatus(v);
              setPage(1);
              void load({ page: 1, conflictStatus: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Conflict States</option>
            <option value="CLEARED">Conflict Cleared</option>
            <option value="POTENTIAL_CONFLICT">Potential Conflict</option>
            <option value="FLAGGED">Conflict Flagged</option>
          </select>

          <select
            aria-label="Filter by matter category"
            value={category}
            onChange={(e) => {
              const v = e.target.value;
              setCategory(v);
              setPage(1);
              void load({ page: 1, category: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Legal Categories</option>
            {data.filterOptions.categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by urgency"
            value={urgency}
            onChange={(e) => {
              const v = e.target.value;
              setUrgency(v);
              setPage(1);
              void load({ page: 1, urgency: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
          >
            <option value="">All Urgency Levels</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <select
            aria-label="Sort legal matters"
            value={sort}
            onChange={(e) => {
              const v = e.target.value;
              setSort(v);
              setPage(1);
              void load({ page: 1, sort: v });
            }}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold text-[var(--navy)]"
          >
            <option value="updated_desc">Recently Updated</option>
            <option value="updated_asc">Oldest Updated</option>
            <option value="created_desc">Newest Intake</option>
            <option value="conflict_first">Conflict Alerts First</option>
          </select>
        </div>
      </section>

      <StaleDataAlert error={error ? { message: error } : null} onRetry={() => void load()} onDismiss={() => setError(null)} />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <LawyerEmptyState
              title={hasFilters ? "No Legal Matters Match Filters" : "No legal matters recorded"}
              description={
                hasFilters
                  ? "Adjust status, conflict indicator, or search filters to locate specific operational matter records."
                  : "Confidential client legal matters created through consultation intake will show administrative workflow status and conflict screening badges here."
              }
              icon={hasFilters ? "search" : "briefcase"}
              primaryAction={
                hasFilters
                  ? { label: "Reset Filters", onClick: clearFilters }
                  : { label: "View Consultations", href: "/admin/lawyer-consultations" }
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Matter &amp; Title</th>
                    <th className="px-4 py-3">Advocate &amp; Client</th>
                    <th className="px-4 py-3">Category &amp; Jurisdiction</th>
                    <th className="px-4 py-3">Workflow &amp; Conflict</th>
                    <th className="px-4 py-3">Confidential Vault</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 align-top max-w-[260px]">
                        <span className="font-mono font-bold text-[11px] text-[var(--primary-button)]">
                          {row.matterNumber}
                        </span>
                        <p className="font-bold text-[var(--navy)] mt-0.5 truncate">{row.title}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                          Updated {new Date(row.updatedAt).toLocaleDateString("en-IN")}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-bold text-[var(--navy)]">{row.lawyerName}</p>
                        <p className="text-[11px] text-slate-500">Client: {row.clientName}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[var(--navy)]">{row.category}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.jurisdiction || "Standard Jurisdiction"} · Urgency: {row.urgency}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                          <LegalMatterStatusBadge status={row.status} />
                          <ConflictStatusBadge status={row.conflictStatus} />
                        </div>
                        {row.bookingMode ? (
                          <p className="text-[10px] text-slate-500">
                            Intake Mode: {describeLawyerMode(row.bookingMode)}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          <FolderLock className="h-3.5 w-3.5 text-slate-500" />
                          {row.documentCount} sealed file{row.documentCount === 1 ? "" : "s"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(row)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[var(--navy)] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Metadata
                        </button>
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
                  void load({ page: nextPage });
                }}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                  void load({ page: 1, pageSize: nextSize });
                }}
              />
            </div>
          </>
        )}
      </section>

      {/* Metadata-Only Privacy-Isolated Side Drawer */}
      <AdminDetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.matterNumber : "Legal Matter Metadata"}
        subtitle={selected ? selected.title : undefined}
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-blue-950 flex items-start gap-2">
              <Shield className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{selected.privacyNotice}</p>
            </div>

            <dl className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Workflow Status</dt>
                <dd><LegalMatterStatusBadge status={selected.status} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Conflict Screening</dt>
                <dd><ConflictStatusBadge status={selected.conflictStatus} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Advocate</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {selected.lawyerName} ({selected.barCouncilId})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Client</dt>
                <dd className="font-semibold text-[var(--navy)]">{selected.clientName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Category &amp; Jurisdiction</dt>
                <dd className="font-semibold text-[var(--navy)]">
                  {selected.category} · {selected.jurisdiction || "Standard"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Urgency</dt>
                <dd className="font-bold text-[var(--navy)]">{selected.urgency}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 font-semibold">Confidential Files</dt>
                <dd className="font-bold text-slate-700">{selected.documentCount} encrypted file(s) sealed</dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              Conflict resolution decisions remain solely under the assigned Advocate&apos;s Bar Council ethical review. Platform admins cannot override conflict checks.
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <Link
                href={`/admin/lawyer-application/${selected.lawyerUserId}`}
                className="flex-1 text-center rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Inspect Advocate Profile →
              </Link>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
