"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Video, Building2, X } from "lucide-react";
import { formatPaise } from "@/lib/money";

export type LawyerCalendarEvent = {
  id: string;
  dateKey: string;
  timeLabel: string;
  startsAtIso: string;
  status: string;
  mode: string | null;
  amountMinor: number;
  memberName: string;
  caseType: string;
  matterId: string | null;
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function statusClasses(status: string) {
  if (status === "CONFIRMED" || status === "COMPLETED") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "IN_PROGRESS") return "bg-sky-50 text-sky-700 border-sky-200";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-rose-50 text-rose-700 border-rose-200";
}

export function LawyerCalendarView({
  events,
  workingDays,
  todayKey,
  initialYear,
  initialMonth,
}: {
  events: LawyerCalendarEvent[];
  workingDays: number[];
  todayKey: string;
  initialYear: number;
  initialMonth: number;
}) {
  const [view, setView] = useState<"month" | "week">("month");
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);
  const [activeEvent, setActiveEvent] = useState<LawyerCalendarEvent | null>(null);

  const workSet = useMemo(() => new Set(workingDays), [workingDays]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, LawyerCalendarEvent[]>();
    for (const ev of events) {
      map.set(ev.dateKey, [...(map.get(ev.dateKey) || []), ev]);
    }
    return map;
  }, [events]);

  const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );

  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthCells = Array.from({ length: firstDayOfWeek + daysInMonth }, (_, idx) => {
    const day = idx - firstDayOfWeek + 1;
    return day > 0 ? day : null;
  });

  // Week view anchored on selectedDayKey
  const weekDays = useMemo(() => {
    const base = new Date(`${selectedDayKey}T00:00:00Z`);
    const dow = base.getUTCDay();
    const start = new Date(base);
    start.setUTCDate(base.getUTCDate() - dow);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      return {
        key,
        dayNum: d.getUTCDate(),
        dayName: DAY_NAMES[d.getUTCDay()],
        dow: d.getUTCDay(),
      };
    });
  }, [selectedDayKey]);

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth() + 1);
  }

  function goToToday() {
    const [y, m] = todayKey.split("-").map(Number);
    setYear(y);
    setMonth(m);
    setSelectedDayKey(todayKey);
  }

  const selectedDayEvents = eventsByDay.get(selectedDayKey) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[#F43F5E] uppercase">Consultation Schedule</p>
          <h1 className="mt-1 text-2xl font-black text-[#0F172A] sm:text-3xl">Practice Calendar</h1>
          <p className="mt-1 text-sm text-[#64748B]">Manage your daily, weekly, and monthly consultation diary.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            {(["month", "week"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                  view === v ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={goToToday}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:bg-slate-50"
          >
            Today
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-sm font-bold text-[#0F172A]">{monthLabel}</span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
          {view === "month" ? (
            <>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-[#64748B] border-b border-[#E2E8F0] pb-2.5 mb-2.5">
                {DAY_NAMES.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-xs">
                {monthCells.map((day, idx) => {
                  if (day === null) return <div key={idx} className="min-h-[68px] sm:min-h-[88px] rounded-xl bg-slate-50/50" />;
                  const key = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const dow = (firstDayOfWeek + day - 1) % 7;
                  const isWork = workSet.has(dow);
                  const dayEvents = eventsByDay.get(key) || [];
                  const isToday = key === todayKey;
                  const isSelected = key === selectedDayKey;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDayKey(key)}
                      className={`min-h-[68px] sm:min-h-[88px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition ${
                        isSelected
                          ? "border-[#F43F5E] bg-[#FFF1F2]/60 ring-1 ring-[#F43F5E]/30"
                          : isToday
                            ? "border-[#FECDD3] bg-[#FFF1F2]/30"
                            : isWork
                              ? "border-[#E2E8F0] bg-white hover:border-[#FECDD3]"
                              : "border-slate-100 bg-slate-50/70 opacity-70"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`font-bold ${isToday ? "text-[#F43F5E]" : "text-[#0F172A]"}`}>{day}</span>
                        {dayEvents.length > 0 ? (
                          <span className="rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[9px] font-bold text-white">
                            {dayEvents.length}
                          </span>
                        ) : null}
                      </div>
                      <div className="hidden sm:block space-y-1 w-full mt-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusClasses(ev.status)}`}
                          >
                            {ev.timeLabel} · {ev.memberName}
                          </div>
                        ))}
                        {dayEvents.length > 2 ? (
                          <p className="text-[9px] font-bold text-[#64748B]">+{dayEvents.length - 2} more</p>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid gap-3 sm:grid-cols-7">
              {weekDays.map((wd) => {
                const dayEvents = eventsByDay.get(wd.key) || [];
                const isSelected = wd.key === selectedDayKey;
                return (
                  <button
                    key={wd.key}
                    type="button"
                    onClick={() => setSelectedDayKey(wd.key)}
                    className={`rounded-xl border p-3 text-left space-y-2 transition ${
                      isSelected ? "border-[#F43F5E] bg-[#FFF1F2]/50" : "border-[#E2E8F0] bg-white hover:border-[#FECDD3]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-[#64748B]">{wd.dayName}</span>
                      <span className={`text-sm font-black ${wd.key === todayKey ? "text-[#F43F5E]" : "text-[#0F172A]"}`}>
                        {wd.dayNum}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.length === 0 ? (
                        <p className="text-[11px] text-[#94A3B8]">No sessions</p>
                      ) : (
                        dayEvents.map((ev) => (
                          <div key={ev.id} className={`rounded-lg border px-2 py-1 text-[10px] font-semibold ${statusClasses(ev.status)}`}>
                            <p className="truncate">{ev.memberName}</p>
                            <p className="opacity-80">{ev.timeLabel}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected-Day Agenda */}
        <aside className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Selected Day</p>
              <h2 className="text-base font-bold text-[#0F172A]">{selectedDayKey}</h2>
            </div>
            <CalendarDays className="h-5 w-5 text-[#F43F5E]" />
          </div>

          {selectedDayEvents.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Clock3 className="mx-auto h-7 w-7 text-[#94A3B8]" />
              <p className="text-xs font-semibold text-[#0F172A]">No consultations on this date</p>
              <p className="text-[11px] text-[#64748B]">Select another highlighted date or update your availability.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedDayEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setActiveEvent(ev)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left hover:border-[#FECDD3] hover:bg-white transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A]">{ev.memberName}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClasses(ev.status)}`}>
                      {ev.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-[#F43F5E]">{ev.caseType}</p>
                  <p className="mt-1 text-[11px] text-[#64748B] flex items-center gap-1.5">
                    {ev.mode === "IN_PERSON" ? <Building2 className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                    <span>{ev.timeLabel} · {ev.amountMinor > 0 ? formatPaise(ev.amountMinor) : "Free"}</span>
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Centered Responsive Event Detail Modal */}
      {activeEvent ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
          onClick={() => setActiveEvent(null)}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Consultation Details</p>
                <h3 className="text-lg font-extrabold text-[#0F172A]">{activeEvent.memberName}</h3>
              </div>
              <button type="button" onClick={() => setActiveEvent(null)} aria-label="Close modal" className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <p><span className="font-semibold text-[#64748B]">Date &amp; Time:</span> <strong className="text-[#0F172A]">{activeEvent.dateKey} · {activeEvent.timeLabel}</strong></p>
              <p><span className="font-semibold text-[#64748B]">Case Type:</span> <strong className="text-[#0F172A]">{activeEvent.caseType}</strong></p>
              <p><span className="font-semibold text-[#64748B]">Mode:</span> <strong className="text-[#0F172A]">{activeEvent.mode === "IN_PERSON" ? "Offline Chamber Visit" : "Video / Online"}</strong></p>
              <p><span className="font-semibold text-[#64748B]">Fee:</span> <strong className="text-[#0F172A]">{activeEvent.amountMinor > 0 ? formatPaise(activeEvent.amountMinor) : "Free (₹0)"}</strong></p>
              <p><span className="font-semibold text-[#64748B]">Status:</span> <strong className="text-[#0F172A]">{activeEvent.status.replaceAll("_", " ")}</strong></p>
            </div>
            <div className="flex justify-end gap-2">
              <Link
                href={activeEvent.matterId ? `/lawyer/dashboard/legal-matters/${activeEvent.matterId}` : `/lawyer/dashboard/appointments?q=${encodeURIComponent(activeEvent.id)}`}
                className="inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
              >
                Open Full Record
              </Link>
              <button
                type="button"
                onClick={() => setActiveEvent(null)}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
