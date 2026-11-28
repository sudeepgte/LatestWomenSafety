export const BOOKING_STATUSES = [
  "PENDING",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "RESCHEDULED",
  "NO_SHOW",
  "REFUNDED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ["CONFIRMED", "PENDING_PAYMENT", "REJECTED", "CANCELLED"],
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "COMPLETED", "CANCELLED", "RESCHEDULED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  COMPLETED: [],
  CANCELLED: ["REFUNDED"],
  REJECTED: [],
  RESCHEDULED: [],
  NO_SHOW: [],
  REFUNDED: [],
};

export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = [
  "PENDING",
  "PENDING_PAYMENT",
  "CONFIRMED",
  "IN_PROGRESS",
];

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Cannot change a booking from ${from} to ${to}.`);
  }
}

export function cancellationDecision(startsAt: Date, now: Date, windowHours: number): {
  allowed: boolean;
  refundEligible: boolean;
} {
  if (startsAt.getTime() <= now.getTime()) {
    return { allowed: false, refundEligible: false };
  }
  const refundEligible = startsAt.getTime() - now.getTime() >= windowHours * 60 * 60 * 1000;
  return { allowed: true, refundEligible };
}

export function remainingCapacity(sold: number, quantity: number, capacity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0 && sold + quantity <= capacity;
}
