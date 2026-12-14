import type { Prisma } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { pageMeta } from "@/lib/pagination";
import { generateSlots } from "@/lib/slots";
import {
  assessGlowProfile,
  maskAccountNumber,
  mergeGlowProfile,
  projectBookableHours,
  publicSpecializations,
  validateGlowSection,
  type GlowProfileData,
  type GlowSectionId,
} from "@/lib/glow-profile";
import { prisma } from "@/server/database/prisma";
import { busyRanges, createReservedBooking, requireMember } from "@/server/services/booking-service";
import { parseFee } from "@/server/services/schedule-service";
import { ensureDraft } from "@/server/services/verification-service";

type HoursRow = { day: number; open: number; close: number; breaks?: { start: number; end: number }[]; enabled?: boolean };

const approvedOwner = {
  status: "ACTIVE" as const,
  verificationRequests: { some: { module: "GLOW_SPACE" as const, status: "APPROVED" as const } },
};

function paging(search: URLSearchParams, fallback = 12) {
  const allowed = [10, 12, 25, 50, 100];
  const raw = Number(search.get("pageSize") || fallback);
  const pageSize = allowed.includes(raw) ? raw : fallback;
  const page = Math.max(1, Number.parseInt(search.get("page") || "1", 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

async function ownerSalon(ownerId: string) {
  const salon = await prisma.salon.findUnique({ where: { ownerId } });
  if (!salon) throw new AppError("Complete the Glow Space profile first.", 400, "INCOMPLETE");
  return salon;
}

async function requireApprovedProvider(ownerId: string) {
  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: ownerId, module: "GLOW_SPACE" } },
  });
  if (verification?.status !== "APPROVED") {
    throw new AppError("This action unlocks after administrator approval.", 403, "NOT_APPROVED");
  }
  return verification;
}

function mergeImageIds(imageFileIds?: string[], imageFileId?: string) {
  const list = Array.isArray(imageFileIds) ? imageFileIds.filter((id) => typeof id === "string" && id.trim().length > 0) : [];
  if (imageFileId && imageFileId.trim()) list.unshift(imageFileId.trim());
  return Array.from(new Set(list));
}

function jsonImageIds(imageFileIds: unknown, imageFileId?: string | null): string[] {
  const arr = Array.isArray(imageFileIds) ? imageFileIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0) : [];
  if (imageFileId && !arr.includes(imageFileId)) arr.unshift(imageFileId);
  return arr;
}

function profileOf(salon: { profileData: Prisma.JsonValue | null; name: string; phone: string }) {
  return mergeGlowProfile(salon.profileData, { name: salon.name, phone: salon.phone });
}

function assigneeIds(service: { stylistId: string | null; assigneeIds: Prisma.JsonValue | null }) {
  const fromJson = Array.isArray(service.assigneeIds) ? service.assigneeIds.filter((item): item is string => typeof item === "string") : [];
  return [...new Set([...(service.stylistId ? [service.stylistId] : []), ...fromJson])];
}

export async function glowGate(userId: string) {
  const [user, verification, salon] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true, status: true, role: true } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId, module: "GLOW_SPACE" } } }),
    prisma.salon.findUnique({ where: { ownerId: userId }, select: { name: true, providerType: true, profileData: true } }),
  ]);
  if (!user || user.role !== "SALON_OWNER") throw new AppError("Glow Space provider access is required.", 403, "FORBIDDEN");
  const status = verification?.status || "DRAFT";
  const href =
    user.status === "SUSPENDED" || status === "SUSPENDED" || status === "REJECTED"
      ? "/salons/verification-status"
      : status === "PENDING_REVIEW"
        ? "/salons/verification-status"
        : status === "APPROVED" && user.status === "ACTIVE"
          ? "/salons/dashboard"
          : "/salons/profile-completion";
  const profile = mergeGlowProfile(salon?.profileData, { name: user.name, phone: user.phone || "" });
  return {
    href,
    status,
    name: user.name,
    email: user.email,
    phone: user.phone,
    salonName: salon?.name || profile.identity.businessName || null,
    providerType: salon?.providerType || profile.identity.providerType,
    reviewNote: verification?.reviewNote || null,
  };
}

