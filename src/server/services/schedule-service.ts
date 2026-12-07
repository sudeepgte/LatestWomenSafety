import type { ModuleKey } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { generateSlots, type AvailabilityRuleInput } from "@/lib/slots";
import { rupeesToPaise } from "@/lib/money";
import { prisma } from "@/server/database/prisma";
import { busyRanges, createReservedBooking, requireMember } from "@/server/services/booking-service";
import { assertApproved } from "@/server/services/verification-service";

export async function replaceAvailability(ownerId: string, resourceId: string, rules: AvailabilityRuleInput[]) {
  await prisma.$transaction(async (tx) => {
    await tx.availabilityRule.deleteMany({ where: { ownerId, resourceId } });
    await tx.availabilityRule.createMany({
      data: rules.map((rule) => ({ ...rule, ownerId, resourceId })),
    });
  });
}

export async function openSlots(
  providerId: string,
  resourceId: string,
  slotMinutes?: number,
  options?: {
    bufferMinutes?: number;
    breakRange?: { startMinute: number; endMinute: number } | null;
    blockedDates?: Iterable<string>;
    limit?: number;
  },
) {
  const rules = await prisma.availabilityRule.findMany({ where: { ownerId: providerId, resourceId } });
  const busy = await busyRanges(providerId, resourceId);
  const generated = generateSlots({
    rules: rules.map((rule) => ({ ...rule, slotMinutes: slotMinutes ?? rule.slotMinutes })),
    from: new Date(),
    busy: busy.map((item) => ({ start: item.startsAt, end: item.endsAt })),
    bufferMinutes: options?.bufferMinutes,
    breakRange: options?.breakRange,
    blockedDates: options?.blockedDates,
  });
  return generated.slice(0, options?.limit ?? 200);
}

export async function bookFixedSlot(input: {
  module: ModuleKey;
  member: { id: string; role: string; status: string };
  providerId: string;
  resourceId: string;
  resourceType: string;
  startsAt: string;
  amountMinor: number;
  mode: string;
  durationMinutes: number;
  idempotencyKey?: string;
  meetingLink?: string;
  slotOptions?: {
    bufferMinutes?: number;
    breakRange?: { startMinute: number; endMinute: number } | null;
    blockedDates?: Iterable<string>;
    limit?: number;
  };
}) {
  requireMember(input.member);
  await assertApproved(input.providerId, input.module);
  const slots = await openSlots(input.providerId, input.resourceId, input.durationMinutes, input.slotOptions);
  const start = new Date(input.startsAt);
  const match = slots.find((slot) => slot.start.toISOString() === start.toISOString());
  if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
  if (input.amountMinor < 0) throw new AppError("The fee could not be calculated.", 400, "INVALID_AMOUNT");
  return createReservedBooking({
    module: input.module,
    memberId: input.member.id,
    providerId: input.providerId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    startsAt: match.start,
    endsAt: new Date(match.start.getTime() + input.durationMinutes * 60 * 1000),
    amountMinor: input.amountMinor,
    mode: input.mode,
    idempotencyKey: input.idempotencyKey,
    meetingLink: input.meetingLink,
    bufferMinutes: input.slotOptions?.bufferMinutes,
  });
}

export function feeFromMode(modes: string, mode: string, inPerson: number, online: number) {
  if (mode === "ONLINE" && (modes === "ONLINE" || modes === "BOTH")) return online;
  if (mode === "IN_PERSON" && (modes === "IN_PERSON" || modes === "BOTH")) return inPerson;
  throw new AppError("That consultation mode is not offered.", 400, "INVALID_MODE");
}

export function parseFee(value: string) {
  try {
    return rupeesToPaise(value);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "Enter a valid amount.", 400, "INVALID_AMOUNT");
  }
}
