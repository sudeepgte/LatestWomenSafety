export const PLATFORM_OFFSET_MINUTES = 330;

export type LocalParts = {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  minute: number;
};

export function localDateParts(date: Date, offset = PLATFORM_OFFSET_MINUTES): LocalParts {
  const shifted = new Date(date.getTime() + offset * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
    minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

export function fromLocal(
  year: number,
  month: number,
  day: number,
  minute: number,
  offset = PLATFORM_OFFSET_MINUTES,
): Date {
  return new Date(Date.UTC(year, month - 1, day, 0, minute) - offset * 60 * 1000);
}

export function eachLocalDay(from: Date, days: number, offset = PLATFORM_OFFSET_MINUTES): LocalParts[] {
  const first = localDateParts(from, offset);
  const noon = fromLocal(first.year, first.month, first.day, 12 * 60, offset);
  return Array.from({ length: days }, (_, index) =>
    localDateParts(new Date(noon.getTime() + index * 24 * 60 * 60 * 1000), offset),
  );
}

export function formatWhen(date: Date | string | number | null | undefined, timeZone = "Asia/Kolkata"): string {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(d);
}

export function formatDay(date: Date, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone,
  }).format(date);
}
