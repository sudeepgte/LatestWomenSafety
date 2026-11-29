"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, CheckCircle2, Clock, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Rule = { dayOfWeek: number; startMinute: number; endMinute: number; slotMinutes: number };
type Interval = { start: string; end: string };

const DAYS: [number, string][] = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
];

function fromMinutes(value: number) {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function format12h(minute: number) {
  const h24 = Math.floor(minute / 60);
  const m = minute % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  return hours * 60 + minutes;
}

function generatePreviewSlots(
  intervals: Interval[],
  durationMinutes: number,
  bufferMinutes: number,
  breakStartMin: number | null,
  breakEndMin: number | null,
): string[] {
  const step = durationMinutes + Math.max(0, bufferMinutes);
  const results: string[] = [];
  const seen = new Set<number>();
  for (const interval of intervals) {
    const startMin = toMinutes(interval.start);
    const endMin = toMinutes(interval.end);
    if (startMin === null || endMin === null || endMin <= startMin) continue;
    for (let m = startMin; m + durationMinutes <= endMin; m += step) {
      const slotEnd = m + durationMinutes;
      if (
        breakStartMin !== null &&
        breakEndMin !== null &&
        breakStartMin < breakEndMin &&
        m < breakEndMin &&
        slotEnd > breakStartMin
      ) {
        continue;
      }
      if (!seen.has(m)) {
        seen.add(m);
        results.push(format12h(m));
      }
    }
  }
  return results;
}

function initialDays(rules: Rule[]) {
  const grouped = new Map<number, Interval[]>();
  for (const rule of rules) {
    const list = grouped.get(rule.dayOfWeek) || [];
    list.push({ start: fromMinutes(rule.startMinute), end: fromMinutes(rule.endMinute) });
    grouped.set(rule.dayOfWeek, list);
  }
  const suggested = rules.length === 0;
  return {
    suggested,
    slotMinutes: rules[0]?.slotMinutes || 30,
    days: DAYS.map(([day]) => ({
      day,
      enabled: suggested ? day >= 1 && day <= 5 : grouped.has(day),
      intervals:
        grouped.get(day) ||
        (suggested && day >= 1 && day <= 5
          ? [
              { start: "09:00", end: "12:00" },
              { start: "14:00", end: "17:00" },
            ]
          : [{ start: "09:00", end: "13:00" }]),
    })),
  };
}

export function DoctorScheduleForm({
  endpoint,
  initialRules,
  initialDuration,
  initialBuffer = 0,
  initialBreakStart = "",
  initialBreakEnd = "",
  initialBlockedDates = [],
  bookedDates = [],
}: {
  endpoint: string;
  initialRules: Rule[];
  initialDuration?: number;
  initialBuffer?: number;
  initialBreakStart?: string;
  initialBreakEnd?: string;
  initialBlockedDates?: string[];
  bookedDates?: string[];
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const start = initialDays(initialRules);

  const [slotMinutes, setSlotMinutes] = useState(initialDuration || start.slotMinutes);
  const [bufferMinutes, setBufferMinutes] = useState(initialBuffer);
  const [breakStart, setBreakStart] = useState(initialBreakStart);
  const [breakEnd, setBreakEnd] = useState(initialBreakEnd);
  const [blockedDates, setBlockedDates] = useState<string[]>(initialBlockedDates);
  const [showBlockPicker, setShowBlockPicker] = useState(false);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [days, setDays] = useState(start.days);
  const [pending, setPending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successModal, setSuccessModal] = useState(false);

  function updateDay(day: number, patch: Partial<(typeof days)[number]>) {
    setValidationError(null);
    setDays((current) => current.map((item) => (item.day === day ? { ...item, ...patch } : item)));
  }

  function addBlockedDate() {
    if (!newBlockedDate || !/^\d{4}-\d{2}-\d{2}$/.test(newBlockedDate)) {
      push("Please select a valid date to block.", "err");
      return;
    }
    if (bookedDates.includes(newBlockedDate)) {
      const proceed = window.confirm(
        `You already have active appointment(s) on ${newBlockedDate}. Existing confirmed appointments will NOT be cancelled, and only new bookings will be prevented. Continue?`,
      );
      if (!proceed) return;
    }
    if (!blockedDates.includes(newBlockedDate)) {
      setBlockedDates((prev) => [...prev, newBlockedDate].sort());
    }
    setNewBlockedDate("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setValidationError(null);

    const bStartMin = breakStart ? toMinutes(breakStart) : null;
    const bEndMin = breakEnd ? toMinutes(breakEnd) : null;
    if ((breakStart && !breakEnd) || (!breakStart && breakEnd)) {
      const msg = "Please specify both break start and break end times, or leave both empty.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }
    if (bStartMin !== null && bEndMin !== null && bEndMin <= bStartMin) {
      const msg = "Break end time must be after break start time.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }

    const rules: Rule[] = [];
    for (const day of days) {
      if (!day.enabled) continue;
      const dayLabel = DAYS.find(([d]) => d === day.day)?.[1] || "Selected day";
      const seenForDay: Array<{ startMinute: number; endMinute: number }> = [];

      for (const interval of day.intervals) {
        const startMinute = toMinutes(interval.start);
        const endMinute = toMinutes(interval.end);
        if (startMinute === null || endMinute === null || endMinute <= startMinute) {
          const msg = `End time must be after start time on ${dayLabel}.`;
          setValidationError(msg);
          push(msg, "err");
          return;
        }
        if (bStartMin !== null && bEndMin !== null && startMinute < bEndMin && endMinute > bStartMin) {
          const msg = `Working slot on ${dayLabel} overlaps with your configured break time.`;
          setValidationError(msg);
          push(msg, "err");
          return;
        }
        for (const prev of seenForDay) {
          if (prev.startMinute === startMinute && prev.endMinute === endMinute) {
            const msg = `Duplicate time slot detected on ${dayLabel}.`;
            setValidationError(msg);
            push(msg, "err");
            return;
          }
          if (startMinute < prev.endMinute && endMinute > prev.startMinute) {
            const msg = `Overlapping time slots detected on ${dayLabel}.`;
            setValidationError(msg);
            push(msg, "err");
            return;
          }
        }
        seenForDay.push({ startMinute, endMinute });
        rules.push({ dayOfWeek: day.day, startMinute, endMinute, slotMinutes });
      }
    }

    if (rules.length === 0) {
      const msg = "Enable at least one working day with a valid time slot.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }

    setPending(true);
    try {
      await api(endpoint, {
        method: "POST",
        body: JSON.stringify({
          rules,
          durationMinutes: slotMinutes,
          bufferMinutes,
          breakStart,
          breakEnd,
          blockedDates,
        }),
      });
      push("Availability saved successfully.", "ok");
      setSuccessModal(true);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save availability.";
      setValidationError(msg);
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  const breakStartMin = breakStart ? toMinutes(breakStart) : null;
  const breakEndMin = breakEnd ? toMinutes(breakEnd) : null;

  return (
    <>
      <form className="grid gap-5" onSubmit={(event) => void save(event)}>
        {start.suggested ? (
          <p className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-3 text-sm text-[var(--info)]">
            Weekday hours are only a starting suggestion. Nothing is bookable until you save.
          </p>
        ) : null}

        {validationError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {validationError}
          </div>
        ) : null}

        {/* Slot Duration, Buffer & Break Configuration */}
        <div className="surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--primary-button)]" />
            <h2 className="text-base font-bold text-[var(--navy)]">Slot &amp; Break Settings</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Appointment Duration
              <select
                value={slotMinutes}
                onChange={(event) => setSlotMinutes(Number(event.target.value))}
                className="text-sm font-normal"
              >
                {[15, 20, 30, 45, 60].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Buffer Time
              <select
                value={bufferMinutes}
                onChange={(event) => setBufferMinutes(Number(event.target.value))}
                className="text-sm font-normal"
              >
                {[0, 5, 10, 15, 20, 30].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes === 0 ? "No buffer" : `${minutes} minutes`}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Break Start (optional)
              <input
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="text-sm font-normal"
              />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Break End (optional)
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="text-sm font-normal"
              />
            </label>
          </div>

          {/* Blocked Dates */}
          <div className="border-t border-line pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--navy)]">
                <CalendarOff className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                Blocked / Holiday Dates ({blockedDates.length})
              </span>
              <button
                type="button"
                onClick={() => setShowBlockPicker((v) => !v)}
                className="btn-secondary text-xs font-semibold"
              >
                {showBlockPicker ? "Close Date Picker" : "Block Dates"}
              </button>
            </div>

            {showBlockPicker ? (
              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-[#f8fafc] p-3">
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Select Date to Block
                  <input
                    type="date"
                    value={newBlockedDate}
                    onChange={(e) => setNewBlockedDate(e.target.value)}
                    className="text-sm font-normal"
                  />
                </label>
                <button type="button" onClick={addBlockedDate} className="bg-brand text-xs font-bold">
                  Confirm Block Date
                </button>
              </div>
            ) : null}

            {blockedDates.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {blockedDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                  >
                    <span>{d}</span>
                    <button
                      type="button"
                      aria-label={`Unblock date ${d}`}
                      onClick={() => setBlockedDates((prev) => prev.filter((item) => item !== d))}
                      className="hover:text-red-900"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* 7-Day Availability Cards */}
        <div className="grid gap-3">
          {days.map((day) => {
            const dayName = DAYS.find(([value]) => value === day.day)?.[1] || "";
            const previewSlots = day.enabled
              ? generatePreviewSlots(day.intervals, slotMinutes, bufferMinutes, breakStartMin, breakEndMin)
              : [];

            return (
              <article key={day.day} className="surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-bold text-[var(--navy)]">{dayName}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        day.enabled
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-[var(--text-gray)]"
                      }`}
                    >
                      {day.enabled ? "Available" : "Unavailable"}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--navy)] cursor-pointer">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--primary-button)]"
                      checked={day.enabled}
                      onChange={(event) => updateDay(day.day, { enabled: event.target.checked })}
                    />
                    Enable {dayName}
                  </label>
                </div>

                {day.enabled ? (
                  <div className="mt-4 space-y-3">
                    {day.intervals.map((interval, index) => (
                      <div
                        key={`${day.day}-${index}`}
                        className="grid items-end gap-2.5 sm:grid-cols-[1fr_1fr_auto]"
                      >
                        <label className="grid gap-1 text-xs font-semibold text-[var(--text-gray)]">
                          Start time
                          <input
                            type="time"
                            value={interval.start}
                            onChange={(event) =>
                              updateDay(day.day, {
                                intervals: day.intervals.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, start: event.target.value } : item,
                                ),
                              })
                            }
                            className="text-sm text-[var(--navy)]"
                          />
                        </label>
                        <label className="grid gap-1 text-xs font-semibold text-[var(--text-gray)]">
                          End time
                          <input
                            type="time"
                            value={interval.end}
                            onChange={(event) =>
                              updateDay(day.day, {
                                intervals: day.intervals.map((item, itemIndex) =>
                                  itemIndex === index ? { ...item, end: event.target.value } : item,
                                ),
                              })
                            }
                            className="text-sm text-[var(--navy)]"
                          />
                        </label>
                        <button
                          className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:border-red-200 hover:bg-red-50"
                          type="button"
                          onClick={() =>
                            updateDay(day.day, {
                              intervals:
                                day.intervals.length === 1
                                  ? day.intervals
                                  : day.intervals.filter((_, itemIndex) => itemIndex !== index),
                            })
                          }
                          disabled={day.intervals.length === 1}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove Slot</span>
                        </button>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
                        type="button"
                        onClick={() =>
                          updateDay(day.day, {
                            intervals: [...day.intervals, { start: "14:00", end: "17:00" }],
                          })
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Slot</span>
                      </button>
                    </div>

                    {previewSlots.length > 0 ? (
                      <div className="rounded-xl bg-[#f8fafc] border border-line p-3">
                        <p className="text-[11px] font-semibold text-[var(--text-gray)] uppercase tracking-wider">
                          Generated Hourly Slots ({previewSlots.length})
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {previewSlots.map((slotLabel) => (
                            <span
                              key={slotLabel}
                              className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-[var(--navy)]"
                            >
                              {slotLabel}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted">
                    Unavailable. Patients will not see bookable slots on {dayName}.
                  </p>
                )}
              </article>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button className="bg-brand px-6 text-sm font-bold" disabled={pending} type="submit">
            {pending ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="availability-saved-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setSuccessModal(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="availability-saved-title" className="mt-4 text-center text-lg font-bold text-[var(--navy)]">
              Availability Updated
            </h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              Your weekly working hours, slot settings, and patient booking availability have been synchronized.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setSuccessModal(false)}
                className="bg-brand w-full justify-center text-sm font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
