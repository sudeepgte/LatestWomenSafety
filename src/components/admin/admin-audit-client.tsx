"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Clock,
  Download,
  Eye,
  Percent,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { ApiClientError, api } from "@/lib/api-client";
import { assertAuditPayload } from "@/lib/admin-ops";
import { COMMISSION_MODULE_CATALOG } from "@/lib/commission";
import { useToasts } from "@/components/ui/toast";
import { formatWhen } from "@/lib/time";
import type { queryAdminAuditLogs } from "@/server/services/admin-ops-service";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";

type AuditPayload = Awaited<ReturnType<typeof queryAdminAuditLogs>>;
type AuditRow = AuditPayload["items"][number];

const CATEGORY_OPTIONS = [
  { value: "ALL", label: "All Categories" },
  { value: "COMMISSIONS", label: "Commissions & Pricing" },
  { value: "PAYMENTS", label: "Payments & Refunds" },
  { value: "USERS", label: "User & Account Moderation" },
  { value: "VERIFICATION", label: "Partner Verification" },
  { value: "FITNESS", label: "Fitness & Wellness" },
  { value: "AUTHENTICATION", label: "Authentication & Security" },
  { value: "BOOKINGS", label: "Bookings & Sessions" },
  { value: "PLATFORM", label: "Platform Configuration" },
];

