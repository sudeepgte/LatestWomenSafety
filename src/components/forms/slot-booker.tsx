"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { localDateParts } from "@/lib/time";
import { generateUniqueId } from "@/lib/id";

type Slot = { start: string; end: string };

type DoctorInfo = {
  name: string;
  avatarFileId?: string;
  specialization: string;
  clinicAddress: string;
  feeInPersonMinor: number;
  feeOnlineMinor: number;
  feeChatMinor?: number;
};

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
  if (mode === "CHAT") return "Chat Consultation (Free)";
  if (mode === "ONLINE") return "Online Consultation";
  return "In-Person Clinic Visit";
}

export function SlotBooker({
  slotsUrl,
  bookUrl,
  modes,
  initialSlots,
  doctorInfo,
}: {
  slotsUrl: string;
  bookUrl: string;
  modes: string[];
  initialSlots?: Slot[];
  doctorInfo?: DoctorInfo;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [mode, setMode] = useState(modes[0] || "IN_PERSON");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const slots = useQuery({
    queryKey: ["slots", slotsUrl],
    queryFn: () => api<Slot[]>(slotsUrl),
    initialData: initialSlots,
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
  }, [groups, selectedDay]);

  const activeGroup = groups.find((g) => g.key === selectedDay) || groups[0] || null;

  const currentFeeMinor = useMemo(() => {
    if (!doctorInfo) return null;
    if (mode === "CHAT") return 0;
    if (mode === "VIDEO" || mode === "AUDIO" || mode === "ONLINE") return doctorInfo.feeOnlineMinor;
    return doctorInfo.feeInPersonMinor;
  }, [doctorInfo, mode]);

  async function book() {
    if (!bookUrl) {
      push("Invalid appointment request. Please refresh and try again.", "err");
      return;
    }
    if (!selected) {
      push("Please select an appointment date and time slot.", "err");
      return;
    }
    if (!mode) {
      push("Please select a consultation mode.", "err");
      return;
    }
    if (pending) return;
    setPending(true);
    try {
      const idempotencyKey = generateUniqueId();
      const result = await api<{ id?: string; paymentOrder?: { id: string } | null; payment?: { id: string } | null }>(
        bookUrl,
        {
          method: "POST",
          headers: { "idempotency-key": idempotencyKey },
          body: JSON.stringify({ startsAt: selected, mode }),
        },
      );
      const orderId = result.paymentOrder?.id || result.payment?.id;
      if (orderId) {
        push("Appointment reserved! Proceed to payment.", "ok");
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
        errorMessage.includes("SLOT_TAKEN")
      ) {
        push("This time slot is no longer available. Please select another time.", "err");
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

  const selectedDate = selected ? new Date(selected) : null;

  return (
    <div className="surface p-5">
      <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">BOOK A VISIT</p>
      <h2 className="mt-2 text-xl font-bold text-[var(--navy)]">Choose date & time</h2>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Consultation mode">
        {modes.map((item) => (
          <button
            key={item}
            className={`min-h-11 flex-1 rounded-xl border px-3 text-xs font-semibold ${
              mode === item
                ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                : "border-line bg-white"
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
      {slots.data?.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          No open times in the next two weeks. The doctor may not have saved a weekly schedule.
        </p>
      ) : null}

      {/* Day-wise Calendar Date Strip */}
      {groups.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Select Date</p>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                onClick={() => {
                  setSelectedDay(group.key);
                  setSelected(null);
                }}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  activeGroup?.key === group.key
                    ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white"
                    : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                }`}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Slots for the selected date */}
      {activeGroup ? (
        <div className="mt-4 grid max-h-[20rem] gap-3 overflow-y-auto pr-1">
          {[...activeGroup.periods.entries()].map(([period, items]) => (
            <div key={period}>
              <p className="text-xs font-medium text-muted">{period}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {items.map((slot, idx) => (
                  <button
                    key={`${slot.start}-${idx}`}
                    className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${
                      selected === slot.start
                        ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white"
                        : "border-line bg-white hover:border-[var(--rose-border)]"
                    }`}
                    type="button"
                    aria-label={`${dayLabel(new Date(slot.start))} ${timeLabel(new Date(slot.start))}`}
                    aria-pressed={selected === slot.start}
                    onClick={() => setSelected(slot.start)}
                  >
                    {timeLabel(new Date(slot.start))}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Appointment Summary */}
      <div className="mt-4 rounded-xl border border-line bg-[var(--bg-page)] p-4 text-xs space-y-1.5">
        <p className="text-sm font-semibold text-[var(--navy)]">Appointment Summary</p>
        {doctorInfo ? (
          <>
            <p className="font-medium text-[var(--navy)]">
              {doctorInfo.name} · {doctorInfo.specialization}
            </p>
            {mode === "IN_PERSON" ? <p className="text-muted">Clinic: {doctorInfo.clinicAddress}</p> : null}
          </>
        ) : null}
        <p className="text-muted">
          {modeDisplay(mode)}
          {selectedDate ? ` · ${dayLabel(selectedDate)} · ${timeLabel(selectedDate)}` : " · Select a time"}
        </p>
        {currentFeeMinor !== null ? (
          <div className="flex items-center justify-between border-t border-line pt-2 text-sm font-bold text-[var(--navy)]">
            <span>Final Payable Amount</span>
            <span>{currentFeeMinor === 0 ? "Free (₹0.00)" : `₹${(currentFeeMinor / 100).toFixed(2)}`}</span>
          </div>
        ) : null}
      </div>

      <button
        className="bg-brand mt-4 w-full min-h-[44px]"
        disabled={pending || !selected}
        type="button"
        onClick={() => void book()}
      >
        {pending ? "Booking…" : "Book appointment"}
      </button>
    </div>
  );
}
