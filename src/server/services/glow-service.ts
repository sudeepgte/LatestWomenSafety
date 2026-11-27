import { AppError } from "@/lib/errors";
import { generateSlots } from "@/lib/slots";
import { pageMeta, pageParams } from "@/lib/pagination";
import { prisma } from "@/server/database/prisma";
import { busyRanges, createReservedBooking, requireMember } from "@/server/services/booking-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";
import type { salonProfileSchema } from "@/validations/profiles";
import type { z } from "zod";

type Hours = { day: number; open: number; close: number }[];

const approved = {
  owner: { status: "ACTIVE" as const, verificationRequests: { some: { module: "GLOW_SPACE" as const, status: "APPROVED" as const } } },
};

export async function listSalons(search: URLSearchParams) {
  const paging = pageParams(search.get("page"));
  const q = search.get("q")?.trim();
  const category = search.get("category");
  const where = {
    ...approved,
    ...(search.get("city") ? { city: { contains: search.get("city")!, mode: "insensitive" as const } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { city: { contains: q, mode: "insensitive" as const } }] } : {}),
    ...(category ? { services: { some: { category: { equals: category, mode: "insensitive" as const }, active: true } } } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.salon.count({ where }),
    prisma.salon.findMany({
      where,
      include: { owner: { select: { isDemo: true } }, services: { where: { active: true }, take: 4 } },
      skip: paging.skip,
      take: paging.take,
    }),
  ]);
  return { items, ...pageMeta(total, paging.page, paging.pageSize) };
}

export async function listStylists(search: URLSearchParams) {
  return prisma.stylist.findMany({
    where: { active: true, salon: approved, ...(search.get("q") ? { name: { contains: search.get("q")!, mode: "insensitive" } } : {}) },
    include: { salon: { select: { id: true, name: true, city: true } } },
    take: 24,
  });
}

export async function getSalon(id: string) {
  const salon = await prisma.salon.findFirst({
    where: { id, ...approved },
    include: {
      owner: { select: { isDemo: true, name: true } },
      stylists: { where: { active: true } },
      services: { where: { active: true }, include: { stylist: true } },
      offers: { where: { active: true } },
      packages: { where: { active: true } },
    },
  });
  if (!salon) throw new AppError("Salon not found.", 404, "NOT_FOUND");
  return salon;
}

export async function salonSlots(salonId: string, serviceId: string, stylistId?: string) {
  const salon = await getSalon(salonId);
  const service = salon.services.find((item) => item.id === serviceId);
  if (!service) throw new AppError("Service not found.", 404, "NOT_FOUND");
  const stylist = stylistId ? salon.stylists.find((item) => item.id === stylistId) : service.stylist;
  const resourceId = stylist?.id || service.id;
  const providerId = salon.ownerId;
  const hours = (salon.hours as Hours) || [];
  const rules = hours.map((hour) => ({
    dayOfWeek: hour.day,
    startMinute: hour.open,
    endMinute: Math.max(hour.open, hour.close - service.durationMin - service.bufferMin),
    slotMinutes: 15,
  }));
  const busy = await busyRanges(providerId, resourceId);
  const slots = generateSlots({
    rules,
    from: new Date(),
    busy: busy.map((item) => ({ start: item.startsAt, end: item.endsAt })),
  });
  return slots.map((slot) => ({
    start: slot.start,
    end: new Date(slot.start.getTime() + (service.durationMin + service.bufferMin) * 60 * 1000),
  }));
}

export async function bookSalon(input: {
  member: { id: string; role: string; status: string };
  salonId: string;
  serviceId: string;
  stylistId?: string;
  startsAt: string;
  idempotencyKey?: string;
}) {
  requireMember(input.member);
  const salon = await getSalon(input.salonId);
  const service = salon.services.find((item) => item.id === input.serviceId);
  if (!service) throw new AppError("Service not found.", 404, "NOT_FOUND");
  const slots = await salonSlots(salon.id, service.id, input.stylistId);
  const start = new Date(input.startsAt);
  const match = slots.find((slot) => slot.start.toISOString() === start.toISOString());
  if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
  const offer = salon.offers.find((item) => item.active) ;
  const discount = offer ? Math.floor((service.priceMinor * offer.percentOff) / 100) : 0;
  const stylist = input.stylistId ? salon.stylists.find((item) => item.id === input.stylistId) : service.stylist;
  return createReservedBooking({
    module: "GLOW_SPACE",
    memberId: input.member.id,
    providerId: salon.ownerId,
    resourceType: "SALON_SERVICE",
    resourceId: stylist?.id || service.id,
    startsAt: match.start,
    endsAt: match.end,
    amountMinor: Math.max(0, service.priceMinor - discount),
    mode: service.mode,
    idempotencyKey: input.idempotencyKey,
    notes: service.name,
  });
}

export async function saveSalonProfile(ownerId: string, input: z.infer<typeof salonProfileSchema>) {
  const hours: Hours = [1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 10 * 60, close: 19 * 60 }));
  const data = { ...input, hours };
  const salon = await prisma.salon.upsert({
    where: { ownerId },
    create: { ownerId, ...data },
    update: data,
  });
  await ensureDraft(ownerId, "GLOW_SPACE");
  return salon;
}

export async function upsertService(ownerId: string, input: {
  id?: string;
  name: string;
  category: string;
  description: string;
  durationMin: number;
  bufferMin: number;
  price: string;
  mode: string;
  stylistId?: string;
  active?: boolean;
}) {
  const salon = await prisma.salon.findUnique({ where: { ownerId } });
  if (!salon) throw new AppError("Complete the salon profile first.", 400, "INCOMPLETE");
  const data = {
    name: input.name,
    category: input.category,
    description: input.description,
    durationMin: input.durationMin,
    bufferMin: input.bufferMin,
    priceMinor: parseFee(input.price),
    mode: input.mode,
    stylistId: input.stylistId || null,
    active: input.active ?? true,
  };
  if (input.id) {
    const existing = await prisma.salonService.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Service not found.", 404, "NOT_FOUND");
    return prisma.salonService.update({ where: { id: existing.id }, data });
  }
  return prisma.salonService.create({ data: { ...data, salonId: salon.id } });
}

export async function upsertStylist(ownerId: string, input: {
  id?: string;
  name: string;
  phone?: string;
  email?: string;
  specialization: string;
  experienceYears: number;
  bio: string;
}) {
  const salon = await prisma.salon.findUnique({ where: { ownerId } });
  if (!salon) throw new AppError("Complete the salon profile first.", 400, "INCOMPLETE");
  if (input.id) {
    const existing = await prisma.stylist.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Stylist not found.", 404, "NOT_FOUND");
    return prisma.stylist.update({ where: { id: existing.id }, data: input });
  }
  return prisma.stylist.create({ data: { ...input, salonId: salon.id } });
}

export async function upsertOffer(ownerId: string, input: { title: string; percentOff: number }) {
  const salon = await prisma.salon.findUnique({ where: { ownerId } });
  if (!salon) throw new AppError("Complete the salon profile first.", 400, "INCOMPLETE");
  if (input.percentOff < 1 || input.percentOff > 80) throw new AppError("Discount must be between 1 and 80 percent.", 400, "INVALID_AMOUNT");
  return prisma.salonOffer.create({ data: { salonId: salon.id, title: input.title, percentOff: input.percentOff } });
}
