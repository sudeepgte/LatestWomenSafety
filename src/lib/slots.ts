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
}): TimeRange[] {
  const days = input.days ?? 14;
  const now = input.now ?? new Date();
  const lead = input.leadMinutes ?? 30;
  const busy = input.busy ?? [];
  const earliest = now.getTime() + lead * 60 * 1000;
  const slots: TimeRange[] = [];

  for (const day of eachLocalDay(input.from, days)) {
    for (const rule of input.rules) {
      if (rule.dayOfWeek !== day.dayOfWeek) continue;
      if (rule.slotMinutes < 5 || rule.endMinute <= rule.startMinute) continue;
      for (
        let minute = rule.startMinute;
        minute + rule.slotMinutes <= rule.endMinute;
        minute += rule.slotMinutes
      ) {
        const start = fromLocal(day.year, day.month, day.day, minute);
        const end = new Date(start.getTime() + rule.slotMinutes * 60 * 1000);
        const slot = { start, end };
        if (start.getTime() < earliest) continue;
        if (busy.some((range) => rangesOverlap(slot, range))) continue;
        slots.push(slot);
      }
    }
  }

  return slots;
}
