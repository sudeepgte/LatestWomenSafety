/** Paths the Flutter app still calls that are outside the approved mobile release. */
const DEFERRED_ROOTS = new Set([
  "sos",
  "buddy",
  "journey",
  "reminders",
  "videos",
  "wallet",
  "creator-hub",
  "financial-literacy",
  "job-bookings",
  "danger-points",
]);

export function isMobileClient(request: Request) {
  return (request.headers.get("x-fdf-client") || "").toLowerCase() === "mobile";
}

export function isDeferredMobilePath(path: string[]) {
  const [root, second] = path;
  if (!root) return false;
  if (DEFERRED_ROOTS.has(root)) return true;
  if (root === "marketplace" && (second === "jobs" || second === "workers")) return true;
  if (root === "investor" && (second === "invest" || second === "subscribe" || second === "withdraw")) return false;
  return false;
}

export function deferredMessage(path: string[]) {
  const root = path[0] || "";
  if (root === "sos" || root === "journey" || root === "buddy" || root === "danger-points") {
    return "Emergency safety tools are preserved in the app but are not active in this release. If you are in danger, use your phone's emergency dialer.";
  }
  if (root === "investor" && (path[1] === "subscribe" || path.includes("create-order") || path.includes("verify-payment") || path.includes("withdraw"))) {
    return "Live investments, withdrawals, and direct investor payments are not enabled. Use Express Interest so an administrator can review it.";
  }
  return "This feature is outside the current Fight D Fear mobile release.";
}

export function parseLocalAppointment(raw: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(raw.trim());
  if (!match) {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  }
  return new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00+05:30`);
}

export function nearestSlot<T extends { start: Date }>(slots: T[], target: Date) {
  return slots.find((slot) => Math.abs(slot.start.getTime() - target.getTime()) < 90_000) || null;
}

const WEEKDAY = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export function weekdayName(dayOfWeek: number) {
  return WEEKDAY[dayOfWeek] || "MONDAY";
}

export function minutesToClock(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function rupeesFromMinor(minor: number | null | undefined) {
  return Math.round(Number(minor || 0)) / 100;
}
