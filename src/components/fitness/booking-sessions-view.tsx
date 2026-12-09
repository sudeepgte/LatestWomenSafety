"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Layers,
  Users,
  Check,
  X,
  RefreshCw,
  Eye,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Play,
  CheckSquare,
  UserX,
  RotateCcw,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

interface BookingItem {
  id: string;
  member: {
    id: string;
    name: string;
    memberProfile?: { avatarKey?: string | null } | null;
  };
  resourceType: string;
  resourceId: string;
  startsAt: string;
  endsAt?: string;
  amountMinor: number;
  mode: string;
  status: string;
  cancelReason?: string | null;
  notes?: string | null;
  paymentOrder?: {
    status: string;
    amountMinor: number;
  } | null;
}

interface BookingSessionsViewProps {
  initialBookings: BookingItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<string, number>;
  initialTab: string;
}

export function BookingSessionsView({
  initialBookings,
  total,
  page,
  pageSize,
  counts,
  initialTab,
}: BookingSessionsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const push = useToasts((state) => state.push);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [activeModalAction, setActiveModalAction] = useState<string | null>(null);

  const currentTab = searchParams.get("status") || "ALL";

  // Tab counters
  const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const pendingCount = counts.PENDING || 0;
  const confirmedCount = (counts.CONFIRMED || 0) + (counts.IN_PROGRESS || 0);
  const completedCount = counts.COMPLETED || 0;
  const rejectedCount = (counts.REJECTED || 0) + (counts.CANCELLED || 0);

  // Filtered in-memory records
  const filteredBookings = initialBookings.filter((b) => {
    if (typeFilter !== "ALL") {
      if (typeFilter === "PACKAGE" && b.resourceType !== "FITNESS_PACKAGE") return false;
      if (typeFilter === "SESSION" && b.resourceType !== "COACHING_SESSION" && b.resourceType !== "TRAINER_SESSION") return false;
      if (typeFilter === "CLASS" && b.resourceType !== "FITNESS_CLASS") return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = b.member.name.toLowerCase().includes(q);
      const matchId = b.id.toLowerCase().includes(q);
      const matchType = b.resourceType.toLowerCase().includes(q);
      if (!matchName && !matchId && !matchType) return false;
    }
    return true;
  });

  const handleAction = (bookingId: string, action: string, reason?: string) => {
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/bookings/${bookingId}`, {
          method: "POST",
          body: JSON.stringify({ action, reason }),
        });
        push(`Booking ${action} successful.`, "ok");
        setActiveModalAction(null);
        setSelectedBooking(null);
        router.refresh();
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || `Failed to ${action} booking.`, "err");
      }
    });
  };

  const setPageSize = (newSize: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageSize", String(newSize));
    params.set("page", "1");
    router.push(`/fitness/trainer/bookings?${params.toString()}`);
  };

  const setTab = (tab: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "ALL") params.delete("status");
    else params.set("status", tab);
    params.set("page", "1");
    router.push(`/fitness/trainer/bookings?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Booking Sessions</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Booking & Session Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review incoming requests, manage active client bookings, and track session lifecycle.
          </p>
        </div>

        <button
          onClick={() => router.refresh()}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
        >
          <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          onClick={() => setTab("ALL")}
          className={`rounded-2xl border p-4 text-left transition ${
            currentTab === "ALL" ? "border-rose-300 bg-rose-50/40 shadow-xs" : "border-slate-200 bg-white hover:bg-slate-50/70"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Records</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{totalCount}</span>
        </button>

        <button
          onClick={() => setTab("PENDING")}
          className={`rounded-2xl border p-4 text-left transition ${
            currentTab === "PENDING" ? "border-amber-300 bg-amber-50/40 shadow-xs" : "border-slate-200 bg-white hover:bg-slate-50/70"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-amber-700 block">Pending Review</span>
          <span className="text-2xl font-black text-amber-800 mt-1 block">{pendingCount}</span>
        </button>

        <button
          onClick={() => setTab("APPROVED")}
          className={`rounded-2xl border p-4 text-left transition ${
            currentTab === "APPROVED" ? "border-emerald-300 bg-emerald-50/40 shadow-xs" : "border-slate-200 bg-white hover:bg-slate-50/70"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Confirmed & Active</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">{confirmedCount}</span>
        </button>

        <button
          onClick={() => setTab("APPROVED")}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50/70 transition"
        >
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Completed</span>
          <span className="text-2xl font-black text-slate-800 mt-1 block">{completedCount}</span>
        </button>

        <button
          onClick={() => setTab("REJECTED")}
          className={`rounded-2xl border p-4 text-left transition ${
            currentTab === "REJECTED" ? "border-rose-300 bg-rose-50/40 shadow-xs" : "border-slate-200 bg-white hover:bg-slate-50/70"
          }`}
        >
          <span className="text-[10px] uppercase font-bold text-rose-700 block">Declined / Cancelled</span>
          <span className="text-2xl font-black text-rose-800 mt-1 block">{rejectedCount}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative w-full md:flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by member name, booking ID, or session type..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
          >
            <option value="ALL">All Service Types</option>
            <option value="PACKAGE">Membership Packages</option>
            <option value="SESSION">Personal Coaching</option>
            <option value="CLASS">Group Classes</option>
          </select>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {filteredBookings.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">No Booking Records Found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {currentTab === "PENDING"
                ? "No pending booking requests are awaiting review at this time."
                : "No bookings match your current filter criteria."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Service / Type</th>
                  <th className="py-3 px-4">Delivery Mode</th>
                  <th className="py-3 px-4">Start Schedule</th>
                  <th className="py-3 px-4">Fee Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 font-bold text-slate-700">
                          {b.member.name.slice(0, 1)}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block">{b.member.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">ID: {b.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 block">
                        {b.resourceType === "FITNESS_PACKAGE" ? "Package Enrolment" : b.resourceType}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">{b.mode}</td>
                    <td className="py-3.5 px-4 text-slate-500">{formatWhen(b.startsAt)}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{formatPaise(b.amountMinor)}</td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.paymentOrder?.status === "PAID"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                        {b.paymentOrder?.status || "NONE"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        b.status === "CONFIRMED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : b.status === "PENDING"
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : b.status === "IN_PROGRESS"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}>
                        {b.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {(b.status === "PENDING" || b.status === "PAID_PENDING_ACCEPTANCE") && (
                          <>
                            <button
                              onClick={() => handleAction(b.id, "approve")}
                              disabled={isPending}
                              className="rounded-lg bg-[var(--primary-button)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--primary-button-hover)] transition shadow-2xs"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => {
                                setSelectedBooking(b);
                                setActiveModalAction("reject");
                              }}
                              disabled={isPending}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition"
                            >
                              Decline
                            </button>
                          </>
                        )}

                        {b.status === "CONFIRMED" && (
                          <button
                            onClick={() => handleAction(b.id, "start")}
                            disabled={isPending}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition"
                          >
                            <Play className="h-3 w-3 text-emerald-600" />
                            Start
                          </button>
                        )}

                        {b.status === "IN_PROGRESS" && (
                          <button
                            onClick={() => handleAction(b.id, "complete")}
                            disabled={isPending}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 transition"
                          >
                            <CheckSquare className="h-3 w-3" />
                            Complete
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setSelectedBooking(b);
                            setActiveModalAction("details");
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                          title="View Details"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => handleAction(b.id, "delete")}
                          disabled={isPending}
                          className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100 transition"
                          title="Delete"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200/80 px-4 py-3 gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Showing {filteredBookings.length} of {total} records</span>
            <span>·</span>
            <div className="flex items-center gap-1">
              <span>Per page:</span>
              {[10, 25, 50].map((sz) => (
                <button
                  key={sz}
                  onClick={() => setPageSize(sz)}
                  className={`rounded-md px-1.5 py-0.5 font-bold ${
                    pageSize === sz ? "bg-slate-200 text-slate-900" : "hover:text-slate-900"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.set("page", String(page - 1));
                router.push(`/fitness/trainer/bookings?${params.toString()}`);
              }}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-semibold px-2">Page {page}</span>
            <button
              disabled={page * pageSize >= total}
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.set("page", String(page + 1));
                router.push(`/fitness/trainer/bookings?${params.toString()}`);
              }}
              className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Booking Details / Action Drawer / Modal */}
      {selectedBooking && activeModalAction === "details" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Booking Details</h3>
                <span className="text-xs text-slate-400 font-mono">Ref: {selectedBooking.id}</span>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Member</span>
                <span className="font-bold text-slate-900">{selectedBooking.member.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Service</span>
                <span className="font-semibold text-slate-800">{selectedBooking.resourceType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Delivery Mode</span>
                <span className="font-semibold text-slate-800">{selectedBooking.mode}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Scheduled Time</span>
                <span className="font-semibold text-slate-800">{formatWhen(selectedBooking.startsAt)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Amount</span>
                <span className="font-bold text-slate-900">{formatPaise(selectedBooking.amountMinor)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Payment Status</span>
                <span className="font-semibold text-emerald-700">{selectedBooking.paymentOrder?.status || "NONE"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Booking Status</span>
                <span className="font-bold text-slate-900">{selectedBooking.status}</span>
              </div>

              {selectedBooking.notes && (
                <div className="rounded-xl bg-slate-50 p-2.5 mt-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Notes</span>
                  <p className="text-slate-600 mt-0.5">{selectedBooking.notes}</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Confirmation Modal */}
      {selectedBooking && activeModalAction === "reject" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">Decline Booking</h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide a reason for declining. If paid, an automatic sandbox ledger refund will be processed for {selectedBooking.member.name}.
            </p>

            <textarea
              rows={3}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="e.g. Schedule conflict, capacity full, etc."
              className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium mt-3 focus:border-[var(--primary-button)] focus:outline-none"
            />

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  setSelectedBooking(null);
                  setActiveModalAction(null);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                disabled={actionReason.trim().length < 3 || isPending}
                onClick={() => handleAction(selectedBooking.id, "reject", actionReason.trim())}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
