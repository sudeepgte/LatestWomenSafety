"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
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
      intervals: grouped.get(day) || (suggested && day >= 1 && day <= 5 ? [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }] : [{ start: "09:00", end: "17:00" }]),
    })),
  };
}

export function DoctorScheduleForm({ endpoint, initialRules }: { endpoint: string; initialRules: Rule[] }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const start = initialDays(initialRules);
  const [slotMinutes, setSlotMinutes] = useState(start.slotMinutes);
  const [days, setDays] = useState(start.days);
  const [pending, setPending] = useState(false);

  function updateDay(day: number, patch: Partial<(typeof days)[number]>) {
    setDays((current) => current.map((item) => (item.day === day ? { ...item, ...patch } : item)));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const rules: Rule[] = [];
    for (const day of days) {
      if (!day.enabled) continue;
      for (const interval of day.intervals) {
        const startMinute = toMinutes(interval.start);
        const endMinute = toMinutes(interval.end);
        if (startMinute === null || endMinute === null || endMinute <= startMinute) {
          push("Each working interval needs an end time after its start time.", "err");
          return;
        }
        rules.push({ dayOfWeek: day.day, startMinute, endMinute, slotMinutes });
      }
    }
    if (rules.length === 0) {
      push("Turn on at least one working day.", "err");
      return;
    }
    setPending(true);
    try {
      await api(endpoint, { method: "POST", body: JSON.stringify({ rules }) });
      push("Availability saved.");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save availability.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={(event) => void save(event)}>
      {start.suggested ? <p className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-4 py-3 text-sm text-[var(--info)]">Weekday hours are only a starting suggestion. Nothing is bookable until you save.</p> : null}
      <label className="grid max-w-xs gap-1 text-sm font-semibold">
        Consultation length
        <select value={slotMinutes} onChange={(event) => setSlotMinutes(Number(event.target.value))}>
          {[15, 20, 30, 45, 60].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
        </select>
      </label>
      <div className="grid gap-3">
        {days.map((day) => (
          <article key={day.day} className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold text-[var(--navy)]">{DAYS.find(([value]) => value === day.day)?.[1]}</h3>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="h-4 w-4" checked={day.enabled} onChange={(event) => updateDay(day.day, { enabled: event.target.checked })} />
                Working day
              </label>
            </div>
            {day.enabled ? (
              <div className="mt-3 grid gap-3">
                {day.intervals.map((interval, index) => (
                  <div key={`${day.day}-${index}`} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <label className="grid gap-1 text-sm">Start<input type="time" value={interval.start} onChange={(event) => updateDay(day.day, { intervals: day.intervals.map((item, itemIndex) => itemIndex === index ? { ...item, start: event.target.value } : item) })} /></label>
                    <label className="grid gap-1 text-sm">End<input type="time" value={interval.end} onChange={(event) => updateDay(day.day, { intervals: day.intervals.map((item, itemIndex) => itemIndex === index ? { ...item, end: event.target.value } : item) })} /></label>
                    <button className="btn-secondary" type="button" onClick={() => updateDay(day.day, { intervals: day.intervals.length === 1 ? day.intervals : day.intervals.filter((_, itemIndex) => itemIndex !== index) })}>Remove</button>
                  </div>
                ))}
                <button className="btn-secondary w-fit" type="button" onClick={() => updateDay(day.day, { intervals: [...day.intervals, { start: "14:00", end: "18:00" }] })}>Add interval</button>
              </div>
            ) : <p className="mt-2 text-sm text-muted">Closed. Members will not see slots on this day.</p>}
          </article>
        ))}
      </div>
      <p className="text-sm text-muted">A gap between intervals is an unpaid break. The booking service uses these weekly windows and does not store separate holiday dates.</p>
      <button className="bg-brand w-fit" disabled={pending} type="submit">{pending ? "Saving…" : "Save weekly availability"}</button>
    </form>
  );
}
