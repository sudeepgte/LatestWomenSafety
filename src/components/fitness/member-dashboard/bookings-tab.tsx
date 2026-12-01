"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Clock,
  CreditCard,
  Star,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import type {
  FitnessTabKey,
  MemberFitnessDashboardPayload,
  SerializedBooking,
} from "@/lib/fitness-member-dashboard";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import { BookingStatusPill, TrainerAvatar } from "@/components/fitness/member-dashboard/shared-badges";

const FILTER_OPTIONS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
] as const;

export function BookingsTab({
  data,
  onSelectTab,
}: {
  data: MemberFitnessDashboardPayload;
  onSelectTab: (tab: FitnessTabKey) => void;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  // Clean Cancellation Confirmation Modal state
  const [cancelTarget, setCancelTarget] = useState<SerializedBooking | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: data.bookings.length };
    for (const b of data.bookings) {
      map[b.status] = (map[b.status] ?? 0) + 1;
    }
    return map;
  }, [data.bookings]);

  const visibleBookings = useMemo(() => {
    if (statusFilter === "ALL") return data.bookings;
    if (statusFilter === "CANCELLED") {
      return data.bookings.filter((b) => ["CANCELLED", "REJECTED", "REFUNDED"].includes(b.status));
    }
    return data.bookings.filter((b) => b.status === statusFilter);
  }, [data.bookings, statusFilter]);

  async function respondReschedule(bookingId: string, accept: boolean) {
    setBusyBookingId(bookingId);
    try {
      await api(`/api/fitness/member/bookings/${bookingId}/reschedule`, {
        method: "POST",
        body: JSON.stringify({ accept }),
      });
      push(accept ? "Proposed schedule accepted." : "Kept original schedule.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update schedule.", "err");
    } finally {
      setBusyBookingId(null);
    }
  }

  async function submitCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelError(null);
    if (cancelReason.trim().length < 3) {
      setCancelError("Please enter a short reason (at least 3 characters) to cancel.");
      return;
    }
    setCancelling(true);
    try {
      const res = await api<{ ok: boolean; refund?: string }>(
        `/api/fitness/member/bookings/${cancelTarget.id}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({ reason: cancelReason.trim() }),
        },
      );
      push(res.refund || "Booking cancelled.", "ok");
      setCancelTarget(null);
      setCancelReason("");
      router.refresh();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Could not cancel booking.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const cnt =
              opt.key === "CANCELLED"
                ? (counts.CANCELLED ?? 0) + (counts.REJECTED ?? 0) + (counts.REFUNDED ?? 0)
                : (counts[opt.key] ?? 0);
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? "bg-[var(--navy)] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-700"
                  }`}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>

        <Link
          href="/fitness"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
        >
          Book Session / Class <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Booking Cards */}
      {visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-slate-400 mb-2" />
          <h3 className="text-sm font-bold text-[var(--navy)]">No Bookings in This View</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            {data.bookings.length === 0
              ? "Once you enroll in a package, reserve a 1-on-1 coaching session, or join a class, your structured bookings will appear here."
              : "No bookings match the selected status filter."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleBookings.map((booking) => {
            const canCancel = ["PENDING", "CONFIRMED", "PENDING_PAYMENT"].includes(booking.status);
            const canReview = booking.status === "COMPLETED" && !booking.hasReviewed;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <BookingStatusPill status={booking.status} />
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      {booking.resourceType.replaceAll("_", " ")}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <TrainerAvatar name={booking.providerName} photoUrl={booking.providerPhotoUrl} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-black text-[var(--navy)] truncate">{booking.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Coach <strong className="text-slate-700">{booking.providerName}</strong>
                        {booking.mode ? ` · ${booking.mode.replaceAll("_", " ")}` : ""}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400 mt-1">Ref: {booking.id}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Schedule</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--navy)] mt-0.5">
                        <Clock className="h-3.5 w-3.5 text-[var(--primary-button)] shrink-0" />
                        {formatWhen(booking.startsAt)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Payment Status</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--navy)] mt-0.5 tabular-nums">
                        <CreditCard className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        {formatPaise(booking.amountMinor)} · {booking.paymentOrder?.status || (booking.amountMinor === 0 ? "Included" : "Pending")}
                      </span>
                    </div>
                  </div>

                  {booking.meetingLink && ["CONFIRMED", "IN_PROGRESS"].includes(booking.status) ? (
                    <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 flex items-center gap-2">
                      <Video className="h-4 w-4 text-sky-700 shrink-0" />
                      <span className="truncate">
                        <strong>Session Access:</strong> {booking.meetingLink}
                      </span>
                    </div>
                  ) : null}

                  {booking.proposedStartsAt ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                      <p className="font-bold">Coach Proposed Reschedule: {formatWhen(booking.proposedStartsAt)}</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyBookingId === booking.id}
                          onClick={() => void respondReschedule(booking.id, true)}
                          className="rounded-lg bg-[var(--navy)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                        >
                          Accept New Time
                        </button>
                        <button
                          type="button"
                          disabled={busyBookingId === booking.id}
                          onClick={() => void respondReschedule(booking.id, false)}
                          className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                        >
                          Keep Original
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/fitness/trainer/${booking.providerId}`}
                    className="text-xs font-semibold text-slate-600 hover:text-[var(--primary-button)]"
                  >
                    View Coach Profile →
                  </Link>

                  <div className="flex flex-wrap items-center gap-2">
                    {canReview ? (
                      <button
                        type="button"
                        onClick={() => onSelectTab("reviews")}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] px-3 py-1.5 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100"
                      >
                        <Star className="h-3.5 w-3.5" /> Write Review
                      </button>
                    ) : null}
                    {canCancel ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTarget(booking);
                          setCancelReason("");
                          setCancelError(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Cancel Booking
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancellation Confirmation Modal */}
      {cancelTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancelTarget(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm booking cancellation"
        >
          <form
            onSubmit={submitCancel}
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-black text-[var(--navy)]">Cancel Booking</h3>
                  <p className="text-xs text-slate-500 truncate max-w-[260px]">{cancelTarget.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
              <p className="font-bold">Cancellation & Refund Handling</p>
              <p className="mt-0.5">
                Cancelling releases the reserved studio/coach slot. Any eligible sandbox payment refund request is recorded transparently in our ledger without automatic bank deduction adjustments.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--navy)]">Reason for Cancellation (Required)</label>
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={300}
                placeholder="Share a short reason for your coach..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[var(--navy)]"
              />
            </div>

            {cancelError ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {cancelError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
              >
                {cancelling ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
