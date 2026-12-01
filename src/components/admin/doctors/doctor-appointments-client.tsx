"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Lock,
  PlayCircle,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { api, ApiClientError } from "@/lib/api-client";
import { PAYMENT_STATUS_LABELS } from "@/lib/admin-ops";
import {
  assertDoctorAppointmentsPayload,
  describeConsultationMode,
  type DoctorAppointmentDetailPayload,
  type DoctorAppointmentsPayload,
} from "@/lib/doctor-admin";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";
import { AppointmentStatusBadge, DoctorEmptyState } from "@/components/admin/doctors/doctor-shared-ui";
import { useToasts } from "@/components/ui/toast";

function paymentTone(status?: string) {
  if (status === "PAID") return "success";
  if (status === "FAILED") return "error";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") return "warning";
  return "neutral";
}

export function DoctorAppointmentsClient({
  initialData,
  initialStatus = "ALL",
  initialQuery = "",
}: {
  initialData: DoctorAppointmentsPayload;
  initialStatus?: string;
  initialQuery?: string;
}) {
  const pushToast = useToasts((s) => s.push);
  const [data, setData] = useState<DoctorAppointmentsPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState(initialQuery);
  const [specialization, setSpecialization] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [modeFilter, setModeFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState("starts_desc");
  const [page, setPage] = useState(initialData.pagination.page);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  const [selectedDetail, setSelectedDetail] = useState<DoctorAppointmentDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function loadAppointments(overrides?: Partial<{
    page: number;
    pageSize: number;
    q: string;
    specialization: string;
    status: string;
    mode: string;
    paymentStatus: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
  }>) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++seqRef.current;

    const nextPage = overrides?.page ?? page;
    const nextSize = overrides?.pageSize ?? pageSize;
    const nextQ = overrides?.q ?? q;
    const nextSpec = overrides?.specialization ?? specialization;
    const nextStatus = overrides?.status ?? statusFilter;
    const nextMode = overrides?.mode ?? modeFilter;
    const nextPay = overrides?.paymentStatus ?? paymentFilter;
    const nextFrom = overrides?.dateFrom ?? dateFrom;
    const nextTo = overrides?.dateTo ?? dateTo;
    const nextSort = overrides?.sort ?? sort;

    const sp = new URLSearchParams({
      page: String(nextPage),
      pageSize: String(nextSize),
      sort: nextSort,
    });
    if (nextQ.trim()) sp.set("q", nextQ.trim());
    if (nextSpec !== "ALL") sp.set("specialization", nextSpec);
    if (nextStatus !== "ALL") sp.set("status", nextStatus);
    if (nextMode !== "ALL") sp.set("mode", nextMode);
    if (nextPay !== "ALL") sp.set("paymentStatus", nextPay);
    if (nextFrom) sp.set("dateFrom", nextFrom);
    if (nextTo) sp.set("dateTo", nextTo);

    setLoading(true);
    setSyncError(null);
    try {
      const raw = await api<DoctorAppointmentsPayload>(`/api/admin/doctors/appointments?${sp.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== seqRef.current) return;
      const validated = assertDoctorAppointmentsPayload(raw);
      setData(validated);
      setPage(validated.pagination.page);
      setPageSize(validated.pagination.pageSize);
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== seqRef.current) return;
      const msg = err instanceof Error ? err.message : "Failed to load doctor appointments.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }

  async function inspectBooking(id: string) {
    setDetailLoading(true);
    try {
      const detail = await api<DoctorAppointmentDetailPayload>(`/api/admin/doctors/appointments/${id}`, {
        cache: "no-store",
      });
      setSelectedDetail(detail);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Could not load appointment details.", "err");
    } finally {
      setDetailLoading(false);
    }
  }

  function handleReset() {
    setQ("");
    setSpecialization("ALL");
    setStatusFilter("ALL");
    setModeFilter("ALL");
    setPaymentFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSort("starts_desc");
    void loadAppointments({
      page: 1,
      q: "",
      specialization: "ALL",
      status: "ALL",
      mode: "ALL",
      paymentStatus: "ALL",
      dateFrom: "",
      dateTo: "",
      sort: "starts_desc",
    });
  }

  const s = data.stats;
  const hasFilters = Boolean(
    q.trim() ||
      specialization !== "ALL" ||
      statusFilter !== "ALL" ||
      modeFilter !== "ALL" ||
      paymentFilter !== "ALL" ||
      dateFrom ||
      dateTo,
  );

  return (
    <div className="space-y-5 pb-12">
      <AdminOpsHeader
        section="Women Doctors"
        pageTitle="Appointments"
        title="Doctor Consultation & Appointment Management"
        subtitle="Real-time clinical booking oversight across online, video, and in-clinic doctor visits with strict patient privacy boundaries."
        actions={<RefreshActionButton loading={loading} onClick={() => void loadAppointments()} />}
      />

      {/* 7 Real Appointment Lifecycle KPIs */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 xl:grid-cols-7">
        <AdminKpiCard label="Total" value={s.total} icon={CalendarCheck} accent="navy" />
        <AdminKpiCard label="Upcoming" value={s.upcoming} icon={CalendarClock} accent="rose" />
        <AdminKpiCard label="Pending" value={s.pending} icon={Clock} accent="amber" />
        <AdminKpiCard label="Confirmed" value={s.confirmed} icon={CheckCircle2} accent="emerald" />
        <AdminKpiCard label="In Progress" value={s.inProgress} icon={PlayCircle} accent="navy" />
        <AdminKpiCard label="Completed" value={s.completed} icon={CheckCircle2} accent="emerald" />
        <AdminKpiCard label="Cancelled" value={s.cancelled} icon={XCircle} accent="amber" />
      </div>

      <StaleDataAlert error={syncError} onRetry={() => void loadAppointments()} onDismiss={() => setSyncError(null)} />

      {/* Search & Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadAppointments({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Search Booking, Doctor or Member
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Appointment ID, doctor name, member..."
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
                void loadAppointments({ page: 1, specialization: next });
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
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Appointment Status</label>
            <select
              aria-label="Appointment Status Filter"
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                void loadAppointments({ page: 1, status: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Confirmation</option>
              <option value="PENDING_PAYMENT">Awaiting Payment</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REJECTED">Declined</option>
              <option value="NO_SHOW">No Show</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Consultation Mode</label>
            <select
              aria-label="Consultation Mode Filter"
              value={modeFilter}
              onChange={(e) => {
                const next = e.target.value;
                setModeFilter(next);
                void loadAppointments({ page: 1, mode: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Modes</option>
              <option value="ONLINE">Online Video</option>
              <option value="IN_PERSON">In-Person Clinic</option>
              <option value="VIDEO">Video</option>
              <option value="CHAT">Chat</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Payment Status</label>
            <select
              aria-label="Payment Status Filter"
              value={paymentFilter}
              onChange={(e) => {
                const next = e.target.value;
                setPaymentFilter(next);
                void loadAppointments({ page: 1, paymentStatus: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Payment States</option>
              <option value="PAID">Settled (PAID)</option>
              <option value="PENDING">Pending Checkout</option>
              <option value="REFUNDED">Refunded</option>
              <option value="FAILED">Failed</option>
              <option value="NONE">No Payment Order</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">From Date</label>
              <input
                type="date"
                aria-label="From Date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">To Date</label>
              <input
                type="date"
                aria-label="To Date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500">Sort Order</label>
              <select
                aria-label="Appointments Sort Order"
                value={sort}
                onChange={(e) => {
                  const next = e.target.value;
                  setSort(next);
                  void loadAppointments({ page: 1, sort: next });
                }}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="starts_desc">Schedule (Latest First)</option>
                <option value="starts_asc">Schedule (Earliest First)</option>
                <option value="created_desc">Recently Booked</option>
                <option value="amount_desc">Highest Fee</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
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

      {/* Appointments Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-6">
            <DoctorEmptyState
              title={hasFilters ? "No matching doctor appointments" : "No doctor appointments recorded"}
              description={
                hasFilters
                  ? "Adjust or reset your active filters to view consultation bookings."
                  : "Scheduled member consultations with verified doctors will appear here once booked."
              }
              icon={hasFilters ? "search" : "stethoscope"}
              primaryAction={hasFilters ? { label: "Reset Filters", onClick: handleReset } : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table w-full min-w-[820px] xl:min-w-0 [&_th]:!px-2.5 [&_td]:!px-2.5">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Doctor & Specialization</th>
                  <th>Patient / Member</th>
                  <th>Scheduled Date & Time</th>
                  <th>Mode</th>
                  <th>Fee</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p className="font-mono text-xs font-bold text-[var(--navy)]">{row.referenceCode}</p>
                      <p className="text-[10px] text-slate-400">{row.id.slice(0, 10)}…</p>
                    </td>
                    <td className="text-xs">
                      <p className="font-bold text-[var(--navy)]">
                        {row.doctorName} {row.doctorIsDemo ? <span className="text-[10px] text-slate-400">(Demo)</span> : null}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.specialization} · {row.doctorCity}
                      </p>
                    </td>
                    <td className="text-xs">
                      <p className="font-semibold text-[var(--navy)]">{row.memberName}</p>
                      {row.memberIsDemo ? <span className="text-[10px] text-slate-400">Demo Patient</span> : null}
                    </td>
                    <td className="text-xs text-slate-600 whitespace-nowrap">
                      <p className="font-semibold text-[var(--navy)]">{formatWhen(row.startsAt)}</p>
                      <p className="text-[11px] text-slate-400">
                        Ends {new Date(row.endsAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                      </p>
                    </td>
                    <td className="text-xs font-semibold text-slate-700">{describeConsultationMode(row.mode)}</td>
                    <td className="font-bold text-xs text-[var(--navy)] tabular-nums">
                      {formatPaise(row.amountMinor)}
                    </td>
                    <td>
                      {row.paymentOrder ? (
                        <TonePill
                          label={PAYMENT_STATUS_LABELS[row.paymentOrder.status] || row.paymentOrder.status}
                          tone={paymentTone(row.paymentOrder.status)}
                        />
                      ) : (
                        <TonePill label="Unpaid" tone="neutral" />
                      )}
                    </td>
                    <td>
                      <AppointmentStatusBadge status={row.status} />
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <button
                        type="button"
                        disabled={detailLoading}
                        onClick={() => void inspectBooking(row.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect
                      </button>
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
            void loadAppointments({ page: nextPage });
          }}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
            void loadAppointments({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Appointment Detail Drawer — Strict Medical Privacy Compliance */}
      <AdminDetailDrawer
        open={Boolean(selectedDetail)}
        onClose={() => setSelectedDetail(null)}
        title={selectedDetail ? `Appointment ${selectedDetail.referenceCode}` : "Appointment Details"}
        subtitle={selectedDetail ? `${selectedDetail.doctor.name} · ${formatWhen(selectedDetail.startsAt)}` : undefined}
      >
        {selectedDetail ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-950 flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <p>{selectedDetail.privacyNotice}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[var(--navy)]">Consultation Metadata</h3>
                <AppointmentStatusBadge status={selectedDetail.status} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-600 pt-1">
                <div><strong>Reference:</strong> <span className="font-mono">{selectedDetail.referenceCode}</span></div>
                <div><strong>Mode:</strong> {describeConsultationMode(selectedDetail.mode)}</div>
                <div><strong>Scheduled Start:</strong> {formatWhen(selectedDetail.startsAt)}</div>
                <div><strong>Scheduled End:</strong> {formatWhen(selectedDetail.endsAt)}</div>
                <div><strong>Booked On:</strong> {formatWhen(selectedDetail.createdAt)}</div>
                {selectedDetail.cancelReason ? (
                  <div className="col-span-2"><strong>Cancellation Reason:</strong> {selectedDetail.cancelReason}</div>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <h3 className="font-bold text-[var(--navy)]">Practitioner & Patient</h3>
              <p><strong>Doctor:</strong> {selectedDetail.doctor.name} ({selectedDetail.doctor.specialization})</p>
              <p><strong>Registration:</strong> <span className="font-mono">{selectedDetail.doctor.registrationNumber}</span></p>
              <p><strong>Clinic:</strong> {selectedDetail.doctor.clinicName}, {selectedDetail.doctor.city}</p>
              <p className="pt-1 border-t border-slate-100"><strong>Patient / Member:</strong> {selectedDetail.member.name}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <h3 className="font-bold text-[var(--navy)]">Financial Breakdown & Snapshot</h3>
              {selectedDetail.payment ? (
                <div className="grid grid-cols-2 gap-2 text-slate-700">
                  <div><strong>Order ID:</strong> <span className="font-mono">{selectedDetail.payment.id.slice(0, 14)}…</span></div>
                  <div><strong>Environment:</strong> {selectedDetail.payment.provider}</div>
                  <div><strong>Gross Amount:</strong> {formatPaise(selectedDetail.payment.amountMinor)}</div>
                  <div><strong>Rate Applied:</strong> {(selectedDetail.payment.rateBps / 100).toFixed(2)}%</div>
                  <div><strong>Platform Fee:</strong> {formatPaise(selectedDetail.payment.commissionMinor)}</div>
                  <div><strong>Doctor Share:</strong> {formatPaise(selectedDetail.payment.providerShareMinor)}</div>
                  <div><strong>Refunds:</strong> {formatPaise(selectedDetail.payment.refundedMinor)}</div>
                  <div><strong>Status:</strong> {PAYMENT_STATUS_LABELS[selectedDetail.payment.status] || selectedDetail.payment.status}</div>
                </div>
              ) : (
                <p className="text-slate-500">No payment order linked to this consultation booking.</p>
              )}
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
