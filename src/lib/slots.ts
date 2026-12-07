import { eachLocalDay, fromLocal, localDateParts } from "@/lib/time";

export type AvailabilityRuleInput = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  slotMinutes: number;
};

export type TimeRange = { start: Date; end: Date };

export type PreviewSlot = {
  startMinute: number;
  endMinute: number;
  label: string;
};

export function formatMinutes12h(minute: number): string {
  const h24 = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function localDateKey(date: Date): string {
  const p = localDateParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function rangesOverlap(a: TimeRange, b: TimeRange, bufferMinutes = 0): boolean {
  const bufferMs = Math.max(0, bufferMinutes) * 60 * 1000;
  return (
    a.start.getTime() < b.end.getTime() + bufferMs &&
    a.end.getTime() + bufferMs > b.start.getTime()
  );
}

/**
 * Single source of truth for generating appointment slots within a single day's
 * working intervals, respecting appointment duration, buffer time, and break range.
 */
export function generateDayPreviewSlots(input: {
  intervals: Array<{ startMinute: number; endMinute: number }>;
  durationMinutes: number;
  bufferMinutes?: number;
  breakRange?: { startMinute: number; endMinute: number } | null;
}): PreviewSlot[] {
  const duration = input.durationMinutes;
  if (!Number.isFinite(duration) || duration < 5) return [];
  const buffer = Math.max(0, input.bufferMinutes ?? 0);
  const step = duration + buffer;
  const results: PreviewSlot[] = [];
  const seenStarts = new Set<number>();

  const sortedIntervals = [...input.intervals].sort((a, b) => a.startMinute - b.startMinute);

  for (const interval of sortedIntervals) {
    if (interval.endMinute <= interval.startMinute) continue;
    for (
      let minute = interval.startMinute;
      minute + duration <= interval.endMinute;
      minute += step
    ) {
      const slotEndMinute = minute + duration;
      if (
        input.breakRange &&
        input.breakRange.startMinute < input.breakRange.endMinute &&
        minute < input.breakRange.endMinute &&
        slotEndMinute > input.breakRange.startMinute
      ) {
        continue;
      }
      if (seenStarts.has(minute)) continue;
      seenStarts.add(minute);
      results.push({
        startMinute: minute,
        endMinute: slotEndMinute,
        label: `${formatMinutes12h(minute)} – ${formatMinutes12h(slotEndMinute)}`,
      });
    }
  }

  return results.sort((a, b) => a.startMinute - b.startMinute);
}

export function generateSlots(input: {
  rules: AvailabilityRuleInput[];
  from: Date;
  days?: number;
  busy?: TimeRange[];
  now?: Date;
  leadMinutes?: number;
  bufferMinutes?: number;
  breakRange?: { startMinute: number; endMinute: number } | null;
  blockedDates?: Iterable<string>;
}): TimeRange[] {
  const days = input.days ?? 14;
  const now = input.now ?? new Date();
  const lead = input.leadMinutes ?? 30;
  const buffer = Math.max(0, input.bufferMinutes ?? 0);
  const busy = input.busy ?? [];
  const blocked = input.blockedDates ? new Set(input.blockedDates) : null;
  const earliest = now.getTime() + lead * 60 * 1000;
  const slots: TimeRange[] = [];
  const seenStarts = new Set<number>();

  for (const day of eachLocalDay(input.from, days)) {
    const dayIso = `${day.year}-${String(day.month).padStart(2, "0")}-${String(day.day).padStart(2, "0")}`;
    if (blocked && blocked.has(dayIso)) continue;

    const dayRules = input.rules.filter(
      (rule) => rule.dayOfWeek === day.dayOfWeek && rule.slotMinutes >= 5 && rule.endMinute > rule.startMinute,
    );
    if (dayRules.length === 0) continue;

    const duration = dayRules[0].slotMinutes;
    const daySlots = generateDayPreviewSlots({
      intervals: dayRules.map((r) => ({ startMinute: r.startMinute, endMinute: r.endMinute })),
      durationMinutes: duration,
      bufferMinutes: buffer,
      breakRange: input.breakRange,
    });

    for (const item of daySlots) {
      const start = fromLocal(day.year, day.month, day.day, item.startMinute);
      const end = new Date(start.getTime() + duration * 60 * 1000);
      const slot = { start, end };
      if (start.getTime() < earliest) continue;
      if (seenStarts.has(start.getTime())) continue;
      if (busy.some((range) => rangesOverlap(slot, range, buffer))) continue;
      seenStarts.add(start.getTime());
      slots.push(slot);
    }
  }

  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}
