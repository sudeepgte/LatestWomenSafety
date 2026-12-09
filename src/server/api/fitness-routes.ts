import { z } from "zod";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/server/auth/session";
import {
  archivePackage,
  bookWithOptions,
  cancelClass,
  closeQrWindow,
  deletePackage,
  ensureFitnessBookingPaymentOrder,
  listClientMetrics,
  listTrainerBookings,
  listTrainerClasses,
  listTrainerPackages,
  listTrainerSessions,
  memberCancelBooking,
  memberFitnessHome,
  memberQrCheckIn,
  memberRespondReschedule,
  openQrWindow,
  replyToFitnessReview,
  rosterFor,
  saveClientMetric,
  saveCoachingSession,
  saveFitnessPackage,
  saveGroupClass,
  saveMemberMetric,
  saveRoster,
  sessionAction,
  setPackageActive,
  studioSummary,
  submitFitnessReview,
  trainerBookingAction,
  trainerFinance,
  trainerReviewInbox,
} from "@/server/services/fitness-ops-service";
import { getTrainerWorkspace, saveTrainerSection, setTrainerOnline, submitTrainerApplication } from "@/server/services/fitness-profile-service";
import { getFitnessAdminDashboardData } from "@/server/services/fitness-admin-service";
import { readJson } from "@/server/validate";

const sessionSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(3).max(120),
  category: z.string().min(2),
  description: z.string().min(10).max(2000),
  sessionType: z.string().min(2).max(40),
  deliveryMode: z.string().min(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  capacity: z.number().int().positive().max(200),
  price: z.string().optional(),
  location: z.string().max(200).optional(),
  meetingNote: z.string().max(500).optional(),
  instructions: z.string().max(1000).optional(),
  bookable: z.boolean().optional(),
});

