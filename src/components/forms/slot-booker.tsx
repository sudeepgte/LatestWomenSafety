"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarX2, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { localDateParts } from "@/lib/time";
import { generateUniqueId } from "@/lib/id";
import { DoctorLiveStatusBadge } from "@/components/doctors/doctor-live-status-badge";
import type { DoctorLiveAvailability } from "@/components/chat/realtime-call-provider";

type Slot = { start: string; end: string };

type DoctorInfo = {
  name: string;
  avatarFileId?: string;
  specialization: string;
  clinicName?: string;
  clinicAddress: string;
  feeInPersonMinor: number;
  feeOnlineMinor: number;
  feeChatMinor?: number;
  durationMinutes?: number;
};

type ReservedAppointment = {
  bookingId: string;
  orderId: string;
  startsAt: string;
  endsAt: string;
  mode: string;
  amountMinor: number;
};

const PERIOD_ORDER = ["Morning", "Afternoon", "Evening"] as const;

function periodOf(date: Date) {
  const minute = localDateParts(date).minute;
  if (minute < 12 * 60) return "Morning";
  if (minute < 17 * 60) return "Afternoon";
  return "Evening";
}

function dayKey(date: Date) {
  const parts = localDateParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

function timeLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function modeDisplay(mode: string) {
  if (mode === "VIDEO") return "Video Consultation";
  if (mode === "AUDIO") return "Audio Consultation";
  if (mode === "CHAT") return "Chat Consultation";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Clinic Visit";
}

export function SlotBooker({
  slotsUrl,
  bookUrl,
  modes,
  initialSlots,
  doctorInfo,
  doctorUserId,
  initialAvailability,
}: {
  slotsUrl: string;
  bookUrl: string;
  modes: string[];
  initialSlots?: Slot[];
  doctorInfo?: DoctorInfo;
  doctorUserId?: string;
  initialAvailability?: DoctorLiveAvailability;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [mode, setMode] = useState(modes[0] || "");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [reserved, setReserved] = useState<ReservedAppointment | null>(null);
  const [cancellingReservation, setCancellingReservation] = useState(false);

  const slots = useQuery({
    queryKey: ["slots", slotsUrl],
    queryFn: () => api<Slot[]>(slotsUrl),
    initialData: initialSlots,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; periods: Map<string, Slot[]> }>();
    for (const slot of slots.data || []) {
      const start = new Date(slot.start);
      const key = dayKey(start);
      const group = map.get(key) || { key, label: dayLabel(start), periods: new Map<string, Slot[]>() };
      const period = periodOf(start);
      group.periods.set(period, [...(group.periods.get(period) || []), slot]);
      map.set(key, group);
    }
    return [...map.values()];
  }, [slots.data]);

  useEffect(() => {
    if (groups.length > 0 && (!selectedDay || !groups.some((g) => g.key === selectedDay))) {
      setSelectedDay(groups[0].key);
    }
    if (selected && !(slots.data || []).some((s) => s.start === selected)) {
      setSelected(null);
    }
  }, [groups, selectedDay, selected, slots.data]);

  const activeGroup = groups.find((g) => g.key === selectedDay) || groups[0] || null;
  const selectedSlot = useMemo(
    () => (slots.data || []).find((s) => s.start === selected) || null,
    [slots.data, selected],
  );

  const slotDurationMinutes = useMemo(() => {
    const ref = selectedSlot || (slots.data && slots.data[0]);
    if (ref) {
      const mins = Math.round((new Date(ref.end).getTime() - new Date(ref.start).getTime()) / 60000);
      if (mins > 0) return mins;
    }
    return doctorInfo?.durationMinutes ?? 30;
  }, [selectedSlot, slots.data, doctorInfo?.durationMinutes]);

  const currentFeeMinor = useMemo(() => {
    if (!doctorInfo || !mode) return null;
    if (mode === "CHAT") return doctorInfo.feeChatMinor ?? 0;
    if (mode === "VIDEO" || mode === "AUDIO" || mode === "ONLINE") return doctorInfo.feeOnlineMinor;
    return doctorInfo.feeInPersonMinor;
  }, [doctorInfo, mode]);

  async function book() {
    if (!bookUrl) {
      push("Invalid appointment request. Please refresh and try again.", "err");
      return;
    }
    if (!mode) {
      push("Please select a consultation mode.", "err");
      return;
    }
    if (!selected) {
      push("Please select an appointment date and time slot.", "err");
      return;
    }
    if (pending) return;
    setPending(true);
    try {
      // Revalidate latest availability right before checkout / booking confirmation
      const refreshed = await slots.refetch();
      const latestSlots = refreshed.data || [];
      if (!latestSlots.some((s) => s.start === selected)) {
        setSelected(null);
        push("This time slot is no longer available. Please select another updated time.", "err");
        return;
      }

      const idempotencyKey = generateUniqueId();
      const result = await api<{
        id?: string;
        startsAt?: string;
        endsAt?: string;
        mode?: string | null;
        amountMinor?: number;
        paymentOrder?: { id: string; amountMinor?: number } | null;
        payment?: { id: string; amountMinor?: number } | null;
      }>(
        bookUrl,
        {
          method: "POST",
          headers: { "idempotency-key": idempotencyKey },
          body: JSON.stringify({ startsAt: selected, mode }),
        },
      );
      const orderId = result.paymentOrder?.id || result.payment?.id;
      if (orderId && result.id) {
        setReserved({
          bookingId: result.id,
          orderId,
          startsAt: result.startsAt || selected,
          endsAt: result.endsAt || selectedSlot?.end || selected,
          mode: result.mode || mode,
          amountMinor: result.amountMinor ?? result.paymentOrder?.amountMinor ?? currentFeeMinor ?? 0,
        });
      } else if (orderId) {
        router.push(`/payments/checkout?orderId=${orderId}`);
      } else {
        push("Appointment confirmed successfully!", "ok");
        router.push("/doctors/myAppointments");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Appointment booking failed.";
      if (errorMessage.includes("Sign in to continue") || errorMessage.includes("UNAUTHENTICATED")) {
        push("Please sign in as a member to book an appointment.", "err");
        const currentPath = typeof window !== "undefined" ? window.location.pathname : "/doctors";
        router.push(`/login?next=${encodeURIComponent(currentPath)}`);
      } else if (
        errorMessage.includes("not available") ||
        errorMessage.includes("SLOT_UNAVAILABLE") ||
        errorMessage.includes("SLOT_TAKEN") ||
        errorMessage.includes("DATE_BLOCKED")
      ) {
        push("This time slot is no longer available. Please select another time.", "err");
        setSelected(null);
        void slots.refetch();
      } else if (errorMessage.includes("own service") || errorMessage.includes("SELF_BOOKING")) {
        push("You cannot book an appointment with your own account.", "err");
      } else {
        push(errorMessage, "err");
      }
    } finally {
      setPending(false);
    }
  }

  async function cancelReservation() {
    if (!reserved || cancellingReservation) return;
    setCancellingReservation(true);
    try {
      await api(`/api/bookings/${reserved.bookingId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Reservation cancelled by member before payment" }),
      });
      setReserved(null);
      setSelected(null);
      await slots.refetch();
      push("Reservation cancelled. You can choose another time.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not cancel reservation.", "err");
    } finally {
      setCancellingReservation(false);
    }
  }

  const selectedStart = selectedSlot ? new Date(selectedSlot.start) : null;
  const selectedEnd = selectedSlot ? new Date(selectedSlot.end) : null;
  const reservedStart = reserved ? new Date(reserved.startsAt) : null;
  const reservedEnd = reserved ? new Date(reserved.endsAt) : null;
  const reservedDuration =
    reservedStart && reservedEnd
      ? Math.max(10, Math.round((reservedEnd.getTime() - reservedStart.getTime()) / 60000))
      : slotDurationMinutes;

  return (
    <>
    <div className="surface min-w-0 max-w-full p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">BOOK A VISIT</p>
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--navy)]">
          <Clock className="h-3 w-3 text-[var(--primary-button)]" />
          <span>{slotDurationMinutes} min slot</span>
        </span>
      </div>
      <h2 className="mt-2 text-xl font-bold text-[var(--navy)]">Choose date &amp; time</h2>

      {doctorUserId ? (
        <div className="mt-3">
          <DoctorLiveStatusBadge
            doctorUserId={doctorUserId}
            initialStatus={initialAvailability}
            variant="banner"
          />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Consultation mode">
        {modes.map((item) => (
          <button
            key={item}
            className={`min-h-11 flex-1 rounded-xl border px-3 text-xs font-semibold transition ${
              mode === item
                ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                : "border-line bg-white hover:border-[var(--rose-border)]"
            }`}
            type="button"
            aria-pressed={mode === item}
            onClick={() => setMode(item)}
          >
            {modeDisplay(item)}
          </button>
        ))}
      </div>

      {slots.isLoading ? <p className="mt-4 text-sm text-muted">Loading open times…</p> : null}
      {slots.isError ? (
        <button className="btn-secondary mt-4" type="button" onClick={() => void slots.refetch()}>
          Could not load times. Retry
        </button>
      ) : null}
      {!slots.isLoading && !slots.isError && slots.data?.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-[#f8fafc] p-4 text-center">
          <CalendarX2 className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm font-semibold text-[var(--navy)]">No appointments available</p>
          <p className="mt-1 text-xs text-muted">
            No open slots are currently available in the next two weeks due to clinic schedule, blocked dates, or existing bookings.
          </p>
          <button
            type="button"
            onClick={() => void slots.refetch()}
            className="btn-secondary mt-3 inline-flex items-center gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Availability</span>
          </button>
        </div>
      ) : null}

      {/* Day-wise Calendar Date Strip */}
      {groups.length > 0 ? (
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">Select Date</p>
            <button
              type="button"
              onClick={() => void slots.refetch()}
              disabled={slots.isFetching}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary-button)] hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${slots.isFetching ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                onClick={() => {
                  setSelectedDay(group.key);
                  setSelected(null);
                }}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  activeGroup?.key === group.key
                    ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                    : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                }`}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Slots for the selected date grouped into Morning / Afternoon / Evening */}
      {activeGroup ? (
        <div className="mt-4 grid max-h-[20rem] gap-3 overflow-y-auto pr-1">
          {PERIOD_ORDER.map((period) => {
            const items = activeGroup.periods.get(period);
            if (!items || items.length === 0) return null;
            return (
              <div key={period}>
                <p className="text-xs font-semibold text-muted">
                  {period} <span className="text-[11px] font-normal">({items.length})</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {items.map((slot, idx) => {
                    const startDate = new Date(slot.start);
                    const endDate = new Date(slot.end);
                    const label = `${timeLabel(startDate)} – ${timeLabel(endDate)}`;
                    return (
                      <button
                        key={`${slot.start}-${idx}`}
                        className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected === slot.start
                            ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                            : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                        }`}
                        type="button"
                        aria-label={`${dayLabel(startDate)} ${label}`}
                        aria-pressed={selected === slot.start}
                        onClick={() => setSelected(slot.start)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Appointment Summary */}
      <div className="mt-4 min-w-0 max-w-full space-y-1.5 rounded-xl border border-line bg-[var(--bg-page)] p-4 text-xs">
        <p className="text-sm font-semibold text-[var(--navy)]">Appointment Summary</p>
        {doctorInfo ? (
          <>
            <p className="min-w-0 max-w-full [overflow-wrap:anywhere] break-words font-medium text-[var(--navy)]">
              {doctorInfo.name} · {doctorInfo.specialization}
            </p>
            {mode === "IN_PERSON" ? (
              <p className="min-w-0 max-w-full [overflow-wrap:anywhere] break-words text-muted">
                Clinic: {doctorInfo.clinicAddress}
              </p>
            ) : null}
          </>
        ) : null}
        <p className="text-muted">
          {mode ? modeDisplay(mode) : "Select consultation mode"} · {slotDurationMinutes} min
          {selectedStart && selectedEnd
            ? ` · ${dayLabel(selectedStart)} · ${timeLabel(selectedStart)} – ${timeLabel(selectedEnd)}`
            : " · Select a date & time"}
        </p>
        {currentFeeMinor !== null ? (
          <div className="flex items-center justify-between border-t border-line pt-2 text-sm font-bold text-[var(--navy)]">
            <span>Final Payable Amount</span>
            <span>{currentFeeMinor === 0 ? "Free (₹0.00)" : `₹${(currentFeeMinor / 100).toFixed(2)}`}</span>
          </div>
        ) : null}
      </div>

      <button
        className="bg-brand mt-4 min-h-[44px] w-full disabled:cursor-not-allowed disabled:opacity-50"
        disabled={pending || !selected || !mode}
        type="button"
        onClick={() => void book()}
      >
        {pending ? "Verifying & Booking…" : "Book appointment"}
      </button>
    </div>

    {reserved ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reservation-success-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-xs animate-in fade-in duration-200"
      >
        <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 fade-in duration-200">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ECFDF5] ring-8 ring-[#ECFDF5]/60">
            <CheckCircle2 className="h-9 w-9 text-[#059669] animate-in zoom-in-75 duration-300" />
          </div>

          <h2 id="reservation-success-title" className="mt-4 text-center text-xl font-extrabold text-[#0F172A]">
            Appointment Reserved Successfully!
          </h2>
          <p className="mt-1.5 text-center text-sm leading-relaxed text-slate-600">
            Your selected appointment has been reserved. Please complete your payment to proceed with your consultation.
          </p>

          {doctorInfo ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-100 bg-[#ECFDF5]/50 p-3">
              {doctorInfo.avatarFileId ? (
                <img
                  src={`/api/files/${doctorInfo.avatarFileId}`}
                  alt={doctorInfo.name}
                  className="h-12 w-12 shrink-0 rounded-2xl border border-emerald-200 object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0F172A] text-sm font-bold text-white">
                  {doctorInfo.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() || "")
                    .join("")}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0F172A]">{doctorInfo.name}</p>
                <p className="truncate text-xs font-semibold text-[#F43F5E]">{doctorInfo.specialization}</p>
                <p className="truncate text-[11px] text-slate-600">
                  {doctorInfo.clinicName || doctorInfo.clinicAddress}
                </p>
              </div>
            </div>
          ) : null}

          <dl className="mt-3 space-y-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Consultation Mode</dt>
              <dd className="font-semibold text-[#0F172A]">{modeDisplay(reserved.mode)}</dd>
            </div>
            {reservedStart && reservedEnd ? (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Appointment Date</dt>
                  <dd className="font-semibold text-[#0F172A]">{dayLabel(reservedStart)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Time Slot</dt>
                  <dd className="font-semibold text-[#0F172A]">
                    {timeLabel(reservedStart)} – {timeLabel(reservedEnd)}
                  </dd>
                </div>
              </>
            ) : null}
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Consultation Duration</dt>
              <dd className="font-semibold text-[#0F172A]">{reservedDuration} minutes</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200 pt-2 text-sm font-bold text-[#0F172A]">
              <dt>Total Payable Amount</dt>
              <dd className="text-[#059669]">₹{(reserved.amountMinor / 100).toFixed(2)}</dd>
            </div>
          </dl>

          <div className="mt-5 grid gap-2.5">
            <button
              type="button"
              onClick={() => router.push(`/payments/checkout?orderId=${reserved.orderId}`)}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#059669] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#047857]"
            >
              Proceed to Payment
            </button>
            <button
              type="button"
              disabled={cancellingReservation}
              onClick={() => void cancelReservation()}
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50 disabled:opacity-50"
            >
              {cancellingReservation ? "Cancelling Reservation…" : "Cancel Reservation"}
            </button>
          </div>
        </div>
      </div>
    ) : null}
    </>
  );
}