export async function listSalons(search: URLSearchParams) {
  const page = paging(search, 12);
  const q = search.get("q")?.trim();
  const category = search.get("category")?.trim();
  const city = search.get("city")?.trim();
  const providerType = search.get("providerType")?.trim();
  const mode = search.get("mode")?.trim();
  const minPrice = Number(search.get("minPrice") || "");
  const maxPrice = Number(search.get("maxPrice") || "");
  const minExperience = Number(search.get("experience") || "");
  const minRating = Number(search.get("rating") || "");
  const sort = search.get("sort") || "newest";
  const where: Prisma.SalonWhereInput = {
    owner: approvedOwner,
    ...(providerType === "SALON" || providerType === "INDEPENDENT" ? { providerType } : {}),
    ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
    ...(Number.isFinite(minExperience) && minExperience > 0 ? { experienceYears: { gte: minExperience } } : {}),
    ...(search.get("available") === "1" ? { acceptingBookings: true } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
            { primarySpecialization: { contains: q, mode: "insensitive" } },
            { services: { some: { name: { contains: q, mode: "insensitive" }, active: true } } },
            { stylists: { some: { name: { contains: q, mode: "insensitive" }, active: true } } },
          ],
        }
      : {}),
    ...(category
      ? {
          OR: [
            { services: { some: { category: { equals: category, mode: "insensitive" }, active: true } } },
            { primarySpecialization: { equals: category, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(mode ? { services: { some: { mode, active: true } } } : {}),
    ...((Number.isFinite(minPrice) && minPrice > 0) || (Number.isFinite(maxPrice) && maxPrice > 0)
      ? {
          services: {
            some: {
              active: true,
              priceMinor: {
                ...(Number.isFinite(minPrice) && minPrice > 0 ? { gte: Math.round(minPrice * 100) } : {}),
                ...(Number.isFinite(maxPrice) && maxPrice > 0 ? { lte: Math.round(maxPrice * 100) } : {}),
              },
            },
          },
        }
      : {}),
  };
  const [total, rows] = await prisma.$transaction([
    prisma.salon.count({ where }),
    prisma.salon.findMany({
      where,
      include: {
        owner: { select: { id: true, isDemo: true, name: true } },
        services: { where: { active: true }, orderBy: { priceMinor: "asc" } },
        packages: { where: { active: true } },
        offers: { where: { active: true } },
        gallery: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 6 },
      },
      orderBy: sort === "experience" ? { experienceYears: "desc" } : sort === "price" ? { name: "asc" } : { name: "asc" },
      skip: page.skip,
      take: page.take,
    }),
  ]);
  const ownerIds = rows.map((row) => row.ownerId);
  const ratingRows = ownerIds.length
    ? await prisma.review.groupBy({
        by: ["subjectUserId"],
        where: { module: "GLOW_SPACE", subjectUserId: { in: ownerIds } },
        _avg: { rating: true },
        _count: { _all: true },
      })
    : [];
  const ratingMap = new Map(ratingRows.map((row) => [row.subjectUserId, { average: row._avg.rating || 0, count: row._count._all }]));
  let items = rows.map((salon) => {
    const rating = ratingMap.get(salon.ownerId) || { average: 0, count: 0 };
    const starting = salon.services[0]?.priceMinor ?? null;
    const profile = profileOf(salon);
    const coverFileId = salon.coverFileId || salon.gallery.find((image) => image.isCover)?.fileId || salon.gallery[0]?.fileId || null;
    const carouselImages = Array.from(
      new Set([
        ...(coverFileId ? [coverFileId] : []),
        ...salon.services.flatMap((s) => jsonImageIds(s.imageFileIds, s.imageFileId)),
        ...salon.packages.flatMap((p) => jsonImageIds(p.imageFileIds, p.imageFileId)),
        ...salon.offers.flatMap((o) => jsonImageIds(o.imageFileIds, o.imageFileId)),
        ...salon.gallery.map((g) => g.fileId),
      ].filter(Boolean)),
    );
    return {
      id: salon.id,
      name: salon.name,
      city: salon.city,
      providerType: salon.providerType,
      isDemo: salon.isDemo || salon.owner.isDemo,
      acceptingBookings: salon.acceptingBookings,
      experienceYears: salon.experienceYears,
      primarySpecialization: salon.primarySpecialization || profile.credentials.primary || salon.services[0]?.category || "",
      specializations: publicSpecializations(profile).slice(0, 3),
      modes: [...new Set(salon.services.map((service) => service.mode))],
      startingPriceMinor: starting,
      coverFileId,
      carouselImages,
      servicesCount: salon.services.length,
      packagesCount: salon.packages.length,
      offersCount: salon.offers.filter((o) => offerIsLive(o)).length,
      photoFileId: salon.photoFileId,
      logoFileId: salon.logoFileId,
      ratingAverage: rating.count ? Math.round(rating.average * 10) / 10 : null,
      ratingCount: rating.count,
      womenOnly: salon.womenOnly,
    };
  });
  if (Number.isFinite(minRating) && minRating > 0) {
    items = items.filter((item) => (item.ratingAverage || 0) >= minRating);
  }
  if (sort === "rating") items.sort((a, b) => (b.ratingAverage || 0) - (a.ratingAverage || 0));
  if (sort === "price") items.sort((a, b) => (a.startingPriceMinor ?? Number.MAX_SAFE_INTEGER) - (b.startingPriceMinor ?? Number.MAX_SAFE_INTEGER));
  return { items, ...pageMeta(minRating > 0 ? items.length : total, page.page, page.pageSize), total: minRating > 0 ? items.length : total };
}

export async function listGlowMarketplace(search: URLSearchParams) {
  const providerType = search.get("providerType") === "INDEPENDENT" ? "INDEPENDENT" : "SALON";
  const scopedSearch = new URLSearchParams(search);
  scopedSearch.set("providerType", providerType);
  const salons = await listSalons(scopedSearch);

  const q = search.get("q")?.trim();
  const category = search.get("category")?.trim();
  const city = search.get("city")?.trim();
  const mode = search.get("mode")?.trim();
  const salonWhere: Prisma.SalonWhereInput = {
    owner: approvedOwner,
    providerType,
    ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
  };

  const [services, packages, offers] = await Promise.all([
    prisma.salonService.findMany({
      where: {
        active: true,
        salon: salonWhere,
        ...(category ? { category: { equals: category, mode: "insensitive" } } : {}),
        ...(mode ? { mode } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { category: { contains: q, mode: "insensitive" } },
                { salon: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { salon: { select: { id: true, name: true, city: true, acceptingBookings: true } } },
      orderBy: { priceMinor: "asc" },
      take: 60,
    }),
    prisma.salonPackage.findMany({
      where: {
        active: true,
        salon: salonWhere,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { salon: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { salon: { select: { id: true, name: true, city: true, acceptingBookings: true } } },
      orderBy: { priceMinor: "asc" },
      take: 40,
    }),
    prisma.salonOffer.findMany({
      where: {
        active: true,
        salon: salonWhere,
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { salon: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: { salon: { select: { id: true, name: true, city: true, acceptingBookings: true } } },
      orderBy: { percentOff: "desc" },
      take: 40,
    }),
  ]);

  const now = Date.now();
  return {
    providerType,
    salons,
    services: services.map((s) => ({
      ...s,
      images: jsonImageIds(s.imageFileIds, s.imageFileId),
    })),
    packages: packages
      .filter((p) => p.validityDays > 0)
      .map((p) => ({
        ...p,
        images: jsonImageIds(p.imageFileIds, p.imageFileId),
      })),
    offers: offers.map((o) => {
      const upcoming = Boolean(o.startsAt && o.startsAt.getTime() > now);
      const expired = Boolean(o.endsAt && o.endsAt.getTime() < now);
      const maxed = o.usageLimit != null && o.usedCount >= o.usageLimit;
      const isClosed = expired || maxed || !o.active;
      return {
        ...o,
        images: jsonImageIds(o.imageFileIds, o.imageFileId),
        isLive: offerIsLive(o),
        isClosed,
        isUpcoming: upcoming && !isClosed,
      };
    }),
  };
}

export async function listStylists(search: URLSearchParams) {
  const q = search.get("q")?.trim();
  return prisma.stylist.findMany({
    where: {
      active: true,
      salon: { owner: approvedOwner },
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    include: { salon: { select: { id: true, name: true, city: true, providerType: true } } },
    take: 24,
  });
}

export async function getSalon(id: string) {
  const salon = await prisma.salon.findFirst({
    where: { id, owner: approvedOwner },
    include: {
      owner: { select: { id: true, isDemo: true, name: true } },
      stylists: { where: { active: true } },
      services: { where: { active: true }, include: { stylist: true }, orderBy: { priceMinor: "asc" } },
      offers: { where: { active: true } },
      packages: { where: { active: true } },
      gallery: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }] },
      blockedDates: { orderBy: { date: "asc" } },
    },
  });
  if (!salon) throw new AppError("Salon not found.", 404, "NOT_FOUND");
  const rating = await prisma.review.aggregate({
    where: { module: "GLOW_SPACE", subjectUserId: salon.ownerId },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const reviews = await prisma.review.findMany({
    where: { module: "GLOW_SPACE", subjectUserId: salon.ownerId },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
  const profile = profileOf(salon);
  const liveOffers = salon.offers.filter((offer) => offerIsLive(offer));
  return {
    ...salon,
    profile,
    specializations: publicSpecializations(profile),
    liveOffers,
    ratingAverage: rating._count._all ? Math.round((rating._avg.rating || 0) * 10) / 10 : null,
    ratingCount: rating._count._all,
    reviews: reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      author: review.author.name.split(" ")[0],
      reply: review.doctorReply,
    })),
  };
}

function offerIsLive(offer: { active: boolean; startsAt: Date | null; endsAt: Date | null; usageLimit: number | null; usedCount: number }) {
  const now = Date.now();
  if (!offer.active) return false;
  if (offer.startsAt && offer.startsAt.getTime() > now) return false;
  if (offer.endsAt && offer.endsAt.getTime() < now) return false;
  if (offer.usageLimit != null && offer.usedCount >= offer.usageLimit) return false;
  return true;
}

function bestDiscount(priceMinor: number, offers: Array<{ id: string; active: boolean; startsAt: Date | null; endsAt: Date | null; usageLimit: number | null; usedCount: number; percentOff: number; discountKind: string; discountMinor: number; minOrderMinor: number | null; serviceIds: Prisma.JsonValue | null; title: string }>, serviceId: string) {
  let best = { discount: 0, offerId: null as string | null, title: null as string | null };
  for (const offer of offers) {
    if (!offerIsLive(offer)) continue;
    if (offer.minOrderMinor && priceMinor < offer.minOrderMinor) continue;
    const ids = Array.isArray(offer.serviceIds) ? offer.serviceIds.filter((item): item is string => typeof item === "string") : [];
    if (ids.length && !ids.includes(serviceId)) continue;
    const discount = offer.discountKind === "FIXED"
      ? Math.min(priceMinor, offer.discountMinor)
      : Math.floor((priceMinor * Math.min(80, Math.max(0, offer.percentOff))) / 100);
    if (discount > best.discount) best = { discount, offerId: offer.id, title: offer.title };
  }
  return best;
}

function rulesFromHours(hours: HoursRow[], durationMin: number, bufferMin: number) {
  return hours
    .filter((hour) => hour.enabled !== false)
    .map((hour) => ({
      dayOfWeek: hour.day,
      startMinute: hour.open,
      endMinute: hour.close,
      slotMinutes: durationMin,
      breaks: hour.breaks || [],
    }))
    .filter((rule) => rule.endMinute - rule.startMinute >= durationMin);
}

async function slotRulesFor(salonId: string, serviceId: string, stylistId?: string) {
  const salon = await prisma.salon.findFirst({
    where: { id: salonId, owner: approvedOwner },
    include: {
      services: { where: { active: true } },
      stylists: { where: { active: true } },
      blockedDates: true,
      offers: true,
    },
  });
  if (!salon) throw new AppError("Salon not found.", 404, "NOT_FOUND");
  const service = salon.services.find((item) => item.id === serviceId);
  if (!service) throw new AppError("Service not found.", 404, "NOT_FOUND");
  const profile = profileOf(salon);
  const salonHours = (Array.isArray(salon.hours) ? salon.hours : projectBookableHours(profile)) as HoursRow[];
  const blocked = new Set(salon.blockedDates.map((item) => item.date));
  const allowed = assigneeIds(service);
  let stylists = salon.stylists.filter((item) => (allowed.length ? allowed.includes(item.id) : true));
  if (stylistId && stylistId !== "ANY") {
    stylists = stylists.filter((item) => item.id === stylistId);
    if (!stylists.length && salon.providerType !== "INDEPENDENT") {
      throw new AppError("That stylist is not available for this service.", 404, "NOT_FOUND");
    }
  }
  return { salon, service, profile, salonHours, blocked, stylists };
}

export async function salonSlots(salonId: string, serviceId: string, stylistId?: string, day?: string) {
  const { salon, service, profile, salonHours, blocked, stylists } = await slotRulesFor(salonId, serviceId, stylistId);
  if (!salon.acceptingBookings) return [];
  const notice = Math.max(0, profile.hours.noticeHours || 0) * 60;
  const resources = stylists.length
    ? stylists.map((stylist) => ({ id: stylist.id, name: stylist.name, hours: stylistHours(stylist.schedule, salonHours) }))
    : [{ id: salon.id, name: salon.providerType === "INDEPENDENT" ? salon.name : "Studio", hours: salonHours }];
  const collected: { start: Date; end: Date; stylistId: string | null; stylistName: string; available: boolean }[] = [];
  for (const resource of resources) {
    const busy = await busyRanges(salon.ownerId, resource.id);
    const rules = rulesFromHours(resource.hours, service.durationMin, service.bufferMin).map((rule) => ({
      dayOfWeek: rule.dayOfWeek,
      startMinute: rule.startMinute,
      endMinute: rule.endMinute,
      slotMinutes: service.durationMin,
    }));
    const slots = generateSlots({
      rules,
      from: new Date(),
      days: 21,
      leadMinutes: notice || 30,
      bufferMinutes: service.bufferMin,
      blockedDates: blocked,
      busy: [],
    });
    for (const slot of slots) {
      if (day) {
        const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(slot.start);
        if (key !== day) continue;
      }
      const slotStart = slot.start.getTime();
      const slotEnd = slot.end.getTime() + service.bufferMin * 60_000;
      const isBusy = busy.some((item) => slotStart < item.endsAt.getTime() && slotEnd > item.startsAt.getTime());
      collected.push({
        start: slot.start,
        end: slot.end,
        stylistId: stylists.length ? resource.id : null,
        stylistName: resource.name,
        available: !isBusy,
      });
    }
  }
  const seen = new Set<string>();
  return collected
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .filter((slot) => {
      const key = `${slot.start.toISOString()}:${slot.stylistId || "studio"}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 80);
}

function stylistHours(schedule: Prisma.JsonValue | null, fallback: HoursRow[]): HoursRow[] {
  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) return fallback;
  const days = (schedule as { days?: HoursRow[] }).days;
  if (!Array.isArray(days) || !days.length) return fallback;
  return days.filter((day) => day.enabled !== false);
}

export async function bookSalon(input: {
  member: { id: string; role: string; status: string };
  salonId: string;
  serviceId: string;
  stylistId?: string;
  offerId?: string;
  startsAt: string;
  idempotencyKey?: string;
  packagePurchaseId?: string;
}) {
  requireMember(input.member);
  const slots = await salonSlots(input.salonId, input.serviceId, input.stylistId);
  const start = new Date(input.startsAt);
  const match = slots.find(
    (slot) =>
      slot.available &&
      slot.start.toISOString() === start.toISOString() &&
      (!input.stylistId || input.stylistId === "ANY" || slot.stylistId === input.stylistId),
  );
  if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
  const { salon, service } = await slotRulesFor(input.salonId, input.serviceId, match.stylistId || undefined);
  const priceMinor = service.mode === "AT_HOME" && service.homePriceMinor != null ? service.homePriceMinor : service.priceMinor;
  let amountMinor = priceMinor;
  let offerId: string | null = null;
  let discount = 0;
  if (input.packagePurchaseId) {
    await reservePackageCredit(input.packagePurchaseId, input.member.id, salon.id, service.id);
    amountMinor = 0;
  } else if (input.offerId) {
    const selectedOffer = salon.offers.find((o) => o.id === input.offerId);
    if (!selectedOffer || !offerIsLive(selectedOffer)) {
      throw new AppError("This promotional offer has closed or is no longer active.", 409, "OFFER_CLOSED");
    }
    const priced = bestDiscount(priceMinor, [selectedOffer], service.id);
    discount = priced.discount;
    offerId = priced.offerId;
    amountMinor = Math.max(0, priceMinor - discount);
  } else {
    const priced = bestDiscount(priceMinor, salon.offers, service.id);
    discount = priced.discount;
    offerId = priced.offerId;
    amountMinor = Math.max(0, priceMinor - discount);
  }
  const booking = await createReservedBooking({
    module: "GLOW_SPACE",
    memberId: input.member.id,
    providerId: salon.ownerId,
    resourceType: "SALON_SERVICE",
    resourceId: match.stylistId || salon.id,
    startsAt: match.start,
    endsAt: match.end,
    amountMinor,
    mode: service.mode,
    idempotencyKey: input.idempotencyKey,
    notes: service.name,
    bufferMinutes: service.bufferMin,
  });
  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      snapshot: {
        serviceId: service.id,
        serviceName: service.name,
        priceMinor,
        discountMinor: discount,
        offerId,
        durationMin: service.durationMin,
        mode: service.mode,
        stylistId: match.stylistId,
        stylistName: match.stylistName,
        packagePurchaseId: input.packagePurchaseId || null,
        salonName: salon.name,
      },
    },
  });
  if (offerId && amountMinor > 0) {
    await prisma.salonOffer.update({ where: { id: offerId }, data: { usedCount: { increment: 1 } } }).catch(() => undefined);
  }
  return booking;
}

async function reservePackageCredit(purchaseId: string, memberId: string, salonId: string, serviceId: string) {
  const purchase = await prisma.salonPackagePurchase.findFirst({
    where: { id: purchaseId, memberId, salonId, status: "ACTIVE" },
  });
  if (!purchase) throw new AppError("That package is not active for this studio.", 403, "FORBIDDEN");
  if (purchase.expiresAt && purchase.expiresAt.getTime() < Date.now()) {
    throw new AppError("This package has expired.", 409, "PACKAGE_EXPIRED");
  }
  const entitlements = purchase.entitlements as Record<string, { total?: number; name?: string }>;
  const row = entitlements[serviceId];
  if (!row) throw new AppError("This service is not included in the package.", 409, "NOT_INCLUDED");
  const total = Number(row.total || 0);
  const used = await prisma.salonPackageRedemption.aggregate({ where: { purchaseId, serviceId }, _sum: { quantity: true } });
  const reservedForService = await prisma.booking.count({
    where: {
      memberId,
      module: "GLOW_SPACE",
      status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
      AND: [
        { snapshot: { path: ["packagePurchaseId"], equals: purchaseId } },
        { snapshot: { path: ["serviceId"], equals: serviceId } },
      ],
    },
  });
  const remaining = total - (used._sum.quantity || 0) - reservedForService;
  if (remaining <= 0) throw new AppError("No remaining package credits for this service.", 409, "PACKAGE_EXHAUSTED");
}

export async function purchaseGlowPackage(member: { id: string; role: string; status: string }, packageId: string, idempotencyKey?: string) {
  requireMember(member);
  const pack = await prisma.salonPackage.findFirst({
    where: { id: packageId, active: true, salon: { owner: approvedOwner, acceptingBookings: true } },
    include: { salon: true },
  });
  if (!pack) throw new AppError("Package not found.", 404, "NOT_FOUND");
  if (pack.salon.ownerId === member.id) throw new AppError("You cannot purchase your own package.", 409, "SELF_BOOKING");
  const starts = new Date();
  const ends = new Date(starts.getTime() + 30 * 60 * 1000);
  const booking = await createReservedBooking({
    module: "GLOW_SPACE",
    memberId: member.id,
    providerId: pack.salon.ownerId,
    resourceType: "SALON_PACKAGE",
    resourceId: pack.id,
    startsAt: starts,
    endsAt: ends,
    amountMinor: pack.priceMinor,
    mode: "PACKAGE",
    idempotencyKey,
    notes: pack.name,
    holdSlot: false,
  });
  const included = Array.isArray(pack.included) ? pack.included : [];
  const entitlements: Record<string, { name: string; total: number }> = {};
  for (const item of included) {
    if (!item || typeof item !== "object") continue;
    const row = item as { serviceId?: string; name?: string; quantity?: number };
    if (!row.serviceId) continue;
    entitlements[row.serviceId] = { name: row.name || "Service", total: Math.max(1, Number(row.quantity) || 1) };
  }
  await prisma.salonPackagePurchase.create({
    data: {
      packageId: pack.id,
      salonId: pack.salonId,
      memberId: member.id,
      bookingId: booking.id,
      status: "PENDING_PAYMENT",
      snapshot: { name: pack.name, priceMinor: pack.priceMinor, validityDays: pack.validityDays, included, terms: pack.terms },
      entitlements,
    },
  });
  return booking;
}

export async function saveGlowProfile(ownerId: string, input: { profile: GlowProfileData; section?: GlowSectionId; isDraft?: boolean }) {
  const user = await prisma.user.findUnique({ where: { id: ownerId }, select: { name: true, phone: true, email: true } });
  const profile = mergeGlowProfile(input.profile, { name: user?.name, phone: user?.phone || "" });
  if (!input.isDraft && input.section) {
    const errors = validateGlowSection(profile, input.section);
    const first = Object.entries(errors)[0];
    if (first) throw new AppError(first[1], 400, "VALIDATION_ERROR", { field: first[0], section: input.section });
  }
  if (!input.isDraft && !input.section) {
    const assessment = assessGlowProfile(profile);
    if (!assessment.readyToSubmit) {
      throw new AppError(assessment.missing[0] || "Complete the required profile sections.", 400, "INCOMPLETE");
    }
  }
  const independent = profile.identity.providerType === "INDEPENDENT";
  const businessName = (independent ? profile.identity.ownerName : profile.identity.businessName).trim() || user?.name || "Glow Space";
  const hours = projectBookableHours(profile);
  const payout = {
    ...profile.payout,
    accountMasked: profile.payout.accountMasked.includes("•") ? profile.payout.accountMasked : maskAccountNumber(profile.payout.accountMasked),
    ifsc: profile.payout.ifsc.toUpperCase(),
  };
  const stored: GlowProfileData = { ...profile, payout };
  const data = {
    name: businessName,
    description: profile.about.about || "Glow Space professional profile",
    address: [profile.location.premises, profile.location.street, profile.location.landmark].filter(Boolean).join(", ") || "Address pending",
    city: profile.location.city || "Pending",
    phone: user?.phone || "",
    hygieneNotes: profile.about.hygiene || "Hygiene notes pending",
    hours,
    providerType: profile.identity.providerType,
    designation: profile.identity.designation,
    whatsapp: profile.identity.whatsapp || null,
    website: profile.identity.website || null,
    yearEstablished: profile.identity.yearEstablished ? Number(profile.identity.yearEstablished) : null,
    country: profile.location.country || "India",
    state: profile.location.state || null,
    district: profile.location.district || null,
    pincode: profile.location.pincode || null,
    landmark: profile.location.landmark || null,
    latitude: profile.location.latitude,
    longitude: profile.location.longitude,
    photoFileId: undefined as string | undefined,
    experienceYears: Number(profile.credentials.experienceYears || 0) || 0,
    primarySpecialization: profile.credentials.primary || publicSpecializations(profile)[0] || null,
    womenOnly: profile.preferences.womenOnly,
    profileData: stored as unknown as Prisma.InputJsonValue,
  };
  const salon = await prisma.salon.upsert({
    where: { ownerId },
    create: { ownerId, ...data, photoFileId: null },
    update: data,
  });
  await ensureDraft(ownerId, "GLOW_SPACE");
  return { salonId: salon.id, assessment: assessGlowProfile(stored), profile: stored };
}

export async function getGlowWorkspace(ownerId: string) {
  const [user, verification, salon] = await Promise.all([
    prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, email: true, phone: true, status: true } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: ownerId, module: "GLOW_SPACE" } },
      include: { documents: { include: { file: true } }, history: { orderBy: { createdAt: "desc" }, take: 12 } },
    }),
    prisma.salon.findUnique({
      where: { ownerId },
      include: {
        services: { orderBy: { name: "asc" } },
        stylists: { orderBy: { name: "asc" } },
        offers: { orderBy: { title: "asc" } },
        packages: { orderBy: { name: "asc" } },
        gallery: { orderBy: { sortOrder: "asc" } },
        blockedDates: { orderBy: { date: "asc" } },
      },
    }),
  ]);
  if (!user) throw new AppError("Account not found.", 404, "NOT_FOUND");
  const profile = mergeGlowProfile(salon?.profileData, { name: user.name, phone: user.phone || "" });
  if (verification?.documents.length) {
    const existing = new Set(profile.documents.map((item) => item.fileId));
    for (const document of verification.documents) {
      if (!existing.has(document.fileId)) {
        profile.documents.push({ kind: document.kind, fileId: document.fileId, fileName: document.file.fileName, sizeBytes: document.file.sizeBytes });
      }
    }
  }
  return {
    user,
    verification,
    salon,
    profile,
    assessment: assessGlowProfile(profile),
    approved: verification?.status === "APPROVED" && user.status === "ACTIVE",
  };
}

export async function setGlowAccepting(ownerId: string, accepting: boolean) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  return prisma.salon.update({ where: { id: salon.id }, data: { acceptingBookings: accepting }, select: { acceptingBookings: true } });
}

export async function upsertService(ownerId: string, input: {
  id?: string;
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  durationMin: number;
  bufferMin: number;
  price: string;
  homePrice?: string;
  mode: string;
  stylistId?: string;
  assigneeIds?: string[];
  active?: boolean;
  instructions?: string;
  imageFileId?: string;
  imageFileIds?: string[];
}) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const modes = new Set(["IN_SALON", "AT_HOME", "IN_PERSON", "HOME"]);
  if (!modes.has(input.mode)) throw new AppError("Choose a supported service mode.", 400, "VALIDATION_ERROR");
  if (input.durationMin < 5 || input.durationMin > 480) throw new AppError("Duration must be between 5 and 480 minutes.", 400, "VALIDATION_ERROR");
  const priceMinor = parseFee(input.price);
  if (priceMinor < 0) throw new AppError("Price cannot be negative.", 400, "INVALID_AMOUNT");
  const homePriceMinor = input.homePrice ? parseFee(input.homePrice) : null;
  const assignees = (input.assigneeIds || []).filter(Boolean);
  if (assignees.length && salon.providerType === "INDEPENDENT") {
    throw new AppError("Independent stylists do not assign salon staff.", 400, "VALIDATION_ERROR");
  }
  if (assignees.length) {
    const count = await prisma.stylist.count({ where: { salonId: salon.id, id: { in: assignees }, active: true } });
    if (count !== assignees.length) throw new AppError("One or more stylists do not belong to this salon.", 403, "FORBIDDEN");
  }
  const serviceImages = mergeImageIds(input.imageFileIds, input.imageFileId);
  const data = {
    name: input.name.trim(),
    category: input.category.trim(),
    subcategory: input.subcategory?.trim() || null,
    description: input.description.trim(),
    durationMin: input.durationMin,
    bufferMin: input.bufferMin,
    priceMinor,
    homePriceMinor,
    mode: input.mode === "HOME" ? "AT_HOME" : input.mode === "IN_PERSON" ? "IN_SALON" : input.mode,
    stylistId: assignees[0] || input.stylistId || null,
    assigneeIds: assignees,
    active: input.active ?? true,
    instructions: input.instructions?.trim() || "",
    imageFileId: serviceImages[0] || null,
    imageFileIds: serviceImages,
  };
  if (input.id) {
    const existing = await prisma.salonService.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Service not found.", 404, "NOT_FOUND");
    return prisma.salonService.update({ where: { id: existing.id }, data });
  }
  return prisma.salonService.create({ data: { ...data, salonId: salon.id } });
}

export async function setServiceActive(ownerId: string, serviceId: string, active: boolean) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonService.findFirst({ where: { id: serviceId, salonId: salon.id } });
  if (!existing) throw new AppError("Service not found.", 404, "NOT_FOUND");
  return prisma.salonService.update({ where: { id: existing.id }, data: { active } });
}

export async function deleteService(ownerId: string, serviceId: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonService.findFirst({ where: { id: serviceId, salonId: salon.id } });
  if (!existing) throw new AppError("Service not found.", 404, "NOT_FOUND");
  await prisma.salonService.delete({ where: { id: existing.id } });
  return { deleted: true, id: existing.id };
}

export async function upsertStylist(ownerId: string, input: {
  id?: string;
  name: string;
  phone?: string;
  email?: string;
  specialization: string;
  experienceYears: number;
  bio: string;
  designation?: string;
  qualifications?: string;
  photoFileId?: string;
  active?: boolean;
}) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  if (salon.providerType === "INDEPENDENT") throw new AppError("Independent stylists do not manage a staff directory.", 403, "FORBIDDEN");
  if (input.experienceYears < 0 || input.experienceYears > 60) throw new AppError("Experience must be between 0 and 60 years.", 400, "VALIDATION_ERROR");
  const data = {
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    specialization: input.specialization.trim(),
    experienceYears: input.experienceYears,
    bio: input.bio.trim(),
    designation: input.designation?.trim() || "Stylist",
    qualifications: input.qualifications?.trim() || null,
    photoFileId: input.photoFileId || null,
    ...(input.active === undefined ? {} : { active: input.active }),
  };
  if (input.id) {
    const existing = await prisma.stylist.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Stylist not found.", 404, "NOT_FOUND");
    return prisma.stylist.update({ where: { id: existing.id }, data });
  }
  return prisma.stylist.create({ data: { ...data, salonId: salon.id, active: input.active ?? true } });
}

export async function setStylistActive(ownerId: string, stylistId: string, active: boolean) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.stylist.findFirst({ where: { id: stylistId, salonId: salon.id } });
  if (!existing) throw new AppError("Stylist not found.", 404, "NOT_FOUND");
  if (!active) {
    const upcoming = await prisma.booking.count({
      where: { providerId: ownerId, resourceId: stylistId, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] }, startsAt: { gte: new Date() } },
    });
    if (upcoming) throw new AppError(`This stylist still has ${upcoming} upcoming appointment(s). Reassign them before deactivating.`, 409, "SCHEDULE_CONFLICT");
  }
  return prisma.stylist.update({ where: { id: existing.id }, data: { active } });
}

export async function deleteStylist(ownerId: string, stylistId: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.stylist.findFirst({ where: { id: stylistId, salonId: salon.id } });
  if (!existing) throw new AppError("Stylist not found.", 404, "NOT_FOUND");
  const upcoming = await prisma.booking.count({
    where: { providerId: ownerId, resourceId: stylistId, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] }, startsAt: { gte: new Date() } },
  });
  if (upcoming) {
    throw new AppError(`This stylist still has ${upcoming} upcoming appointment(s). Reassign them before deleting.`, 409, "SCHEDULE_CONFLICT");
  }
  await prisma.salonService.updateMany({ where: { salonId: salon.id, stylistId: existing.id }, data: { stylistId: null } });
  await prisma.stylist.delete({ where: { id: existing.id } });
  return { deleted: true, id: existing.id };
}

export async function saveStylistSchedule(ownerId: string, stylistId: string, schedule: unknown) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.stylist.findFirst({ where: { id: stylistId, salonId: salon.id } });
  if (!existing) throw new AppError("Stylist not found.", 404, "NOT_FOUND");
  return prisma.stylist.update({ where: { id: existing.id }, data: { schedule: schedule as Prisma.InputJsonValue } });
}

export async function upsertOffer(ownerId: string, input: {
  id?: string;
  title: string;
  description?: string;
  percentOff?: number;
  discountKind?: "PERCENT" | "FIXED";
  discountMinor?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  minOrderMinor?: number | null;
  serviceIds?: string[];
  packageIds?: string[];
  imageFileId?: string;
  imageFileIds?: string[];
  active?: boolean;
}) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const kind = input.discountKind || "PERCENT";
  const percentOff = kind === "PERCENT" ? Number(input.percentOff || 0) : 0;
  if (kind === "PERCENT" && (percentOff < 1 || percentOff > 80)) throw new AppError("Percentage discount must be between 1 and 80.", 400, "INVALID_AMOUNT");
  if (kind === "FIXED" && (!input.discountMinor || input.discountMinor < 100)) throw new AppError("Fixed discount must be at least ₹1.", 400, "INVALID_AMOUNT");
  const startsAt = input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) throw new AppError("Choose a valid start date.", 400, "VALIDATION_ERROR");
  if (endsAt && Number.isNaN(endsAt.getTime())) throw new AppError("Choose a valid end date.", 400, "VALIDATION_ERROR");
  if (startsAt && endsAt && endsAt <= startsAt) throw new AppError("Offer end must be after the start.", 400, "VALIDATION_ERROR");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  if (!input.id && startsAt) {
    const startKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(startsAt);
    if (startKey < today) throw new AppError("A new offer cannot start in the past.", 400, "PAST_DATE");
  }
  const offerImages = mergeImageIds(input.imageFileIds, input.imageFileId);
  const data = {
    title: input.title.trim(),
    description: input.description?.trim() || "",
    percentOff: percentOff || 0,
    discountKind: kind,
    discountMinor: kind === "FIXED" ? input.discountMinor || 0 : 0,
    startsAt,
    endsAt,
    usageLimit: input.usageLimit ?? null,
    minOrderMinor: input.minOrderMinor ?? null,
    serviceIds: input.serviceIds || [],
    packageIds: input.packageIds || [],
    imageFileId: offerImages[0] || null,
    imageFileIds: offerImages,
    active: input.active ?? true,
  };
  if (input.id) {
    const existing = await prisma.salonOffer.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Offer not found.", 404, "NOT_FOUND");
    return prisma.salonOffer.update({ where: { id: existing.id }, data });
  }
  return prisma.salonOffer.create({ data: { ...data, salonId: salon.id } });
}

export async function setOfferActive(ownerId: string, offerId: string, active: boolean) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonOffer.findFirst({ where: { id: offerId, salonId: salon.id } });
  if (!existing) throw new AppError("Offer not found.", 404, "NOT_FOUND");
  return prisma.salonOffer.update({ where: { id: existing.id }, data: { active } });
}

export async function deleteOffer(ownerId: string, offerId: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonOffer.findFirst({ where: { id: offerId, salonId: salon.id } });
  if (!existing) throw new AppError("Offer not found.", 404, "NOT_FOUND");
  await prisma.salonOffer.delete({ where: { id: existing.id } });
  return { deleted: true, id: existing.id };
}

export async function upsertPackage(ownerId: string, input: {
  id?: string;
  name: string;
  description: string;
  price: string;
  validityDays: number;
  terms?: string;
  imageFileId?: string;
  imageFileIds?: string[];
  included: { serviceId: string; quantity: number }[];
  active?: boolean;
}) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  if (!input.included.length) throw new AppError("A package must include at least one service.", 400, "VALIDATION_ERROR");
  if (input.validityDays < 1 || input.validityDays > 730) throw new AppError("Validity must be between 1 and 730 days.", 400, "VALIDATION_ERROR");
  const ids = input.included.map((item) => item.serviceId);
  if (new Set(ids).size !== ids.length) throw new AppError("Each service can appear only once in a package.", 400, "VALIDATION_ERROR");
  const services = await prisma.salonService.findMany({ where: { salonId: salon.id, id: { in: ids }, active: true } });
  if (services.length !== ids.length) throw new AppError("Only active services from this salon can be included.", 400, "VALIDATION_ERROR");
  const included = input.included.map((item) => {
    const service = services.find((row) => row.id === item.serviceId)!;
    const quantity = Math.floor(item.quantity);
    if (quantity < 1 || quantity > 50) throw new AppError("Service quantity must be between 1 and 50.", 400, "VALIDATION_ERROR");
    return { serviceId: service.id, name: service.name, quantity, unitPriceMinor: service.priceMinor };
  });
  const packageImages = mergeImageIds(input.imageFileIds, input.imageFileId);
  const data = {
    name: input.name.trim(),
    description: input.description.trim(),
    priceMinor: parseFee(input.price),
    validityDays: input.validityDays,
    terms: input.terms?.trim() || "",
    imageFileId: packageImages[0] || null,
    imageFileIds: packageImages,
    included,
    active: input.active ?? true,
  };
  if (data.priceMinor < 0) throw new AppError("Package price cannot be negative.", 400, "INVALID_AMOUNT");
  if (input.id) {
    const existing = await prisma.salonPackage.findFirst({ where: { id: input.id, salonId: salon.id } });
    if (!existing) throw new AppError("Package not found.", 404, "NOT_FOUND");
    return prisma.salonPackage.update({ where: { id: existing.id }, data });
  }
  return prisma.salonPackage.create({ data: { ...data, salonId: salon.id } });
}

export async function setPackageActive(ownerId: string, packageId: string, active: boolean) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonPackage.findFirst({ where: { id: packageId, salonId: salon.id } });
  if (!existing) throw new AppError("Package not found.", 404, "NOT_FOUND");
  return prisma.salonPackage.update({ where: { id: existing.id }, data: { active } });
}

export async function deletePackage(ownerId: string, packageId: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  const existing = await prisma.salonPackage.findFirst({ where: { id: packageId, salonId: salon.id } });
  if (!existing) throw new AppError("Package not found.", 404, "NOT_FOUND");
  const purchases = await prisma.salonPackagePurchase.count({ where: { packageId: existing.id } });
  if (purchases > 0) {
    throw new AppError("This package has existing member purchases and cannot be deleted. Deactivate it instead.", 409, "HAS_PURCHASES");
  }
  await prisma.salonPackage.delete({ where: { id: existing.id } });
  return { deleted: true, id: existing.id };
}

export async function addBlockedDate(ownerId: string, date: string, reason?: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError("Choose a date from the calendar.", 400, "VALIDATION_ERROR");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  if (date < today) throw new AppError("Past dates cannot be blocked.", 400, "PAST_DATE");
  const conflicts = await prisma.booking.findMany({
    where: {
      providerId: ownerId,
      module: "GLOW_SPACE",
      resourceType: "SALON_SERVICE",
      status: { in: ["PENDING", "PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS"] },
    },
    select: { id: true, startsAt: true, notes: true },
  });
  const overlapping = conflicts.filter((item) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(item.startsAt) === date);
  const row = await prisma.salonBlockedDate.upsert({
    where: { salonId_date: { salonId: salon.id, date } },
    create: { salonId: salon.id, date, reason: reason?.trim() || null },
    update: { reason: reason?.trim() || null },
  });
  return { blocked: row, conflicts: overlapping.map((item) => ({ id: item.id, startsAt: item.startsAt, service: item.notes })) };
}

export async function removeBlockedDate(ownerId: string, date: string) {
  await requireApprovedProvider(ownerId);
  const salon = await ownerSalon(ownerId);
  await prisma.salonBlockedDate.deleteMany({ where: { salonId: salon.id, date } });
  return { removed: true };
}

export async function saveGalleryImage(ownerId: string, input: { fileId: string; caption?: string; category?: string; isCover?: boolean }) {
  const salon = await ownerSalon(ownerId);
  const file = await prisma.uploadedFile.findFirst({ where: { id: input.fileId, ownerId } });
  if (!file) throw new AppError("Upload the image before adding it to the gallery.", 400, "INVALID_FILE");
  if (!file.mimeType.startsWith("image/")) throw new AppError("Gallery items must be images.", 400, "INVALID_FILE");
  const count = await prisma.salonGalleryImage.count({ where: { salonId: salon.id } });
  const image = await prisma.salonGalleryImage.create({
    data: {
      salonId: salon.id,
      fileId: file.id,
      caption: input.caption?.trim() || "",
      category: input.category || "PORTFOLIO",
      sortOrder: count,
      isCover: Boolean(input.isCover) && count === 0,
    },
  });
  return image;
}

export async function setCoverImage(ownerId: string, imageId: string) {
  const salon = await ownerSalon(ownerId);
  const image = await prisma.salonGalleryImage.findFirst({ where: { id: imageId, salonId: salon.id } });
  if (!image) throw new AppError("Image not found.", 404, "NOT_FOUND");
  await prisma.$transaction([
    prisma.salonGalleryImage.updateMany({ where: { salonId: salon.id }, data: { isCover: false } }),
    prisma.salonGalleryImage.update({ where: { id: image.id }, data: { isCover: true } }),
    prisma.salon.update({ where: { id: salon.id }, data: { coverFileId: image.fileId } }),
  ]);
  return { coverFileId: image.fileId };
}

export async function removeGalleryImage(ownerId: string, imageId: string) {
  const salon = await ownerSalon(ownerId);
  const image = await prisma.salonGalleryImage.findFirst({ where: { id: imageId, salonId: salon.id } });
  if (!image) throw new AppError("Image not found.", 404, "NOT_FOUND");
  await prisma.salonGalleryImage.delete({ where: { id: image.id } });
  if (image.isCover || salon.coverFileId === image.fileId) {
    const next = await prisma.salonGalleryImage.findFirst({ where: { salonId: salon.id }, orderBy: { sortOrder: "asc" } });
    await prisma.salon.update({ where: { id: salon.id }, data: { coverFileId: next?.fileId || null } });
    if (next) await prisma.salonGalleryImage.update({ where: { id: next.id }, data: { isCover: true } });
  }
  return { removed: true };
}

export async function reorderGallery(ownerId: string, orderedIds: string[]) {
  const salon = await ownerSalon(ownerId);
  await prisma.$transaction(orderedIds.map((id, index) => prisma.salonGalleryImage.updateMany({ where: { id, salonId: salon.id }, data: { sortOrder: index } })));
  return { saved: true };
}

export async function attachProfileMedia(ownerId: string, kind: "photo" | "logo" | "cover", fileId: string) {
  const salon = await ownerSalon(ownerId);
  const file = await prisma.uploadedFile.findFirst({ where: { id: fileId, ownerId } });
  if (!file || !file.mimeType.startsWith("image/")) throw new AppError("Choose an image file.", 400, "INVALID_FILE");
  const data = kind === "photo" ? { photoFileId: fileId } : kind === "logo" ? { logoFileId: fileId } : { coverFileId: fileId };
  return prisma.salon.update({ where: { id: salon.id }, data, select: { photoFileId: true, logoFileId: true, coverFileId: true } });
}

export async function rescheduleGlowBooking(actorId: string, bookingId: string, startsAt: string, stylistId?: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.module !== "GLOW_SPACE") throw new AppError("Booking not found.", 404, "NOT_FOUND");
  const isProvider = booking.providerId === actorId;
  if (!isProvider && booking.memberId !== actorId) throw new AppError("You do not have access to this booking.", 403, "FORBIDDEN");
  if (!["CONFIRMED", "PENDING"].includes(booking.status)) throw new AppError("This appointment cannot be rescheduled.", 409, "INVALID_STATE");
  const snap = booking.snapshot && typeof booking.snapshot === "object" && !Array.isArray(booking.snapshot) ? booking.snapshot as Record<string, unknown> : {};
  const serviceId = typeof snap.serviceId === "string" ? snap.serviceId : "";
  const salon = await prisma.salon.findUnique({ where: { ownerId: booking.providerId } });
  if (!salon || !serviceId) throw new AppError("The original service could not be found.", 404, "NOT_FOUND");
  const slots = await salonSlots(salon.id, serviceId, stylistId || (typeof snap.stylistId === "string" ? snap.stylistId : undefined));
  const match = slots.find((slot) => slot.start.toISOString() === new Date(startsAt).toISOString());
  if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      startsAt: match.start,
      endsAt: match.end,
      resourceId: match.stylistId || booking.resourceId,
      snapshot: { ...snap, stylistId: match.stylistId, stylistName: match.stylistName, rescheduledAt: new Date().toISOString() },
    },
  });
  return updated;
}

export { assessGlowProfile, mergeGlowProfile };