export async function handleFitnessApi(request: Request, path: string[], method: string): Promise<unknown | undefined> {
  const [a, b, c, d] = path;
  if (a !== "fitness") return undefined;
  const key = `${method} ${path.join("/")}`;
  const search = new URL(request.url).searchParams;

  if (key === "GET fitness/trainer/workspace") return getTrainerWorkspace((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "PUT fitness/trainer/profile/section" || key === "POST fitness/trainer/profile/section") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ section: z.string().min(2), data: z.unknown() }));
    return saveTrainerSection(user.id, body.section, body.data);
  }
  if (key === "POST fitness/trainer/profile/submit") return submitTrainerApplication((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "POST fitness/trainer/online") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ onlineActive: z.boolean() }));
    return setTrainerOnline(user.id, body.onlineActive);
  }
  if (key === "GET fitness/trainer/summary") return studioSummary((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "GET fitness/trainer/bookings") return listTrainerBookings((await requireUser(["FITNESS_TRAINER"])).id, search);
  if (a === "fitness" && b === "trainer" && c === "bookings" && d && method === "POST") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({
      action: z.enum(["approve", "reject", "cancel", "reschedule", "start", "complete", "terminate", "noshow", "delete"]),
      reason: z.string().max(500).optional(),
      date: z.string().optional(),
      time: z.string().optional(),
    }));
    return trainerBookingAction(user.id, d, body.action, body);
  }
  if (key === "GET fitness/trainer/sessions") return listTrainerSessions((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "POST fitness/trainer/sessions") return saveCoachingSession((await requireUser(["FITNESS_TRAINER"])).id, await readJson(request, sessionSchema));
  if (a === "fitness" && b === "trainer" && c === "sessions" && d && method === "POST") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ action: z.enum(["cancel", "start", "complete", "delete"]), reason: z.string().optional() }));
    return sessionAction(user.id, d, body.action, body.reason);
  }
  if (key === "GET fitness/trainer/classes") return listTrainerClasses((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "POST fitness/trainer/classes") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({
      id: z.string().optional(),
      title: z.string().min(3),
      category: z.string(),
      description: z.string().min(10),
      difficulty: z.string(),
      audience: z.string(),
      deliveryMode: z.string(),
      startDate: z.string(),
      endDate: z.string().optional(),
      days: z.array(z.string()).optional(),
      startTime: z.string(),
      endTime: z.string(),
      capacity: z.number().int().positive(),
      price: z.string(),
      location: z.string().optional(),
      meetingNote: z.string().optional(),
      instructions: z.string().optional(),
      equipment: z.string().optional(),
    }));
    return saveGroupClass(user.id, { ...body, days: body.days ?? [] });
  }
  if (a === "fitness" && b === "trainer" && c === "classes" && d && method === "POST") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ action: z.literal("cancel"), reason: z.string().min(3) }));
    return cancelClass(user.id, d, body.reason);
  }
  if (key === "GET fitness/trainer/packages") return listTrainerPackages((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "POST fitness/trainer/packages/full") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    return saveFitnessPackage(user.id, await readJson(request, z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(120),
      category: z.string().min(2).max(100),
      description: z.string().min(10).max(2000),
      deliveryMode: z.string(),
      meetingLink: z.string().max(500).nullable().optional(),
      price: z.string(),
      sessions: z.number().int().min(0),
      validityDays: z.number().int().positive().max(730),
      reference: z.string().optional(),
      benefits: z.string().max(1000).optional(),
      qrEnabled: z.boolean().optional(),
      cancellationPolicy: z.string().min(8).max(1000),
      refundPolicy: z.string().min(8).max(1000),
      imageFileId: z.string().optional(),
      maxEnrolment: z.number().int().positive().optional(),
    })));
  }
  if (a === "fitness" && b === "trainer" && c === "packages" && d && method === "POST") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ action: z.enum(["activate", "deactivate", "archive", "delete"]) }));
    if (body.action === "delete") return deletePackage(user.id, d);
    if (body.action === "archive") return archivePackage(user.id, d);
    return setPackageActive(user.id, d, body.action === "activate");
  }
  if (key === "GET fitness/trainer/roster") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const resourceType = search.get("resourceType") || "";
    const resourceId = search.get("resourceId") || "";
    const date = search.get("date") || new Date().toISOString().slice(0, 10);
    if (!resourceType || !resourceId) throw new AppError("Choose a session, class, or package.", 400, "VALIDATION_ERROR");
    return rosterFor(user.id, resourceType, resourceId, date);
  }
  if (key === "POST fitness/trainer/attendance") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    return saveRoster(user.id, await readJson(request, z.object({
      occurrenceKey: z.string().min(3),
      resourceType: z.string(),
      resourceId: z.string(),
      rows: z.array(z.object({ memberId: z.string(), status: z.string(), purchaseId: z.string().optional(), remarks: z.string().max(300).optional() })),
    })));
  }
  if (key === "POST fitness/trainer/qr") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ resourceType: z.string(), resourceId: z.string(), date: z.string() }));
    return openQrWindow(user.id, body.resourceType, body.resourceId, body.date);
  }
  if (key === "POST fitness/trainer/qr/close") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ occurrenceKey: z.string() }));
    return closeQrWindow(user.id, body.occurrenceKey);
  }
  if (key === "GET fitness/trainer/metrics") return listClientMetrics((await requireUser(["FITNESS_TRAINER"])).id, search.get("memberId") || undefined);
  if (key === "POST fitness/trainer/metrics") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    return saveClientMetric(user.id, await readJson(request, z.object({
      memberId: z.string(),
      assessedAt: z.string(),
      weightKg: z.number().optional(),
      bodyFatPercent: z.number().optional(),
      chestCm: z.number().optional(),
      waistCm: z.number().optional(),
      hipCm: z.number().optional(),
      muscleMassKg: z.number().optional(),
      notes: z.string().max(1000).optional(),
    })));
  }
  if (key === "GET fitness/trainer/finance") return trainerFinance((await requireUser(["FITNESS_TRAINER"])).id);
  if (key === "GET fitness/trainer/reviews") return trainerReviewInbox((await requireUser(["FITNESS_TRAINER"])).id);
  if (a === "fitness" && b === "trainer" && c === "reviews" && d && method === "POST") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ response: z.string().min(2).max(1000) }));
    return replyToFitnessReview(user.id, d, body.response);
  }
  if (key === "GET fitness/member/home") return memberFitnessHome((await requireUser(["MEMBER"])).id);
  if (key === "POST fitness/member/metrics") {
    const user = await requireUser(["MEMBER"]);
    return saveMemberMetric(
      user.id,
      await readJson(
        request,
        z.object({
          trainerUserId: z.string().optional(),
          weightKg: z.number().positive().optional(),
          heightCm: z.number().positive().optional(),
          bodyFatPercent: z.number().positive().optional(),
          chestCm: z.number().positive().optional(),
          waistCm: z.number().positive().optional(),
          hipCm: z.number().positive().optional(),
          muscleMassKg: z.number().positive().optional(),
          notes: z.string().max(1000).optional(),
        }),
      ),
    );
  }
  if (key === "POST fitness/member/book") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({
      trainerUserId: z.string(),
      kind: z.enum(["PACKAGE", "SESSION", "CLASS", "PERSONAL"]),
      packageId: z.string().optional(),
      sessionId: z.string().optional(),
      classId: z.string().optional(),
      date: z.string().optional(),
      time: z.string().optional(),
      mode: z.enum(["ONLINE", "IN_PERSON"]).optional(),
      membershipId: z.string().optional(),
      goals: z.string().max(500).optional(),
      requirements: z.string().max(500).optional(),
      acknowledgements: z.boolean(),
    }));
    return bookWithOptions(user, { ...body, idempotencyKey: request.headers.get("idempotency-key") || undefined });
  }
  if (a === "fitness" && b === "member" && c === "bookings" && d && path[4] === "checkout" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    return ensureFitnessBookingPaymentOrder(user.id, d);
  }
  if (a === "fitness" && b === "member" && c === "bookings" && d && path[4] === "reschedule" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ accept: z.boolean() }));
    return memberRespondReschedule(user.id, d, body.accept);
  }
  if (a === "fitness" && b === "member" && c === "bookings" && d && path[4] === "cancel" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ reason: z.string().min(3).max(300) }));
    return memberCancelBooking(user.id, d, body.reason);
  }
  if (key === "POST fitness/member/check-in") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ token: z.string().min(10) }));
    return memberQrCheckIn(user.id, body.token);
  }
  if (key === "POST fitness/member/reviews") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ bookingId: z.string(), rating: z.number().int().min(1).max(5), comment: z.string().min(10).max(1000) }));
    return submitFitnessReview(user.id, body.bookingId, body.rating, body.comment);
  }
  if (key === "GET fitness/admin/overview") {
    await requireUser(["ADMIN", "SUPER_ADMIN"]);
    const url = new URL(request.url);
    const range = url.searchParams.get("range") || "all";
    return getFitnessAdminDashboardData(range);
  }
  return undefined;
}