export function AdminAuditClient({ initialData }: { initialData: AuditPayload }) {
  const [data, setData] = useState<AuditPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [resourceFilter, setResourceFilter] = useState("ALL");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  const [selectedEvent, setSelectedEvent] = useState<AuditRow | null>(null);

  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const pushToast = useToasts((state) => state.push);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const buildFilterQuery = useCallback(
    (overrides?: {
      page?: number;
      pageSize?: number;
      q?: string;
      category?: string;
      action?: string;
      resourceType?: string;
      actorId?: string;
      module?: string;
      from?: string;
      to?: string;
    }) => {
      const sp = new URLSearchParams();
      if (overrides?.page) sp.set("page", String(overrides.page));
      if (overrides?.pageSize) sp.set("pageSize", String(overrides.pageSize));
      const nextQ = overrides?.q ?? q;
      const nextCat = overrides?.category ?? categoryFilter;
      const nextAction = overrides?.action ?? actionFilter;
      const nextResource = overrides?.resourceType ?? resourceFilter;
      const nextActor = overrides?.actorId ?? actorFilter;
      const nextModule = overrides?.module ?? moduleFilter;
      const nextFrom = overrides?.from ?? fromDate;
      const nextTo = overrides?.to ?? toDate;
      if (nextQ.trim()) sp.set("q", nextQ.trim());
      if (nextCat !== "ALL") sp.set("category", nextCat);
      if (nextAction !== "ALL") sp.set("action", nextAction);
      if (nextResource !== "ALL") sp.set("resourceType", nextResource);
      if (nextActor !== "ALL") sp.set("actorId", nextActor);
      if (nextModule !== "ALL") sp.set("module", nextModule);
      if (nextFrom) sp.set("from", nextFrom);
      if (nextTo) sp.set("to", nextTo);
      return sp;
    },
    [q, categoryFilter, actionFilter, resourceFilter, actorFilter, moduleFilter, fromDate, toDate],
  );

  const loadLogs = useCallback(
    async (overrides?: Parameters<typeof buildFilterQuery>[0]) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeqRef.current;

      setLoading(true);
      setSyncError(null);
      try {
        const sp = buildFilterQuery({
          page: overrides?.page ?? 1,
          pageSize: overrides?.pageSize ?? pageSize,
          ...overrides,
        });
        const raw = await api<AuditPayload>(`/api/admin/audit-logs?${sp.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) return;
        const validated = assertAuditPayload(raw);
        setData(validated);
      } catch (err) {
        if ((err as Error)?.name === "AbortError" || seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Failed to load audit log.";
        const status = err instanceof ApiClientError ? err.status : undefined;
        setSyncError({ message: msg, status });
        pushToast(msg, "err");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [buildFilterQuery, pageSize, pushToast],
  );

  function handleReset() {
    setQ("");
    setCategoryFilter("ALL");
    setActionFilter("ALL");
    setResourceFilter("ALL");
    setActorFilter("ALL");
    setModuleFilter("ALL");
    setFromDate("");
    setToDate("");
    setPageSize(25);
    void loadLogs({
      page: 1,
      pageSize: 25,
      q: "",
      category: "ALL",
      action: "ALL",
      resourceType: "ALL",
      actorId: "ALL",
      module: "ALL",
      from: "",
      to: "",
    });
  }

  const exportHref = useMemo(() => {
    const sp = buildFilterQuery();
    return `/api/admin/audit-logs/export?${sp.toString()}`;
  }, [buildFilterQuery]);

  return (
    <div className="space-y-6 pb-12">
      <AdminOpsHeader
        section="System Management"
        pageTitle="Audit Log"
        title="Platform Security & Financial Audit Trail"
        subtitle="Immutable chronological event log across commission mutations, user moderation, verification reviews, and payment settlements with automated credential & PII redaction."
        actions={
          <>
            <a
              href={exportHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[var(--primary-button)]" />
              <span>Export CSV</span>
            </a>
            <RefreshActionButton loading={loading} onClick={() => void loadLogs({ page: data.pagination.page })} />
          </>
        }
      />

      <StaleDataAlert
        error={syncError}
        onRetry={() => void loadLogs({ page: data.pagination.page })}
        onDismiss={() => setSyncError(null)}
      />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label="Total Audited Events"
          value={data.summary.totalAll}
          subtext={`${data.summary.distinctActionsCount} distinct action codes`}
          icon={Activity}
          accent="navy"
        />
        <AdminKpiCard
          label="Last 24 Hours"
          value={data.summary.last24HoursCount}
          subtext="Real-time security & system telemetry"
          icon={Clock}
          accent="emerald"
        />
        <AdminKpiCard
          label="Commission Updates"
          value={data.summary.commissionChangesCount}
          subtext="Versioned fee rate changes logged"
          icon={Percent}
          accent="amber"
        />
        <AdminKpiCard
          label="User Moderations"
          value={data.summary.userActionsCount}
          subtext="Suspensions, reactivations, deactivations"
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadLogs({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Search Audit Trail</label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Actor name/email, resource ID, reason, action..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Category</label>
            <select
              aria-label="Event Category"
              value={categoryFilter}
              onChange={(e) => {
                const next = e.target.value;
                setCategoryFilter(next);
                setActionFilter("ALL");
                void loadLogs({ page: 1, category: next, action: "ALL" });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Action Code</label>
            <select
              aria-label="Event Action Code"
              value={actionFilter}
              onChange={(e) => {
                const next = e.target.value;
                setActionFilter(next);
                void loadLogs({ page: 1, action: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Event Codes</option>
              {data.facets.actions.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label} ({item.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Actor</label>
            <select
              aria-label="Actor Filter"
              value={actorFilter}
              onChange={(e) => {
                const next = e.target.value;
                setActorFilter(next);
                void loadLogs({ page: 1, actorId: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Actors</option>
              {data.facets.actors.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.name} ({act.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Module</label>
            <select
              aria-label="Business Module Filter"
              value={moduleFilter}
              onChange={(e) => {
                const next = e.target.value;
                setModuleFilter(next);
                void loadLogs({ page: 1, module: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Modules</option>
              {COMMISSION_MODULE_CATALOG.map((m) => (
                <option key={m.module} value={m.module}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Resource Type</label>
              <select
                aria-label="Resource Type"
                value={resourceFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setResourceFilter(next);
                  void loadLogs({ page: 1, resourceType: next });
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="ALL">All Resources</option>
                {data.facets.resourceTypes.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">From Date</label>
              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">To Date</label>
              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              <X className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </form>

      {/* Audit Log Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[780px]">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event & Category</th>
                <th>Actor</th>
                <th>Target Resource</th>
                <th>Summary / Reason</th>
                <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                  Payload
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No audit events match your current criteria.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap text-xs text-slate-600">{formatWhen(row.createdAt)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <TonePill label={row.humanLabel} tone={row.tone} />
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-slate-500">
                        {row.category} · {row.action}
                      </p>
                    </td>
                    <td>
                      {row.actor ? (
                        <div>
                          <p className="font-semibold text-[var(--navy)]">{row.actor.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {row.actor.email} · {row.actor.role}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">System Automation</span>
                      )}
                    </td>
                    <td>
                      <p className="font-semibold text-xs text-[var(--navy)]">{row.resourceType}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {row.resourceId ? `${row.resourceId.slice(0, 14)}${row.resourceId.length > 14 ? "..." : ""}` : "—"}
                      </p>
                    </td>
                    <td className="max-w-xs text-xs text-slate-600">
                      <p className="truncate" title={row.reason || ""}>
                        {row.reason || "—"}
                      </p>
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(row)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          page={data.pagination.page}
          pageSize={data.pagination.pageSize}
          total={data.pagination.total}
          pageCount={data.pagination.pageCount}
          loading={loading}
          onPageChange={(nextPage) => void loadLogs({ page: nextPage })}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            void loadLogs({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Audit Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent ? selectedEvent.humanLabel : "Audit Event Details"}
        subtitle={selectedEvent ? `${selectedEvent.action} · ${formatWhen(selectedEvent.createdAt)}` : undefined}
      >
        {selectedEvent ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid gap-2 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Audit ID</p>
                <p className="mt-0.5 font-mono text-[var(--navy)]">{selectedEvent.id}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Category & Tone</p>
                <div className="mt-1">
                  <TonePill label={`${selectedEvent.category}`} tone={selectedEvent.tone} />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Target Resource</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">
                  {selectedEvent.resourceType} ({selectedEvent.resourceId || "N/A"})
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Correlation ID</p>
                <p className="mt-0.5 font-mono text-[var(--navy)]">{selectedEvent.correlationId || "None"}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">Actor</h3>
              {selectedEvent.actor ? (
                <p className="mt-1.5 text-slate-700">
                  <strong>{selectedEvent.actor.name}</strong> ({selectedEvent.actor.role}) · {selectedEvent.actor.email}
                </p>
              ) : (
                <p className="mt-1.5 text-slate-500">System / Automated Job</p>
              )}
              {selectedEvent.reason ? (
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-slate-700">
                  <strong>Reason / Note:</strong> {selectedEvent.reason}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-black uppercase tracking-wider text-[var(--navy)]">
                Metadata Payload (Secrets & PII Redacted)
              </h3>
              {selectedEvent.metadata ? (
                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
                  {JSON.stringify(selectedEvent.metadata, null, 2)}
                </pre>
              ) : (
                <p className="mt-2 text-slate-500">No structured JSON metadata attached to this event.</p>
              )}
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
