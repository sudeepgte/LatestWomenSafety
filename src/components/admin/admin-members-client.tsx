"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  MailCheck,
  Search,
  ShieldAlert,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { ApiClientError, api } from "@/lib/api-client";
import { ACCOUNT_STATUS_LABELS, assertMembersPayload } from "@/lib/admin-ops";
import { useToasts } from "@/components/ui/toast";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import type { getAdminMemberDetail, queryAdminMembers } from "@/server/services/admin-ops-service";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  AdminPaginationBar,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
  type PillTone,
} from "@/components/admin/admin-ops-shared";

type MembersPayload = Awaited<ReturnType<typeof queryAdminMembers>>;
type MemberRow = MembersPayload["items"][number];
type MemberDetailPayload = Awaited<ReturnType<typeof getAdminMemberDetail>>;

function statusTone(status: string): PillTone {
  if (status === "ACTIVE") return "success";
  if (status === "PENDING_VERIFICATION") return "warning";
  return "error";
}

export function AdminMembersClient({ initialData }: { initialData: MembersPayload }) {
  const [data, setData] = useState<MembersPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [emailFilter, setEmailFilter] = useState("ALL");
  const [profileFilter, setProfileFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt_desc");
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<MemberDetailPayload | null>(null);

  const [moderatingMember, setModeratingMember] = useState<{
    member: MemberRow;
    nextStatus: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  } | null>(null);
  const [moderationReason, setModerationReason] = useState("");
  const [moderating, setModerating] = useState(false);
  const [moderationError, setModerationError] = useState<string | null>(null);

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
      status?: string;
      emailVerified?: string;
      profileCompleted?: string;
      from?: string;
      to?: string;
      sort?: string;
    }) => {
      const sp = new URLSearchParams();
      if (overrides?.page) sp.set("page", String(overrides.page));
      if (overrides?.pageSize) sp.set("pageSize", String(overrides.pageSize));
      const nextQ = overrides?.q ?? q;
      const nextStatus = overrides?.status ?? statusFilter;
      const nextEmail = overrides?.emailVerified ?? emailFilter;
      const nextProfile = overrides?.profileCompleted ?? profileFilter;
      const nextFrom = overrides?.from ?? fromDate;
      const nextTo = overrides?.to ?? toDate;
      const nextSort = overrides?.sort ?? sortBy;

      if (nextQ.trim()) sp.set("q", nextQ.trim());
      if (nextStatus !== "ALL") sp.set("status", nextStatus);
      if (nextEmail !== "ALL") sp.set("emailVerified", nextEmail);
      if (nextProfile !== "ALL") sp.set("profileCompleted", nextProfile);
      if (nextFrom) sp.set("from", nextFrom);
      if (nextTo) sp.set("to", nextTo);
      if (nextSort) sp.set("sort", nextSort);
      return sp;
    },
    [q, statusFilter, emailFilter, profileFilter, fromDate, toDate, sortBy],
  );

  const loadMembers = useCallback(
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
        const raw = await api<MembersPayload>(`/api/admin/members?${sp.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) return;
        const validated = assertMembersPayload(raw);
        setData(validated);
      } catch (err) {
        if ((err as Error)?.name === "AbortError" || seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Failed to load members.";
        const status = err instanceof ApiClientError ? err.status : undefined;
        setSyncError({ message: msg, status });
        pushToast(msg, "err");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [buildFilterQuery, pageSize, pushToast],
  );

  async function inspectMember(memberId: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const detail = await api<MemberDetailPayload>(`/api/admin/members/${memberId}`, { cache: "no-store" });
      setDetailData(detail);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Unable to load member details.", "err");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function confirmStatusChange(e: React.FormEvent) {
    e.preventDefault();
    if (!moderatingMember || moderating) return;
    setModerationError(null);
    if (moderationReason.trim().length < 3) {
      setModerationError("Provide a reason (minimum 3 characters) for audit compliance.");
      return;
    }

    setModerating(true);
    try {
      await api(`/api/admin/members/${moderatingMember.member.id}/status`, {
        method: "POST",
        body: JSON.stringify({
          status: moderatingMember.nextStatus,
          reason: moderationReason.trim(),
        }),
      });
      pushToast(
        `${moderatingMember.member.name} status updated to ${ACCOUNT_STATUS_LABELS[moderatingMember.nextStatus]}.`,
        "ok",
      );
      const updatedId = moderatingMember.member.id;
      setModeratingMember(null);
      setModerationReason("");
      await loadMembers({ page: data.pagination.page });
      if (detailOpen && detailData?.member.id === updatedId) {
        await inspectMember(updatedId);
      }
    } catch (err) {
      setModerationError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setModerating(false);
    }
  }

  function handleReset() {
    setQ("");
    setStatusFilter("ALL");
    setEmailFilter("ALL");
    setProfileFilter("ALL");
    setFromDate("");
    setToDate("");
    setSortBy("createdAt_desc");
    setPageSize(25);
    void loadMembers({
      page: 1,
      pageSize: 25,
      q: "",
      status: "ALL",
      emailVerified: "ALL",
      profileCompleted: "ALL",
      from: "",
      to: "",
      sort: "createdAt_desc",
    });
  }

  const exportHref = useMemo(() => {
    const sp = buildFilterQuery();
    return `/api/admin/members/export?${sp.toString()}`;
  }, [buildFilterQuery]);

  return (
    <div className="space-y-6 pb-12">
      <AdminOpsHeader
        section="User Management"
        pageTitle="Members"
        title="Member Directory & Lifecycle Governance"
        subtitle="Inspect verified member accounts, profile readiness, booking engagement, and enforce audited account lifecycle controls with strict medical & legal privacy protection."
        actions={
          <>
            <a
              href={exportHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[var(--primary-button)]" />
              <span>Export CSV</span>
            </a>
            <RefreshActionButton loading={loading} onClick={() => void loadMembers({ page: data.pagination.page })} />
          </>
        }
      />

      <StaleDataAlert
        error={syncError}
        onRetry={() => void loadMembers({ page: data.pagination.page })}
        onDismiss={() => setSyncError(null)}
      />

      {/* DB-Driven KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label="Total Members"
          value={data.summary.totalMembers}
          subtext={`${data.summary.newLast30DaysCount} joined in last 30 days`}
          icon={Users}
          accent="navy"
        />
        <AdminKpiCard
          label="Active Accounts"
          value={data.summary.activeMembers}
          subtext={`${data.summary.activeLast7DaysCount} signed in past 7 days`}
          icon={UserCheck}
          accent="emerald"
        />
        <AdminKpiCard
          label="Verified & Completed"
          value={data.summary.verifiedEmailCount}
          subtext={`${data.summary.completedProfileCount} completed onboarding profile`}
          icon={MailCheck}
          accent="amber"
        />
        <AdminKpiCard
          label="Restricted Accounts"
          value={data.summary.restrictedMembers}
          subtext={`${data.summary.pendingMembers} awaiting verification`}
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadMembers({ page: 1 });
        }}
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Search Member</label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Name, email, or city..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="has-left-icon w-full rounded-xl border border-slate-200 bg-white pr-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Account Status</label>
            <select
              aria-label="Account Status"
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                void loadMembers({ page: 1, status: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_VERIFICATION">Pending Verification</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DEACTIVATED">Disabled / Deactivated</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Email Verification</label>
            <select
              aria-label="Email Verification"
              value={emailFilter}
              onChange={(e) => {
                const next = e.target.value;
                setEmailFilter(next);
                void loadMembers({ page: 1, emailVerified: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All</option>
              <option value="VERIFIED">Verified</option>
              <option value="UNVERIFIED">Unverified</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Profile Status</label>
            <select
              aria-label="Profile Status"
              value={profileFilter}
              onChange={(e) => {
                const next = e.target.value;
                setProfileFilter(next);
                void loadMembers({ page: 1, profileCompleted: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="ALL">All</option>
              <option value="COMPLETED">Complete</option>
              <option value="INCOMPLETE">Incomplete</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Sort Order</label>
            <select
              aria-label="Sort Order"
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value;
                setSortBy(next);
                void loadMembers({ page: 1, sort: next });
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="createdAt_desc">Newest Joined</option>
              <option value="createdAt_asc">Oldest Joined</option>
              <option value="name_asc">Name (A → Z)</option>
              <option value="name_desc">Name (Z → A)</option>
              <option value="lastLogin_desc">Recent Activity</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Joined From</label>
              <input
                type="date"
                aria-label="Joined From"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[var(--navy)]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Joined To</label>
              <input
                type="date"
                aria-label="Joined To"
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

      {/* Enterprise Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[780px]">
            <thead>
              <tr>
                <th>Member</th>
                <th>Contact (Masked)</th>
                <th>Verification & Profile</th>
                <th>Engagement</th>
                <th>Joined & Activity</th>
                <th>Status</th>
                <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-sm text-slate-500">
                    No members match the selected filters.
                  </td>
                </tr>
              ) : (
                data.items.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--rose-soft)] border border-[var(--rose-border)] text-xs font-black text-[var(--primary-button)]">
                          {member.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-[var(--navy)]">{member.name}</p>
                            {member.isDemo ? <TonePill label="Demo" tone="neutral" /> : null}
                          </div>
                          <p className="text-xs text-slate-500">{member.city || "City not provided"}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-xs font-semibold text-[var(--navy)]">{member.email}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {member.maskedPhone || "No phone registered"}
                      </p>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <TonePill
                          label={member.emailVerified ? "Email Verified" : "Email Pending"}
                          tone={member.emailVerified ? "success" : "warning"}
                        />
                        <TonePill
                          label={member.profileCompleted ? "Complete" : "Incomplete"}
                          tone={member.profileCompleted ? "info" : "neutral"}
                        />
                      </div>
                    </td>
                    <td className="text-xs text-slate-600 tabular-nums">
                      <p>
                        <strong className="text-[var(--navy)]">{member.counts.bookings}</strong> bookings ·{" "}
                        <strong className="text-[var(--navy)]">{member.counts.orders}</strong> orders
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {member.counts.packages} packages · {member.counts.events} events
                      </p>
                    </td>
                    <td className="text-xs text-slate-600">
                      <p className="font-semibold text-[var(--navy)]">{formatWhen(member.createdAt)}</p>
                      <p className="text-[11px] text-slate-500">
                        {member.lastLoginAt ? `Login: ${formatWhen(member.lastLoginAt)}` : "No sign-in recorded"}
                      </p>
                    </td>
                    <td>
                      <TonePill
                        label={ACCOUNT_STATUS_LABELS[member.status] || member.status}
                        tone={statusTone(member.status)}
                      />
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void inspectMember(member.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </button>
                        {member.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setModeratingMember({ member, nextStatus: "SUSPENDED" });
                              setModerationReason("");
                              setModerationError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <UserMinus className="h-3.5 w-3.5" /> Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setModeratingMember({ member, nextStatus: "ACTIVE" });
                              setModerationReason("");
                              setModerationError(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Reactivate
                          </button>
                        )}
                      </div>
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
          onPageChange={(nextPage) => void loadMembers({ page: nextPage })}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            void loadMembers({ page: 1, pageSize: nextSize });
          }}
        />
      </div>

      {/* Privacy-Safe Member Inspection Drawer */}
      <AdminDetailDrawer
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData ? detailData.member.name : "Member Profile Details"}
        subtitle={detailData ? `${detailData.member.email} · Account ID ${detailData.member.id}` : "Loading account summary..."}
      >
        {detailLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading member summary...</div>
        ) : detailData ? (
          <div className="space-y-5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</p>
                <div className="mt-1">
                  <TonePill
                    label={ACCOUNT_STATUS_LABELS[detailData.member.status] || detailData.member.status}
                    tone={statusTone(detailData.member.status)}
                  />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Masked Phone</p>
                <p className="mt-1 font-mono font-bold text-[var(--navy)]">
                  {detailData.member.maskedPhone || "Not provided"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">City & Timezone</p>
                <p className="mt-1 font-semibold text-[var(--navy)]">
                  {detailData.member.city || "Not set"} · {detailData.member.timezone}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Paid Volume</p>
                <p className="mt-1 text-sm font-black text-[var(--navy)] tabular-nums">
                  {formatPaise(detailData.activitySummary.totalSpentMinor)} ({detailData.activitySummary.paidOrdersCount}{" "}
                  orders)
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--navy)]">
                Service Booking Counts by Module
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Aggregate activity counts only. Private medical prescriptions, legal matters, and wellness logs remain confidential.
              </p>
              {detailData.activitySummary.bookingsByModule.length === 0 ? (
                <p className="mt-2 text-slate-500">No module bookings recorded yet.</p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {detailData.activitySummary.bookingsByModule.map((item, idx) => (
                    <div key={`${item.module}-${item.status}-${idx}`} className="rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between">
                      <span className="font-semibold text-[var(--navy)]">
                        {item.module} ({item.status})
                      </span>
                      <span className="font-black text-[var(--primary-button)] tabular-nums">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--navy)]">Recent Payment Orders</h3>
              {detailData.recentOrders.length === 0 ? (
                <p className="mt-2 text-slate-500">No payment orders recorded.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailData.recentOrders.map((order) => (
                    <div key={order.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-[var(--navy)]">
                          {order.module} · {order.referenceType}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatWhen(order.createdAt)} · {order.provider}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-[var(--navy)] tabular-nums">{formatPaise(order.amountMinor)}</p>
                        <TonePill
                          label={order.status}
                          tone={order.status === "PAID" ? "success" : order.status === "FAILED" ? "error" : "neutral"}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--navy)]">
                Account Moderation History
              </h3>
              {detailData.accountAuditHistory.length === 0 ? (
                <p className="mt-2 text-slate-500">No administrative status changes recorded.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {detailData.accountAuditHistory.map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">{item.label}</span>
                        <span className="text-[11px] text-slate-500">{formatWhen(item.createdAt)}</span>
                      </div>
                      {item.reason ? <p className="mt-1 text-slate-600">Reason: {item.reason}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>

      {/* Moderation Confirmation Drawer */}
      <AdminDetailDrawer
        open={Boolean(moderatingMember)}
        onClose={() => setModeratingMember(null)}
        title={moderatingMember ? `Update Account Status — ${moderatingMember.member.name}` : "Update Status"}
        subtitle="Account status modifications invalidate active sessions and record an immutable audit event."
      >
        {moderatingMember ? (
          <form onSubmit={confirmStatusChange} className="space-y-4 text-xs">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
              <p className="font-bold">Administrative Enforcement Notice</p>
              <p className="mt-0.5">
                Suspending or deactivating an account immediately revokes all active login sessions and prevents new bookings until reactivated.
              </p>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)]">Target Account Action</label>
              <select
                value={moderatingMember.nextStatus}
                onChange={(e) =>
                  setModeratingMember({
                    ...moderatingMember,
                    nextStatus: e.target.value as "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
                  })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
              >
                <option value="ACTIVE">Reactivate (ACTIVE)</option>
                <option value="SUSPENDED">Suspend Temporarily (SUSPENDED)</option>
                <option value="DEACTIVATED">Disable Permanently (DEACTIVATED)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)]">Audit Reason (Required)</label>
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={300}
                placeholder="Document policy basis or member request reference..."
                value={moderationReason}
                onChange={(e) => setModerationReason(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>

            {moderationError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                {moderationError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setModeratingMember(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={moderating}
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 font-semibold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-60"
              >
                {moderating ? "Applying..." : "Confirm Status Change"}
              </button>
            </div>
          </form>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
