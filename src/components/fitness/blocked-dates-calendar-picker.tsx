"use client";

import { useState, useMemo } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, X, AlertCircle } from "lucide-react";

interface BlockedDatesCalendarPickerProps {
  blockedDates: string[];
  onChange: (nextDates: string[]) => void;
  error?: string;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function todayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadable(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function enumerateRange(startIso: string, endIso: string): string[] {
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const dates: string[] = [];
  while (cursor <= end && dates.length <= 180) {
    dates.push(toIsoDate(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function BlockedDatesCalendarPicker({
  blockedDates,
  onChange,
  error,
}: BlockedDatesCalendarPickerProps) {
  const today = useMemo(() => todayIso(), []);
  const now = useMemo(() => new Date(), []);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"single" | "range">("single");
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [pendingDate, setPendingDate] = useState<string>("");
  const [rangeStart, setRangeStart] = useState<string>("");
  const [rangeEnd, setRangeEnd] = useState<string>("");
  const [localMsg, setLocalMsg] = useState<string>("");

  const blockedSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleDayClick(iso: string) {
    setLocalMsg("");
    if (iso < today) return;
    if (mode === "single") {
      if (blockedSet.has(iso)) {
        setLocalMsg("This date is already blocked.");
        return;
      }
      setPendingDate(iso);
    } else {
      if (!rangeStart || (rangeStart && rangeEnd)) {
        setRangeStart(iso);
        setRangeEnd("");
      } else if (iso < rangeStart) {
        setLocalMsg("End date cannot be earlier than the start date.");
      } else {
        setRangeEnd(iso);
      }
    }
  }

  function handleAdd() {
    setLocalMsg("");
    if (mode === "single") {
      if (!pendingDate) {
        setLocalMsg("Please select a date from the calendar.");
        return;
      }
      if (blockedSet.has(pendingDate)) {
        setLocalMsg("This date is already blocked.");
        return;
      }
      onChange([...blockedDates, pendingDate].sort());
      setPendingDate("");
    } else {
      if (!rangeStart || !rangeEnd) {
        setLocalMsg("Please select both a start date and an end date.");
        return;
      }
      if (rangeEnd < rangeStart) {
        setLocalMsg("End date cannot be earlier than the start date.");
        return;
      }
      const rangeDates = enumerateRange(rangeStart, rangeEnd);
      const merged = Array.from(new Set([...blockedDates, ...rangeDates])).sort();
      if (merged.length === blockedDates.length) {
        setLocalMsg("All dates in this range are already blocked.");
        return;
      }
      onChange(merged);
      setRangeStart("");
      setRangeEnd("");
    }
  }

  function handleRemove(iso: string) {
    onChange(blockedDates.filter((d) => d !== iso));
  }

  return (
    <div className="space-y-3" id="field-availability-blockedDates">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            error
              ? "border-rose-400 bg-rose-50/40 text-rose-900"
              : "border-line bg-white text-[var(--navy)] hover:bg-slate-50"
          }`}
        >
          <CalendarIcon className="h-4 w-4 text-[var(--primary-button)]" />
          <span>{open ? "Hide Blocked Dates Calendar" : "Select Blocked Dates from Calendar"}</span>
        </button>
        {blockedDates.length > 0 && (
          <span className="text-xs font-semibold text-slate-600">
            {blockedDates.length} {blockedDates.length === 1 ? "date" : "dates"} blocked
          </span>
        )}
      </div>

      {open && (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm space-y-3 max-w-md">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("single");
                  setLocalMsg("");
                }}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "single" ? "bg-white text-[var(--navy)] shadow-2xs" : "text-slate-600"
                }`}
              >
                Individual Dates
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("range");
                  setLocalMsg("");
                }}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "range" ? "bg-white text-[var(--navy)] shadow-2xs" : "text-slate-600"
                }`}
              >
                Date Range
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="grid h-7 w-7 place-items-center rounded-lg border border-line hover:bg-slate-50"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[115px] text-center text-xs font-bold text-[var(--navy)]">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="grid h-7 w-7 place-items-center rounded-lg border border-line hover:bg-slate-50"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = toIsoDate(viewYear, viewMonth, day);
              const isPast = iso < today;
              const isBlocked = blockedSet.has(iso);
              const isSelectedSingle = mode === "single" && pendingDate === iso;
              const isInRange =
                mode === "range" &&
                rangeStart &&
                ((rangeEnd && iso >= rangeStart && iso <= rangeEnd) || iso === rangeStart);

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isPast}
                  onClick={() => handleDayClick(iso)}
                  className={`h-8 rounded-lg font-semibold transition ${
                    isPast
                      ? "text-slate-300 cursor-not-allowed"
                      : isBlocked
                      ? "bg-rose-100 text-rose-700 border border-rose-200"
                      : isSelectedSingle || isInRange
                      ? "bg-[var(--primary-button)] text-white"
                      : "hover:bg-slate-100 text-[var(--navy)]"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="text-[11px] text-slate-600">
              {mode === "single"
                ? pendingDate
                  ? `Selected: ${formatReadable(pendingDate)}`
                  : "Click a future date"
                : rangeStart && rangeEnd
                ? `${formatReadable(rangeStart)} – ${formatReadable(rangeEnd)}`
                : rangeStart
                ? `Start: ${formatReadable(rangeStart)} (pick end)`
                : "Click start and end dates"}
            </div>
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-button)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{mode === "single" ? "Add Date" : "Add Range"}</span>
            </button>
          </div>

          {localMsg && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{localMsg}</span>
            </p>
          )}
        </div>
      )}

      {blockedDates.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {blockedDates.map((iso) => (
            <span
              key={iso}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800"
            >
              <span>{formatReadable(iso)}</span>
              <button
                type="button"
                onClick={() => handleRemove(iso)}
                aria-label={`Remove ${formatReadable(iso)}`}
                className="rounded-full p-0.5 hover:bg-rose-200/70 transition"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
