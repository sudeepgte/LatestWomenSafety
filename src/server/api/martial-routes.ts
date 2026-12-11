import { z } from "zod";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/server/auth/session";
import { isAdmin } from "@/lib/rbac";
import {
  adminEnrollments,
  adminOverview,
  archiveInstructor,
  assertCentreOperational,
  assignBelt,
  attendanceHistory,
  centreFinance,
  centreSummary,
  checkInWithToken,
  createEnrollmentPayment,
  createMartialReview,
  decideApplication,
  deleteBatch,
  endQr,
  getCentreStudent,
  getCentreWorkspace,
  getPublicCentre,
  listBatchAttendanceOverview,
  listCentreBatches,
  listCentreReviewsAndRequests,
  listCentreStudents,
  listExams,
  listInstructors,
  listMemberAvailableMartialCentres,
  listPublicCentres,
  myMartialEnrollments,
  myMartialMemberReviewsData,
  openQr,
  pastSessions,
  promoteExam,
  replyMartialReview,
  roster,
  saveBatch,
  saveCentreProfile,
  saveInstructor,
  saveRoster,
  scheduleExam,
  scoreExam,
  setBatchStatus,
  submitApplication,
  submitCentre,
  withdrawApplication,
} from "@/server/services/martial-ops-service";
import {
  adminToggleBatchStatus,
  createMartialComplaint,
  getAdminMartialCentreDetail,
  listAdminMartialAttendance,
  listAdminMartialBatches,
  listAdminMartialComplaints,
  listAdminMartialEnrollments,
  listAdminMartialGrading,
  listAdminMartialQueues,
  listMyMartialComplaints,
  reopenOrReactivateMartialCentre,
  resolveAdminMartialComplaint,
} from "@/server/services/martial-admin-service";
import { readJson } from "@/server/validate";

const profileSchema = z.object({
  name: z.string().optional(),
  ownerName: z.string().optional(),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  centreType: z.string().optional(),
  designation: z.string().optional(),
  yearStarted: z.union([z.number(), z.string()]).optional(),
  affiliation: z.string().optional(),
  philosophy: z.string().optional(),
  methodology: z.string().optional(),
  bio: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  country: z.string().optional(),
  pincode: z.string().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  logoFileId: z.string().nullable().optional(),
  coverFileId: z.string().nullable().optional(),
  womenOnly: z.boolean().optional(),
  femaleInstructor: z.boolean().optional(),
  blockedDates: z.array(z.string()).optional(),
  profile: z.record(z.unknown()).optional(),
});

const batchSchema = z.object({
  id: z.string().optional(),
  discipline: z.string().min(2),
  customDiscipline: z.string().optional(),
  name: z.string().min(2).max(120),
  instructorId: z.string().nullable().optional(),
  days: z.array(z.string()).min(1),
  startTime: z.string(),
  endTime: z.string(),
  monthlyFee: z.string(),
  admissionFee: z.string().optional(),
  capacity: z.number().int(),
  location: z.string().optional(),
  skillLevel: z.string(),
  ageGroup: z.string(),
  trainingMode: z.string(),
  freeTrial: z.boolean(),
  status: z.string(),
  startDate: z.string().nullable().optional(),
  meetingLink: z.string().optional(),
  sessionCode: z.string().optional(),
});

