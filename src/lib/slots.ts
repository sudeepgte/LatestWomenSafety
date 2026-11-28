import { eachLocalDay, fromLocal } from "@/lib/time";

export type AvailabilityRuleInput = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  slotMinutes: number;
};

export type TimeRange = { start: Date; end: Date };

export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.start.getTime() < b.end.getTime() && a.end.getTime() > b.start.getTime();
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
}): TimeRange[] {
  const days = input.days ?? 14;
  const now = input.now ?? new Date();
  const lead = input.leadMinutes ?? 30;
  const buffer = Math.max(0, input.bufferMinutes ?? 0);
  const busy = input.busy ?? [];
  const earliest = now.getTime() + lead * 60 * 1000;
  const slots: TimeRange[] = [];
  const seenStarts = new Set<number>();

  for (const day of eachLocalDay(input.from, days)) {
    for (const rule of input.rules) {
      if (rule.dayOfWeek !== day.dayOfWeek) continue;
      if (rule.slotMinutes < 5 || rule.endMinute <= rule.startMinute) continue;
      const step = rule.slotMinutes + buffer;
      for (
        let minute = rule.startMinute;
        minute + rule.slotMinutes <= rule.endMinute;
        minute += step
      ) {
        const slotEndMinute = minute + rule.slotMinutes;
        if (
          input.breakRange &&
          input.breakRange.startMinute < input.breakRange.endMinute &&
          minute < input.breakRange.endMinute &&
          slotEndMinute > input.breakRange.startMinute
        ) {
          continue;
        }
        const start = fromLocal(day.year, day.month, day.day, minute);
        const end = new Date(start.getTime() + rule.slotMinutes * 60 * 1000);
        const slot = { start, end };
        if (start.getTime() < earliest) continue;
        if (seenStarts.has(start.getTime())) continue;
        if (busy.some((range) => rangesOverlap(slot, range))) continue;
        seenStarts.add(start.getTime());
        slots.push(slot);
      }
    }
  }

  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}
