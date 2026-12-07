"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CalendarOff, CheckCircle2, Clock, Plus, Trash2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { generateDayPreviewSlots, localDateKey } from "@/lib/slots";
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

function toMinutes(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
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

function serializeScheduleSnapshot(state: {
  slotMinutes: number;
  bufferMinutes: number;
  breakStart: string;
  breakEnd: string;
  blockedDates: string[];
  days: Array<{ day: number; enabled: boolean; intervals: Interval[] }>;
}) {
  return JSON.stringify({
    slotMinutes: state.slotMinutes,
    bufferMinutes: state.bufferMinutes,
    breakStart: state.breakStart,
    breakEnd: state.breakEnd,
    blockedDates: [...state.blockedDates].sort(),
    days: state.days.map((d) => ({
      day: d.day,
      enabled: d.enabled,
      intervals: d.enabled ? d.intervals : [],
    })),
  });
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
  const todayIst = useMemo(() => localDateKey(new Date()), []);

  const [slotMinutes, setSlotMinutes] = useState(initialDuration || start.slotMinutes);
  const [bufferMinutes, setBufferMinutes] = useState(initialBuffer);
  const [breakStart, setBreakStart] = useState(initialBreakStart);
  const [breakEnd, setBreakEnd] = useState(initialBreakEnd);
  const [blockedDates, setBlockedDates] = useState<string[]>(
    Array.from(new Set(initialBlockedDates)).sort(),
  );
  const [showBlockPicker, setShowBlockPicker] = useState(false);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [blockedDateError, setBlockedDateError] = useState<string | null>(null);
  const [days, setDays] = useState(start.days);
  const [pending, setPending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dayErrors, setDayErrors] = useState<Record<number, string>>({});
  const [breakError, setBreakError] = useState<string | null>(null);
  const [successModal, setSuccessModal] = useState(false);

  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    start.suggested
      ? ""
      : serializeScheduleSnapshot({
          slotMinutes: initialDuration || start.slotMinutes,
          bufferMinutes: initialBuffer,
          breakStart: initialBreakStart,
          breakEnd: initialBreakEnd,
          blockedDates: Array.from(new Set(initialBlockedDates)).sort(),
          days: start.days,
        }),
  );

  const currentSnapshot = useMemo(
    () =>
      serializeScheduleSnapshot({
        slotMinutes,
        bufferMinutes,
        breakStart,
        breakEnd,
        blockedDates,
        days,
      }),
    [slotMinutes, bufferMinutes, breakStart, breakEnd, blockedDates, days],
  );

  const hasUnsavedChanges = savedSnapshot !== currentSnapshot;

  function updateDay(day: number, patch: Partial<(typeof days)[number]>) {
    setValidationError(null);
    setDayErrors((prev) => {
      if (!prev[day]) return prev;
      const next = { ...prev };
      delete next[day];
      return next;
    });
    setDays((current) => current.map((item) => (item.day === day ? { ...item, ...patch } : item)));
  }

  function addBlockedDate() {
    setBlockedDateError(null);
    if (!newBlockedDate || !/^\d{4}-\d{2}-\d{2}$/.test(newBlockedDate)) {
      setBlockedDateError("Please select a valid date to block.");
      return;
    }
    if (newBlockedDate < todayIst) {
      setBlockedDateError("Previous dates cannot be blocked. Choose today or a future date.");
      return;
    }
    if (blockedDates.includes(newBlockedDate)) {
      setBlockedDateError(`${newBlockedDate} is already blocked.`);
      return;
    }
    if (bookedDates.includes(newBlockedDate)) {
      const proceed = window.confirm(
        `You already have active appointment(s) on ${newBlockedDate}. Existing confirmed appointments will NOT be cancelled, and saving will prevent blocking dates with active bookings until rescheduled. Continue?`,
      );
      if (!proceed) return;
    }
    setBlockedDates((prev) => [...prev, newBlockedDate].sort());
    setNewBlockedDate("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setValidationError(null);
    setBreakError(null);
    setDayErrors({});

    if (!Number.isInteger(slotMinutes) || slotMinutes < 10 || slotMinutes > 120) {
      const msg = "Appointment duration must be between 10 and 120 minutes.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }
    if (!Number.isInteger(bufferMinutes) || bufferMinutes < 0 || bufferMinutes > 60) {
      const msg = "Buffer time must be between 0 and 60 minutes.";
      setValidationError(msg);
      push(msg, "err");
      return;
    }

    const bStartMin = breakStart ? toMinutes(breakStart) : null;
    const bEndMin = breakEnd ? toMinutes(breakEnd) : null;
    if ((breakStart && !breakEnd) || (!breakStart && breakEnd)) {
      const msg = "Please specify both break start and break end times, or leave both empty.";
      setBreakError(msg);
      setValidationError(msg);
      push(msg, "err");
      return;
    }
    if (bStartMin !== null && bEndMin !== null && bEndMin <= bStartMin) {
      const msg = "Break end time must be after break start time.";
      setBreakError(msg);
      setValidationError(msg);
      push(msg, "err");
      return;
    }

    const rules: Rule[] = [];
    const nextDayErrors: Record<number, string> = {};

    for (const day of days) {
      if (!day.enabled) continue;
      const dayLabel = DAYS.find(([d]) => d === day.day)?.[1] || "Selected day";
      const seenForDay: Array<{ startMinute: number; endMinute: number }> = [];

      if (day.intervals.length === 0) {
        nextDayErrors[day.day] = `Add at least one valid working interval on ${dayLabel}.`;
        continue;
      }

      const bRange =
        bStartMin !== null && bEndMin !== null && bEndMin > bStartMin
          ? { startMinute: bStartMin, endMinute: bEndMin }
          : null;

      for (const interval of day.intervals) {
        const startMinute = toMinutes(interval.start);
        const endMinute = toMinutes(interval.end);
        if (startMinute === null || endMinute === null || endMinute <= startMinute) {
          nextDayErrors[day.day] = `End time must be after start time on ${dayLabel}.`;
          break;
        }
        if (endMinute - startMinute < slotMinutes) {
          nextDayErrors[day.day] = `Working interval on ${dayLabel} must be at least ${slotMinutes} minutes long to fit one appointment.`;
          break;
        }
        let hasOverlap = false;
        for (const prev of seenForDay) {
          if (prev.startMinute === startMinute && prev.endMinute === endMinute) {
            nextDayErrors[day.day] = `Duplicate working interval detected on ${dayLabel}.`;
            hasOverlap = true;
            break;
          }
          if (startMinute < prev.endMinute && endMinute > prev.startMinute) {
            nextDayErrors[day.day] = `Overlapping working intervals detected on ${dayLabel}.`;
            hasOverlap = true;
            break;
          }
        }
        if (hasOverlap) break;
        seenForDay.push({ startMinute, endMinute });
        rules.push({ dayOfWeek: day.day, startMinute, endMinute, slotMinutes });
      }

      if (!nextDayErrors[day.day] && seenForDay.length > 0) {
        const dayGenerated = generateDayPreviewSlots({
          intervals: seenForDay,
          durationMinutes: slotMinutes,
          bufferMinutes,
          breakRange: bRange,
        });
        if (dayGenerated.length === 0) {
          nextDayErrors[day.day] = `Working intervals on ${dayLabel} must accommodate at least one complete ${slotMinutes}-minute appointment outside break timings.`;
        }
      }
    }

    if (Object.keys(nextDayErrors).length > 0) {
      setDayErrors(nextDayErrors);
      const firstErr = Object.values(nextDayErrors)[0];
      setValidationError(firstErr);
      push(firstErr, "err");
      return;
    }

    if (rules.length === 0) {
      const msg = "Enable at least one working day with a valid working interval.";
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
      setSavedSnapshot(currentSnapshot);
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
  const breakRange =
    breakStartMin !== null && breakEndMin !== null && breakStartMin < breakEndMin
      ? { startMinute: breakStartMin, endMinute: breakEndMin }
      : null;

  return (
    <>
      <form className="grid gap-5" onSubmit={(event) => void save(event)}>
        {start.suggested && !savedSnapshot ? (
          <p className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-3 text-sm text-[var(--info)]">
            Weekday hours are only a starting suggestion. Nothing is bookable until you save.
          </p>
        ) : hasUnsavedChanges ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              You have unsaved schedule changes. The slot previews below reflect your draft and will go live for patients when you save.
            </span>
          </div>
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
                onChange={(event) => {
                  setSlotMinutes(Number(event.target.value));
                  setValidationError(null);
                  setDayErrors({});
                }}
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
                onChange={(event) => {
                  setBufferMinutes(Number(event.target.value));
                  setValidationError(null);
                }}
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
                onChange={(e) => {
                  setBreakStart(e.target.value);
                  setBreakError(null);
                  setValidationError(null);
                }}
                className="text-sm font-normal"
              />
            </label>

            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Break End (optional)
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => {
                  setBreakEnd(e.target.value);
                  setBreakError(null);
                  setValidationError(null);
                }}
                className="text-sm font-normal"
              />
            </label>
          </div>
          {breakError ? <p className="text-xs font-medium text-red-600">{breakError}</p> : null}

          {/* Blocked Dates */}
          <div className="border-t border-line pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--navy)]">
                <CalendarOff className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                Blocked / Holiday Dates ({blockedDates.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowBlockPicker((v) => !v);
                  setBlockedDateError(null);
                }}
                className="btn-secondary text-xs font-semibold"
              >
                {showBlockPicker ? "Close Date Picker" : "Block Dates"}
              </button>
            </div>

            {showBlockPicker ? (
              <div className="space-y-2 rounded-xl border border-line bg-[#f8fafc] p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Select Date to Block
                    <input
                      type="date"
                      min={todayIst}
                      value={newBlockedDate}
                      onChange={(e) => {
                        setNewBlockedDate(e.target.value);
                        setBlockedDateError(null);
                      }}
                      className="text-sm font-normal"
                    />
                  </label>
                  <button type="button" onClick={addBlockedDate} className="bg-brand text-xs font-bold">
                    Confirm Block Date
                  </button>
                </div>
                {blockedDateError ? (
                  <p className="text-xs font-medium text-red-600">{blockedDateError}</p>
                ) : null}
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
            const parsedIntervals = day.intervals
              .map((i) => ({
                startMinute: toMinutes(i.start),
                endMinute: toMinutes(i.end),
              }))
              .filter(
                (i): i is { startMinute: number; endMinute: number } =>
                  i.startMinute !== null && i.endMinute !== null && i.endMinute > i.startMinute,
              );

            const previewSlots = day.enabled
              ? generateDayPreviewSlots({
                  intervals: parsedIntervals,
                  durationMinutes: slotMinutes,
                  bufferMinutes,
                  breakRange,
                })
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
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--navy)]">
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
                          <span>Remove Interval</span>
                        </button>
                      </div>
                    ))}

                    {dayErrors[day.day] ? (
                      <p className="text-xs font-medium text-red-600">{dayErrors[day.day]}</p>
                    ) : null}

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
                        <span>Add Working Interval</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-line bg-[#f8fafc] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-gray)]">
                          Generated Appointment Slots ({previewSlots.length})
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            hasUnsavedChanges
                              ? "border border-amber-200 bg-amber-50 text-amber-800"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {hasUnsavedChanges ? "Unsaved Preview" : "Saved"}
                        </span>
                      </div>
                      {previewSlots.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {previewSlots.map((slot) => (
                            <span
                              key={`${slot.startMinute}-${slot.endMinute}`}
                              className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-[var(--navy)]"
                            >
                              {slot.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs text-amber-700">
                          No complete {slotMinutes}-minute appointments fit within the current working intervals.
                        </p>
                      )}
                    </div>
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