export async function handleMartialApi(request: Request, path: string[], method: string): Promise<unknown | undefined> {
  const [a, b, c, d] = path;
  if (a !== "martial-arts") return undefined;
  const key = `${method} ${path.join("/")}`;
  const search = new URL(request.url).searchParams;

  if (key === "GET martial-arts/centres") {
    await requireUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
    return listPublicCentres(search);
  }
  if (key === "GET martial-arts/centres/available") {
    await requireUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
    return listMemberAvailableMartialCentres();
  }
  if (a === "martial-arts" && b === "centres" && c && !d && method === "GET") {
    await requireUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
    return getPublicCentre(c);
  }
  if (key === "GET martial-arts/centre/workspace") return getCentreWorkspace((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "PUT martial-arts/centre/profile" || key === "POST martial-arts/centre/profile") {
    return saveCentreProfile((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, await readJson(request, profileSchema));
  }
  if (key === "POST martial-arts/centre/submit") return submitCentre((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "GET martial-arts/centre/summary") return centreSummary((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "GET martial-arts/centre/batches") return listCentreBatches((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "POST martial-arts/centre/batches") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return saveBatch(user.id, await readJson(request, batchSchema));
  }
  if (a === "martial-arts" && b === "centre" && c === "batches" && d && method === "POST") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    const body = await readJson(request, z.object({ status: z.string() }));
    return setBatchStatus(user.id, d, body.status);
  }
  if (a === "martial-arts" && b === "centre" && c === "batches" && d && method === "DELETE") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    return deleteBatch(user.id, d);
  }
  if (key === "GET martial-arts/centre/reviews") {
    return listCentreReviewsAndRequests((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  }
  if (a === "martial-arts" && b === "centre" && c === "reviews" && d && method === "POST") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    const body = await readJson(request, z.object({ response: z.string().min(2).max(1000) }));
    return replyMartialReview(user.id, d, body.response);
  }
  if (key === "GET martial-arts/centre/instructors") return listInstructors((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "POST martial-arts/centre/instructors") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return saveInstructor(user.id, await readJson(request, z.object({
      id: z.string().optional(),
      name: z.string().min(2),
      designation: z.string().optional(),
      experience: z.string().optional(),
      specialization: z.string().optional(),
      phone: z.string(),
      email: z.string(),
    })));
  }
  if (a === "martial-arts" && b === "centre" && c === "instructors" && d && method === "POST") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return archiveInstructor(user.id, d);
  }
  if (key === "GET martial-arts/centre/students") return listCentreStudents((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, search);
  if (a === "martial-arts" && b === "centre" && c === "students" && d && method === "GET") {
    return getCentreStudent((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, d);
  }
  if (a === "martial-arts" && b === "centre" && c === "students" && d && method === "POST") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    const body = await readJson(request, z.object({ decision: z.enum(["approve", "reject"]), reason: z.string().optional() }));
    return decideApplication(user.id, d, body.decision, body.reason);
  }
  if (key === "GET martial-arts/centre/attendance/overview") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    const batchId = search.get("batchId");
    if (!batchId) throw new AppError("Choose a batch first.", 400, "VALIDATION_ERROR");
    return listBatchAttendanceOverview(user.id, batchId);
  }
  if (key === "GET martial-arts/centre/attendance") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    const batchId = search.get("batchId");
    const date = search.get("date");
    if (!batchId || !date) throw new AppError("Choose a batch and attendance date.", 400, "VALIDATION_ERROR");
    return roster(user.id, batchId, date);
  }
  if (key === "POST martial-arts/centre/attendance") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return saveRoster(user.id, await readJson(request, z.object({
      batchId: z.string(),
      date: z.string(),
      marks: z.array(z.object({ enrollmentId: z.string(), status: z.string(), notes: z.string().optional() })),
    })));
  }
  if (key === "POST martial-arts/centre/qr") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    const body = await readJson(request, z.object({ batchId: z.string(), minutes: z.number().int() }));
    return openQr(user.id, body.batchId, body.minutes);
  }
  if (key === "POST martial-arts/centre/qr/end") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    const body = await readJson(request, z.object({ sessionId: z.string() }));
    return endQr(user.id, body.sessionId);
  }
  if (key === "GET martial-arts/centre/grading") return listExams((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "POST martial-arts/centre/grading") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return scheduleExam(user.id, await readJson(request, z.object({
      enrollmentId: z.string(),
      discipline: z.string(),
      targetRank: z.string(),
      examDate: z.string(),
      examinerName: z.string().optional(),
    })));
  }
  if (key === "POST martial-arts/centre/grading/assign") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    return assignBelt(user.id, await readJson(request, z.object({
      enrollmentId: z.string(),
      discipline: z.string(),
      targetRank: z.string(),
      notes: z.string().max(400).optional(),
      examinerName: z.string().max(120).optional(),
    })));
  }
  if (a === "martial-arts" && b === "centre" && c === "grading" && d && method === "POST") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await assertCentreOperational(user.id);
    const body = await readJson(request, z.object({
      action: z.enum(["score", "promote"]),
      scores: z.record(z.number()).optional(),
      feedback: z.string().optional(),
      promote: z.boolean().optional(),
    }));
    if (body.action === "promote") return promoteExam(user.id, d);
    return scoreExam(user.id, d, { scores: body.scores || {}, feedback: body.feedback, promote: Boolean(body.promote) });
  }
  if (key === "GET martial-arts/centre/finance") return centreFinance((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);
  if (key === "GET martial-arts/centre/past") return pastSessions((await requireUser(["MARTIAL_ARTS_CENTRE"])).id);

  if (key === "POST martial-arts/applications" || key === "POST martial-arts/enroll") {
    const user = await requireUser(["MEMBER"]);
    return submitApplication(user.id, await readJson(request, z.object({
      batchId: z.string(),
      proposedStart: z.string(),
      experience: z.string().optional(),
      skillLevel: z.string().optional(),
      goal: z.string().optional(),
      motivation: z.string().optional(),
      medical: z.string().optional(),
      allergies: z.string().optional(),
      injuryNotes: z.string().optional(),
      emergencyName: z.string().optional(),
      emergencyPhone: z.string().optional(),
      declarations: z.boolean(),
      trial: z.boolean().optional(),
    })));
  }
  if (key === "GET martial-arts/my-enrollments") return myMartialEnrollments((await requireUser(["MEMBER"])).id);
  if (key === "GET martial-arts/my-reviews") return myMartialMemberReviewsData((await requireUser(["MEMBER"])).id);
  if (a === "martial-arts" && b === "applications" && c && d === "pay" && method === "POST") {
    return createEnrollmentPayment((await requireUser(["MEMBER"])).id, c);
  }
  if (a === "martial-arts" && b === "applications" && c && d === "withdraw" && method === "POST") {
    return withdrawApplication((await requireUser(["MEMBER"])).id, c);
  }
  if (key === "POST martial-arts/check-in") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ token: z.string().min(6) }));
    return checkInWithToken(user.id, body.token);
  }
  if (key === "POST martial-arts/reviews") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ centreId: z.string(), rating: z.number().int(), comment: z.string() }));
    return createMartialReview(user.id, body.centreId, body.rating, body.comment);
  }
  if (a === "martial-arts" && b === "enrollments" && c && d === "attendance" && method === "GET") {
    return attendanceHistory((await requireUser(["MEMBER"])).id, c);
  }
  if (key === "GET martial-arts/complaints/me") {
    return listMyMartialComplaints((await requireUser(["MEMBER"])).id);
  }
  if (key === "POST martial-arts/complaints") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({
      enrollmentId: z.string().optional(),
      centreId: z.string().optional(),
      subject: z.string().min(4).max(100),
      description: z.string().min(10).max(3000),
    }));
    return createMartialComplaint(user.id, body);
  }
  if (key === "GET martial-arts/admin/overview") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return adminOverview();
  }
  if (key === "GET martial-arts/admin/queues") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return listAdminMartialQueues(search);
  }
  if (a === "martial-arts" && b === "admin" && c === "centres" && d && method === "GET") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return getAdminMartialCentreDetail(d);
  }
  if (a === "martial-arts" && b === "admin" && c === "centres" && d && path[4] === "reopen" && method === "POST") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    const body = await readJson(request, z.object({ action: z.enum(["REOPEN_REVIEW", "REACTIVATE"]), note: z.string().min(3) }));
    return reopenOrReactivateMartialCentre(user.id, d, body.action, body.note);
  }
  if (key === "GET martial-arts/admin/batches") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return listAdminMartialBatches(search);
  }
  if (a === "martial-arts" && b === "admin" && c === "batches" && d && path[4] === "status" && method === "POST") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    const body = await readJson(request, z.object({ status: z.enum(["ACTIVE", "UPCOMING", "CLOSED"]), reason: z.string().min(3) }));
    return adminToggleBatchStatus(user.id, d, body.status, body.reason);
  }
  if (key === "GET martial-arts/admin/attendance") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return listAdminMartialAttendance(search);
  }
  if (key === "GET martial-arts/admin/grading") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return listAdminMartialGrading(search);
  }
  if (key === "GET martial-arts/admin/complaints") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    return listAdminMartialComplaints(search);
  }
  if (a === "martial-arts" && b === "admin" && c === "complaints" && d && method === "POST") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    const body = await readJson(request, z.object({ status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]), note: z.string().optional() }));
    return resolveAdminMartialComplaint(user.id, d, body);
  }
  if (key === "GET martial-arts/admin/enrollments") {
    const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
    if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    if (search.has("page") || search.has("q") || search.has("applicationStatus") || search.has("enrollmentStatus")) {
      return listAdminMartialEnrollments(search);
    }
    return adminEnrollments();
  }
  return undefined;
}
