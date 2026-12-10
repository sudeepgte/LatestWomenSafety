import { z } from "zod";
import type { ModuleKey, User, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { getCountries, getDistricts, getStates } from "@/lib/locations";
import { doctorDraftProfileSchema } from "@/validations/profiles";
import { entrepreneurDraftSaveSchema, expressInterestSchema, fullProposalSchema } from "@/validations/entrepreneur";
import { investorDraftSaveSchema } from "@/validations/investor";
import { clearSession, createSession, getCurrentUser, requireUser, revokeBearerSession } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import {
  authenticateCredentials,
  consumedRegistrationToken,
  forgotPassword,
  registerAccount,
  registerCentreAccount,
  registerEntrepreneurAccount,
  registerEventHostAccount,
  registerGlowAccount,
  registerInvestorAccount,
  registerLawyerAccount,
  registerTrainerAccount,
  registerUserAccount,
  requestCentreRegistrationOtp,
  requestDoctorRegistrationOtp,
  requestEntrepreneurRegistrationOtp,
  requestEventHostRegistrationOtp,
  requestGlowRegistrationOtp,
  requestInvestorRegistrationOtp,
  requestLawyerRegistrationOtp,
  requestTrainerRegistrationOtp,
  requestUserRegistrationOtp,
  verifyCentreRegistrationOtp,
  verifyDoctorRegistrationOtp,
  verifyEntrepreneurRegistrationOtp,
  verifyEventHostRegistrationOtp,
  verifyGlowRegistrationOtp,
  verifyInvestorRegistrationOtp,
  verifyLawyerRegistrationOtp,
  verifyTrainerRegistrationOtp,
  verifyUserRegistrationOtp,
} from "@/server/services/auth-service";
import { bookDoctor, doctorSlots, listDoctors, memberAppointments, providerAppointments, saveDoctorProfile } from "@/server/services/doctor-service";
import { setDoctorManualAvailability } from "@/server/services/doctor-availability-service";
import { bookLawyer, lawyerSlots, listLawyers, myConsultations, setLawyerOnlineStatus } from "@/server/services/lawyer-service";
import { bookClass, bookTrainerSession, listClasses, listTrainers, myFitness, purchasePackage, trainerSlots } from "@/server/services/fitness-service";
import { bookSalon, getSalon, listSalons, salonSlots, setGlowAccepting } from "@/server/services/glow-service";
import { memberGlowBookings } from "@/server/services/glow-dashboard-service";
import { enroll, getCentre, listCentres, myEnrollments } from "@/server/services/martial-service";
import { cancelRegistration, formatTicketCode, getEvent, listEvents, myRegistrations, registerForEvent } from "@/server/services/event-service";
import { ensureConversation, changeBookingStatus, rescheduleBooking } from "@/server/services/booking-service";
import { getConversation, openOrCreateDoctorConversation, sendMessage } from "@/server/services/chat-service";
import { createReview } from "@/server/services/review-service";
import { confirmSandboxPayment, sandboxProof, verifyRazorpayCheckout } from "@/server/services/payment-service";
import { savePrivateFile } from "@/server/services/file-service";
import { submitForReview } from "@/server/services/verification-service";
import { memberSummary } from "@/server/services/member-service";
import { saveEntrepreneurDraft } from "@/server/services/entrepreneur-service";
import { saveInvestorDraft } from "@/server/services/investor-service";
import { exploreOpportunities, getEntrepreneurDashboardData, getProposalForInvestor, submitInvestorInterest } from "@/server/services/funding-service";
import { adminOverview } from "@/server/services/admin-service";
import {
  attachSosEvidence,
  cancelSos,
  getActiveSos,
  getIncomingSosAlerts,
  getSosHistory,
  getSosStatus,
  recordSosLocation,
  respondToIncomingSos,
  trackSosForResponder,
  triggerSos,
} from "@/server/services/sos-service";
import { publicId, publicIds, resolveId } from "@/server/mobile/alias";
import {
  deferredMessage,
  isDeferredMobilePath,
  minutesToClock,
  nearestSlot,
  parseLocalAppointment,
  rupeesFromMinor,
  weekdayName,
} from "@/server/mobile/contract";

type Rec = Record<string, unknown>;

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function str(body: Rec, ...keys: string[]) {
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function raise(error: unknown): never {
  if (error instanceof z.ZodError) {
    throw new AppError(error.issues[0]?.message || "Check the form and try again.", 400, "VALIDATION_ERROR");
  }
  throw error;
}

function kolkataParts(value: Date | string | null | undefined) {
  if (!value) return { date: null as string | null, time: null as string | null };
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return { date: null, time: null };
  return {
    date: new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(date),
    time: new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).format(date),
  };
}

function mobileEventFormat(mode: string | null | undefined) {
  const value = (mode || "").toUpperCase();
  if (value.includes("HYBRID")) return "HYBRID";
  if (value.includes("ONLINE") || value.includes("VIRTUAL")) return "ONLINE";
  return "OFFLINE";
}

function mobileEventView(
  event: {
    title: string;
    description?: string | null;
    category?: string | null;
    venue?: string | null;
    startsAt: Date;
    endsAt?: Date | null;
    mode?: string | null;
    organizerName?: string | null;
    cancellationPolicy?: string | null;
    tickets?: { name: string; priceMinor: number }[];
    host?: { user?: { name?: string | null } | null } | null;
  },
  id: number,
) {
  const start = kolkataParts(event.startsAt);
  const end = kolkataParts(event.endsAt);
  const ticket = event.tickets?.[0];
  const priceMinor = ticket?.priceMinor ?? 0;
  return {
    id,
    name: event.title,
    title: event.title,
    description: event.description || "",
    category: event.category || "",
    venue: event.venue || "",
    locationText: event.venue || "",
    eventDate: start.date,
    eventTime: start.time,
    endDate: end.date,
    endTime: end.time,
    startsAt: event.startsAt,
    eventFormat: mobileEventFormat(event.mode),
    organizerName: event.organizerName || event.host?.user?.name || "",
    cancellationPolicy: event.cancellationPolicy || "",
    free: priceMinor <= 0,
    entryFee: rupeesFromMinor(priceMinor),
    fee: rupeesFromMinor(priceMinor),
    ticketTypeName: ticket?.name || "General",
  };
}

async function readBody(request: Request): Promise<Rec> {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "DELETE") return {};
  const type = request.headers.get("content-type") || "";
  if (type.includes("multipart/form-data")) return {};
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Rec) : {};
  } catch {
    throw new AppError("The request body is not valid JSON.", 400, "VALIDATION_ERROR");
  }
}

async function mobileSession(user: User, request: Request) {
  const token = await createSession(user.id, request.headers.get("user-agent"));
  return {
    token,
    tokenType: "Bearer",
    userId: await publicId("user", user.id),
    email: user.email,
    name: user.name,
    phone: user.phone,
    role: user.role,
    status: user.status,
  };
}

async function loginRole(request: Request, body: Rec, roles: UserRole[]) {
  const email = str(body, "email", "username");
  const password = str(body, "password");
  if (!email || !password) throw new AppError("Email and password are required.", 400, "VALIDATION_ERROR");
  const user = await authenticateCredentials(email, password, clientIp(request));
  if (!roles.includes(user.role)) {
    throw new AppError("Sign in with the account type this screen is for.", 403, "WRONG_ROLE");
  }
  return mobileSession(user, request);
}

function memberGender(raw: string): "Female" | "Other" {
  return raw.toUpperCase() === "OTHER" ? "Other" : "Female";
}

async function registrationProof(email: string, purpose: string) {
  return consumedRegistrationToken(email, purpose);
}

async function finishRegistration(userId: string, request: Request, message: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("The account could not be opened.", 500, "INTERNAL_ERROR");
  const session = await mobileSession(user, request);
  return { ...session, message };
}

function verificationView(status: string | null | undefined, note: string | null | undefined) {
  const raw = status || "DRAFT";
  return {
    verificationStatus: raw === "APPROVED" ? "VERIFIED" : raw,
    doctorProfileStatus: raw === "APPROVED" ? "APPROVED" : raw,
    profileStatus: raw,
    reviewNote: note || "",
    changesRequested: raw === "CHANGES_REQUESTED",
  };
}

async function moduleStatus(userId: string, module: ModuleKey) {
  const row = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId, module } },
  });
  return verificationView(row?.status, row?.reviewNote);
}

async function availabilityFor(ownerIds: string[]) {
  if (ownerIds.length === 0) return new Map<string, { day: string; start: string; end: string }[]>();
  const rules = await prisma.availabilityRule.findMany({ where: { ownerId: { in: ownerIds } } });
  const map = new Map<string, { day: string; start: string; end: string }[]>();
  for (const rule of rules) {
    const list = map.get(rule.ownerId) || [];
    list.push({
      day: weekdayName(rule.dayOfWeek),
      start: minutesToClock(rule.startMinute),
      end: minutesToClock(rule.endMinute),
    });
    map.set(rule.ownerId, list);
  }
  return map;
}

async function doctorCard(row: Rec, idMap: Map<string, number>, slots: Map<string, { day: string; start: string; end: string }[]>) {
  const user = (row.user || {}) as Rec;
  const userId = String(row.userId || user.id || "");
  const reviews = Array.isArray((user.reviewsReceived as unknown[]) || null) ? (user.reviewsReceived as { rating?: number }[]) : [];
  const rating = reviews.length ? reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / reviews.length : 0;
  const pd = (row.professionalData || {}) as Rec;
  const personal = (pd.personal || {}) as Rec;
  const consultation = (pd.consultation || {}) as Rec;
  const languages = Array.isArray(personal.languages) ? (personal.languages as unknown[]).map(String).join(", ") : "";
  const windows = slots.get(userId) || [];
  return {
    id: idMap.get(userId) || 0,
    fullName: user.name || "Doctor",
    specialization: row.specialization || "",
    city: row.city || "",
    locationText: row.clinicAddress || row.city || "",
    consultationFee: rupeesFromMinor(Number(row.feeOnlineMinor || row.feeInPersonMinor || 0)),
    videoFee: rupeesFromMinor(Number(row.feeOnlineMinor || 0)),
    chatFee: Number(consultation.feeChat || 0),
    callFee: rupeesFromMinor(Number(row.feeOnlineMinor || 0)),
    rating: Math.round(rating * 10) / 10,
    reviewCount: reviews.length,
    qualification: row.qualifications || "",
    experienceYears: row.experienceYears || 0,
    hospitalName: row.clinicName || "",
    clinicAddress: row.clinicAddress || "",
    consultationModes: String(row.modes || "BOTH") === "BOTH" ? ["VIDEO", "IN_PERSON"] : [String(row.modes || "VIDEO")],
    languages,
    availabilitySlots: windows,
    slotDurationMinutes: Number(consultation.durationMinutes || 30),
    bufferMinutes: Number(consultation.bufferMinutes || 0),
    breakStart: consultation.breakStart || "",
    breakEnd: consultation.breakEnd || "",
    blockedDates: Array.isArray(consultation.blockedDates) ? (consultation.blockedDates as unknown[]).join(",") : "",
    isOnline: false,
    favourite: false,
    bio: row.bio || "",
    profilePhotoPath: personal.avatarFileId ? `/api/media/${personal.avatarFileId}` : "",
  };
}

async function mapDoctors(result: { items?: Rec[] }) {
  const items = result.items || [];
  const ids = items.map((item) => String(item.userId || ""));
  const [idMap, slots] = await Promise.all([publicIds("doctor", ids), availabilityFor(ids)]);
  return Promise.all(items.map((item) => doctorCard(item, idMap, slots)));
}

function doctorMode(raw: string): "ONLINE" | "IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT" {
  const value = raw.toUpperCase();
  if (value.includes("CHAT")) return "CHAT";
  if (value.includes("AUDIO") || value === "CALL") return "AUDIO";
  if (value.includes("PERSON") || value.includes("CLINIC")) return "IN_PERSON";
  if (value.includes("ONLINE") && !value.includes("VIDEO")) return "ONLINE";
  return "VIDEO";
}

async function bookMatchedDoctor(member: User, doctorUserId: string, appointmentTime: string, modeRaw: string, idempotencyKey: string) {
  const target = parseLocalAppointment(appointmentTime);
  if (!target) throw new AppError("Choose a valid appointment time.", 400, "INVALID_SLOT");
  const slots = await doctorSlots(doctorUserId);
  const match = nearestSlot(slots, target);
  if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
  return bookDoctor({
    member,
    doctorUserId,
    startsAt: match.start.toISOString(),
    mode: doctorMode(modeRaw),
    idempotencyKey,
  });
}

async function paymentPayload(order: {
  id: string;
  amountMinor: number;
  currency: string;
  provider: string;
  providerOrderId: string | null;
  bookingId: string | null;
}) {
  const bookingAlias = order.bookingId ? await publicId("booking", order.bookingId) : null;
  if (order.provider === "RAZORPAY" && order.providerOrderId) {
    return {
      orderId: order.providerOrderId,
      paymentOrderId: order.id,
      key: process.env.RAZORPAY_KEY_ID || "",
      amount: order.amountMinor,
      currency: order.currency || "INR",
      provider: "RAZORPAY",
      bookingId: bookingAlias,
      appointmentId: bookingAlias,
    };
  }
  return {
    orderId: order.id,
    paymentOrderId: order.id,
    key: "sandbox",
    amount: order.amountMinor,
    currency: order.currency || "INR",
    provider: "SANDBOX",
    proof: sandboxProof(order.id),
    bookingId: bookingAlias,
    appointmentId: bookingAlias,
  };
}

async function appointmentCards(rows: Rec[], doctorKey: "provider" | "member") {
  const ids = rows.map((row) => String(row.id));
  const idMap = await publicIds("booking", ids);
  const people = rows.map((row) => String(((row[doctorKey] || {}) as Rec).id || ""));
  const personMap = await publicIds(doctorKey === "provider" ? "doctor" : "user", people);
  return rows.map((row) => {
    const person = (row[doctorKey] || {}) as Rec;
    const profile = (person.doctorProfile || {}) as Rec;
    return {
      id: idMap.get(String(row.id)) || 0,
      appointmentTime: row.startsAt,
      status: row.status,
      consultationType: row.mode,
      amount: rupeesFromMinor(Number(row.amountMinor || 0)),
      needsPayment: row.status === "PENDING_PAYMENT",
      canCancel: row.status === "CONFIRMED" || row.status === "PENDING" || row.status === "PENDING_PAYMENT",
      canReschedule: row.status === "CONFIRMED",
      canReview: row.status === "COMPLETED" && !row.review,
      clientName: person.name || "",
      doctor: {
        id: personMap.get(String(person.id || "")) || 0,
        fullName: person.name || profile.specialization || "Doctor",
        specialization: profile.specialization || "",
        city: profile.city || "",
      },
    };
  });
}

async function syncEmergency(userId: string) {
  const first = await prisma.trustedContact.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
  await prisma.memberProfile.upsert({
    where: { userId },
    create: {
      userId,
      emergencyName: first?.name || null,
      emergencyPhone: first?.phone || null,
      emergencyRelationship: first?.relation || null,
    },
    update: {
      emergencyName: first?.name || null,
      emergencyPhone: first?.phone || null,
      emergencyRelationship: first?.relation || null,
    },
  });
}

async function contactCard(row: { id: string; name: string; phone: string; email: string | null; relation: string | null; whatsapp: string | null; notifySms: boolean; notifyEmail: boolean; notifyCall: boolean; notifyWhatsapp: boolean }) {
  return {
    id: await publicId("contact", row.id),
    name: row.name,
    phone: row.phone,
    email: row.email || "",
    relation: row.relation || "",
    whatsappNumber: row.whatsapp || row.phone,
    canReceiveSMS: row.notifySms,
    canReceiveEmail: row.notifyEmail,
    canReceiveCall: row.notifyCall,
    canReceiveWhatsApp: row.notifyWhatsapp,
  };
}

function isPublicCatalog(method: string, a?: string, b?: string, c?: string, d?: string) {
  if (method !== "GET") return false;
  if (a === "doctors" && b !== "provider" && b !== "appointments" && c !== "chat") return true;
  if (a === "marketplace" && b === "providers") return true;
  if (a === "lawyers") return true;
  if (a === "fitness" && (b === "trainers" || b === "classes") && d !== "book") return true;
  if (a === "glow" && (b === "salons" || b === "services")) return true;
  if (a === "martial-arts" && b === "centres") return true;
  if (a === "women-events" && b !== "registrations" && b !== "host") return true;
  return false;
}

export async function handleMobileApi(request: Request, path: string[]): Promise<unknown> {
  const method = request.method.toUpperCase();
  const key = `${method} ${path.join("/")}`;
  const [a, b, c, d] = path;

  if (isDeferredMobilePath(path)) {
    throw new AppError(deferredMessage(path), 410, "MOBILE_DEFERRED");
  }
  if (a === "investor" && (path.includes("create-order") || path.includes("verify-payment") || path.includes("withdraw") || b === "subscribe")) {
    throw new AppError(deferredMessage(["investor", "subscribe"]), 410, "MOBILE_DEFERRED");
  }
  if (a === "entrepreneur" && (b === "payout" || b === "meetings" || b === "chat" || path.includes("commission"))) {
    throw new AppError("Direct funding chat, meetings, and payouts stay with the administrator. They are not available in the mobile app.", 410, "MOBILE_DEFERRED");
  }

  if (key === "GET auth/health") return { status: "ok" };
  if (key === "GET auth/otp/phone-status") {
    return { available: false, message: "SMS OTP is not configured. Use email verification." };
  }
  if (key === "POST auth/otp/send-phone") {
    throw new AppError("SMS OTP is not configured on this server.", 503, "SMS_UNAVAILABLE");
  }

  const body = method === "GET" || method === "DELETE" ? {} : await readBody(request);
  const ip = clientIp(request);

  if (key === "POST auth/otp/send-email") {
    return requestUserRegistrationOtp(str(body, "email"), ip);
  }
  if (key === "POST auth/otp/verify-email") {
    return verifyUserRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  }
  if (key === "POST auth/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerUserAccount({
      name: str(body, "fullName", "name"),
      email,
      phone: str(body, "phoneNumber", "phone"),
      city: str(body, "city", "homeAddress") || "Not provided",
      gender: memberGender(str(body, "gender")),
      dateOfBirth: str(body, "dob", "dateOfBirth") || undefined,
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "user-register"),
      clientIp: ip,
    });
    return finishRegistration(String(created.userId), request, created.message);
  }
  if (key === "POST auth/login") return loginRole(request, body, ["MEMBER"]);
  if (key === "POST auth/forgot-password") {
    const email = str(body, "email");
    if (!email) throw new AppError("Please enter your email address.", 400, "VALIDATION_ERROR");
    await forgotPassword(email);
    return { message: "If an account exists for that email, a reset link has been sent." };
  }
  if (key === "POST auth/logout" || key.endsWith("/logout")) {
    await revokeBearerSession();
    await clearSession().catch(() => undefined);
    return { message: "Signed out." };
  }

  if (key === "POST doctors/provider/otp/send-email") return requestDoctorRegistrationOtp(str(body, "email"), ip);
  if (key === "POST doctors/provider/otp/verify-email") return verifyDoctorRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST doctors/provider/register-quick" || key === "POST doctors/provider/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerAccount({
      name: str(body, "fullName", "name"),
      email,
      phone: str(body, "phoneNumber", "phone"),
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "doctor-register"),
      role: "DOCTOR",
      clientIp: ip,
    });
    return finishRegistration(String(created.userId), request, "Your doctor account has been created.");
  }
  if (key === "POST doctors/provider/login") return loginRole(request, body, ["DOCTOR"]);

  if (key === "POST marketplace/provider/otp/send-email") return requestLawyerRegistrationOtp(str(body, "email"), ip);
  if (key === "POST marketplace/provider/otp/verify-email") return verifyLawyerRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST marketplace/provider/register-quick" || key === "POST marketplace/provider/register") {
    const email = str(body, "email").toLowerCase();
    const barCouncilId = str(body, "barCouncilId", "barId");
    if (!barCouncilId) throw new AppError("Bar Council ID is required.", 400, "VALIDATION_ERROR");
    const created = await registerLawyerAccount({
      name: str(body, "fullName", "name"),
      barCouncilId,
      phone: str(body, "phoneNumber", "phone"),
      email,
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "lawyer-register"),
      clientIp: ip,
    });
    return finishRegistration(String(created.userId), request, created.message);
  }
  if (key === "POST marketplace/provider/login") return loginRole(request, body, ["LAWYER"]);

  if (key === "POST fitness/trainer/otp/send-email") return requestTrainerRegistrationOtp(str(body, "email"), ip);
  if (key === "POST fitness/trainer/otp/verify-email") return verifyTrainerRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST fitness/trainer/register-quick" || key === "POST fitness/trainer/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerTrainerAccount({
      name: str(body, "fullName", "name"),
      phone: str(body, "phoneNumber", "phone"),
      email,
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "trainer-register"),
      clientIp: ip,
    });
    return finishRegistration(String(created.userId), request, "Your trainer account has been created.");
  }
  if (key === "POST fitness/trainer/login") return loginRole(request, body, ["FITNESS_TRAINER"]);

  if (key === "POST glow/provider/otp/send-email") return requestGlowRegistrationOtp(str(body, "email"), ip);
  if (key === "POST glow/provider/otp/verify-email") return verifyGlowRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST glow/provider/register/salon" || key === "POST glow/provider/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerGlowAccount({
      name: str(body, "fullName", "name"),
      salonName: str(body, "salonName", "businessName") || undefined,
      providerType: str(body, "providerType").toUpperCase() === "INDEPENDENT" ? "INDEPENDENT" : "SALON",
      phone: str(body, "phoneNumber", "phone"),
      email,
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "glow-register"),
      clientIp: ip,
    });
    return finishRegistration(String((created as { userId?: string }).userId || ""), request, "Your Glow Space account has been created.");
  }
  if (key === "POST glow/provider/login/salon" || key === "POST glow/provider/login") return loginRole(request, body, ["SALON_OWNER"]);
  if (key === "POST glow/provider/login/stylist") return loginRole(request, body, ["STYLIST"]);

  if (key === "POST martial-arts/centre/otp/send-email") return requestCentreRegistrationOtp(str(body, "email"), ip);
  if (key === "POST martial-arts/centre/otp/verify-email") return verifyCentreRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST martial-arts/centre/register-quick" || key === "POST martial-arts/centre/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerCentreAccount({
      centreName: str(body, "centreName", "name") || "Martial Arts Centre",
      name: str(body, "fullName", "ownerName", "name"),
      phone: str(body, "phoneNumber", "phone"),
      email,
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "centre-register"),
      clientIp: ip,
    });
    return finishRegistration(String((created as { userId?: string }).userId || ""), request, "Your centre account has been created.");
  }
  if (key === "POST martial-arts/centre/login") return loginRole(request, body, ["MARTIAL_ARTS_CENTRE"]);

  if (key === "POST women-events/host/otp/send-email") return requestEventHostRegistrationOtp(str(body, "email"), ip);
  if (key === "POST women-events/host/otp/verify-email") return verifyEventHostRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST women-events/host/register-quick" || key === "POST women-events/host/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerEventHostAccount({
      name: str(body, "fullName", "name"),
      email,
      phone: str(body, "phoneNumber", "phone"),
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "event-host-register"),
      clientIp: ip,
    });
    return finishRegistration(String((created as { userId?: string }).userId || ""), request, "Your event host account has been created.");
  }
  if (key === "POST women-events/host/login") return loginRole(request, body, ["EVENT_HOST"]);

  if (key === "POST entrepreneur/otp/send-email") return requestEntrepreneurRegistrationOtp(str(body, "email"), ip);
  if (key === "POST entrepreneur/otp/verify-email") return verifyEntrepreneurRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST entrepreneur/register-quick" || key === "POST entrepreneur/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerEntrepreneurAccount({
      name: str(body, "fullName", "name"),
      email,
      phone: str(body, "phoneNumber", "phone"),
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "ENTREPRENEUR_REGISTRATION"),
      clientIp: ip,
    });
    return finishRegistration(String((created as { userId?: string }).userId || ""), request, "Your entrepreneur account has been created.");
  }
  if (key === "POST entrepreneur/login") return loginRole(request, body, ["ENTREPRENEUR"]);

  if (key === "POST investor/otp/send-email") return requestInvestorRegistrationOtp(str(body, "email"), ip);
  if (key === "POST investor/otp/verify-email") return verifyInvestorRegistrationOtp(str(body, "email"), str(body, "otp", "code"));
  if (key === "POST investor/register-quick" || key === "POST investor/register") {
    const email = str(body, "email").toLowerCase();
    const created = await registerInvestorAccount({
      name: str(body, "fullName", "name"),
      email,
      phone: str(body, "phoneNumber", "phone"),
      password: str(body, "password"),
      confirmPassword: str(body, "confirmPassword") || str(body, "password"),
      emailVerificationToken: await registrationProof(email, "INVESTOR_REGISTRATION"),
      clientIp: ip,
    });
    return finishRegistration(String((created as { userId?: string }).userId || ""), request, "Your investor account has been created.");
  }
  if (key === "POST investor/login") return loginRole(request, body, ["INVESTOR"]);
  if (key === "POST admin/login" || key === "POST martial-arts/admin/login") {
    return loginRole(request, body, ["ADMIN", "SUPER_ADMIN"]);
  }

  if (key === "GET locations/countries") {
    return { countries: getCountries().map((country) => country.name) };
  }
  if (key === "GET locations/states") {
    const url = new URL(request.url);
    return { states: getStates(url.searchParams.get("country") || "India") };
  }
  if (key === "GET locations/districts") {
    const url = new URL(request.url);
    return { districts: getDistricts(url.searchParams.get("country") || "India", url.searchParams.get("state") || "") };
  }
  if (a === "pincode" && b && method === "GET") {
    return lookupPincode(b);
  }

  const session = await getCurrentUser();
  if (!session && !isPublicCatalog(method, a, b, c, d)) {
    throw new AppError("Sign in to continue.", 401, "UNAUTHENTICATED");
  }
  const user = session ?? ({ id: "", role: "MEMBER" } as User);

  if (key === "GET me" || key === "GET auth/me") {
    const profile = await prisma.memberProfile.findUnique({ where: { userId: user.id } });
    return {
      userId: await publicId("user", user.id),
      name: user.name,
      fullName: user.name,
      email: user.email,
      phone: user.phone,
      phoneNumber: user.phone,
      role: user.role,
      status: user.status,
      city: profile?.city || "",
      gender: profile?.gender || "",
      homeAddress: profile?.mapAddress || "",
      profilePhoto: profile?.avatarKey ? `/api/media/${profile.avatarKey}` : "",
      ...(await moduleStatus(user.id, moduleForRole(user.role))),
    };
  }
  if (key === "PUT me") {
    const phone = str(body, "phoneNumber", "phone");
    if (phone) {
      const clash = await prisma.user.findFirst({ where: { phone, NOT: { id: user.id } } });
      if (clash) throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
    const name = str(body, "fullName", "name");
    if (name) await prisma.user.update({ where: { id: user.id }, data: { name, ...(phone ? { phone } : {}) } });
    else if (phone) await prisma.user.update({ where: { id: user.id }, data: { phone } });
    if (user.role === "MEMBER") {
      await prisma.memberProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          city: str(body, "city") || null,
          mapAddress: str(body, "homeAddress") || null,
          gender: str(body, "gender") ? memberGender(str(body, "gender")) : null,
          dateOfBirth: str(body, "dob") ? new Date(str(body, "dob")) : null,
        },
        update: {
          ...(str(body, "city") ? { city: str(body, "city") } : {}),
          ...(str(body, "homeAddress") ? { mapAddress: str(body, "homeAddress") } : {}),
          ...(str(body, "gender") ? { gender: memberGender(str(body, "gender")) } : {}),
          ...(str(body, "dob") ? { dateOfBirth: new Date(str(body, "dob")) } : {}),
        },
      });
    }
    return { message: "Profile saved.", name: name || user.name };
  }
  if (key === "POST me/photo") return uploadAvatar(request, user.id);
  if (key === "GET me/dashboard") {
    const summary = user.role === "MEMBER" ? await memberSummary(user.id) : null;
    return {
      name: user.name,
      unreadBroadcastCount: summary?.notifications || 0,
      pendingRequestCount: summary?.upcoming.length || 0,
      recentBroadcasts: [],
      isWorker: false,
    };
  }
  if (key === "GET me/trusted-contacts") {
    const rows = await prisma.trustedContact.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
    return { contacts: await Promise.all(rows.map(contactCard)) };
  }
  if (key === "POST me/trusted-contacts") {
    if (user.role !== "MEMBER") throw new AppError("Emergency contacts belong on a member profile.", 403, "FORBIDDEN");
    const created = await prisma.trustedContact.create({
      data: {
        userId: user.id,
        name: str(body, "name"),
        phone: str(body, "phone", "phoneNumber"),
        email: str(body, "email") || null,
        relation: str(body, "relation", "relationship") || null,
        whatsapp: str(body, "whatsappNumber") || null,
        notifySms: Boolean(body.canReceiveSMS),
        notifyEmail: Boolean(body.canReceiveEmail),
        notifyCall: Boolean(body.canReceiveCall),
        notifyWhatsapp: Boolean(body.canReceiveWhatsApp),
      },
    });
    await syncEmergency(user.id);
    return { contact: await contactCard(created), message: "Contact saved." };
  }
  if (a === "me" && b === "trusted-contacts" && c && method === "PUT") {
    if (user.role !== "MEMBER") throw new AppError("Emergency contacts belong on a member profile.", 403, "FORBIDDEN");
    const id = await resolveId("contact", c);
    const existing = await prisma.trustedContact.findFirst({ where: { id, userId: user.id } });
    if (!existing) throw new AppError("Contact not found.", 404, "NOT_FOUND");
    const updated = await prisma.trustedContact.update({
      where: { id },
      data: {
        name: str(body, "name") || existing.name,
        phone: str(body, "phone", "phoneNumber") || existing.phone,
        email: body.email !== undefined ? str(body, "email") || null : existing.email,
        relation: body.relation !== undefined || body.relationship !== undefined ? str(body, "relation", "relationship") || null : existing.relation,
        whatsapp: body.whatsappNumber !== undefined ? str(body, "whatsappNumber") || null : existing.whatsapp,
        notifySms: body.canReceiveSMS !== undefined ? Boolean(body.canReceiveSMS) : existing.notifySms,
        notifyEmail: body.canReceiveEmail !== undefined ? Boolean(body.canReceiveEmail) : existing.notifyEmail,
        notifyCall: body.canReceiveCall !== undefined ? Boolean(body.canReceiveCall) : existing.notifyCall,
        notifyWhatsapp: body.canReceiveWhatsApp !== undefined ? Boolean(body.canReceiveWhatsApp) : existing.notifyWhatsapp,
      },
    });
    await syncEmergency(user.id);
    return { contact: await contactCard(updated), message: "Contact updated." };
  }
  if (a === "me" && b === "trusted-contacts" && c && method === "DELETE") {
    const id = await resolveId("contact", c);
    await prisma.trustedContact.deleteMany({ where: { id, userId: user.id } });
    await syncEmergency(user.id);
    return { message: "Contact removed." };
  }

  if (key === "GET sos/active") {
    const active = await getActiveSos(user.id);
    if (!active) return { success: true, active: false };
    const sosId = await publicId("sos", active.id);
    const contactsAccepted = active.contactAlerts.filter((a) => a.responseStatus === "ACCEPTED").length;
    return {
      success: true,
      active: true,
      sosId,
      status: active.status,
      activatedAt: active.activatedAt,
      latitude: active.latitude,
      longitude: active.longitude,
      locationAvailable: active.locationAvailable,
      mapsLink: active.mapsLink,
      lastLocationAt: active.lastLocationAt,
      autoCallPhone: active.autoCallPhone,
      contactsNotified: active.contactAlerts.length,
      contactsAccepted,
      volunteersAlerted: 0,
    };
  }

  if (key === "POST sos/trigger") {
    const triggered = await triggerSos(user.id, {
      latitude: body.latitude,
      longitude: body.longitude,
      accuracy: body.accuracy,
      idempotencyKey: str(body, "idempotencyKey") || undefined,
      isTest: Boolean(body.isTest),
    });
    const sosId = await publicId("sos", triggered.session.id);
    return {
      success: true,
      sosId,
      alertId: sosId,
      status: triggered.session.status,
      activatedAt: triggered.session.activatedAt,
      locationAvailable: triggered.session.locationAvailable,
      contactsNotified: triggered.session.contactAlerts.length,
      volunteersAlerted: 0,
      autoCallPhone: triggered.session.autoCallPhone,
      mapsLink: triggered.session.mapsLink,
      smsConfigured: triggered.smsConfigured,
      alreadyActive: triggered.alreadyActive,
      whatsappShares: triggered.whatsappShares,
      message: triggered.alreadyActive
        ? "Resumed existing active SOS session."
        : triggered.session.contactAlerts.length > 0
          ? "SOS session activated and emergency contact alerts processed."
          : "SOS session activated. Add trusted contacts to notify them.",
    };
  }

  if (a === "sos" && b === "status" && c && method === "GET") {
    const sessionId = await resolveId("sos", c);
    const s = await getSosStatus(user.id, sessionId);
    const sosId = await publicId("sos", s.id);
    const contactsAccepted = s.contactAlerts.filter((item) => item.responseStatus === "ACCEPTED").length;
    const contactsRejected = s.contactAlerts.filter((item) => item.responseStatus === "REJECTED").length;
    const contactsPending = s.contactAlerts.filter((item) => item.responseStatus === "PENDING").length;
    return {
      success: true,
      sosId,
      status: s.status,
      activatedAt: s.activatedAt,
      endedAt: s.endedAt,
      endedBy: s.endedBy,
      latitude: s.latitude,
      longitude: s.longitude,
      accuracy: s.accuracy,
      locationAvailable: s.locationAvailable,
      mapsLink: s.mapsLink,
      lastLocationAt: s.lastLocationAt,
      locationCount: s._count.locations,
      totalContacts: s.contactAlerts.length,
      contactsAccepted,
      contactsRejected,
      contactsPending,
      isEscalated: s.status === "ESCALATED",
      autoCallPhone: s.autoCallPhone,
      audioPath: s.audioFileId ? `/api/files/${s.audioFileId}` : null,
      videoPath: s.videoFileId ? `/api/files/${s.videoFileId}` : null,
      evidenceCount: s.evidence.length,
      smsConfigured: false,
      contacts: s.contactAlerts.map((item) => ({
        name: item.contactName,
        relation: item.relation,
        phone: item.contactPhone,
        status: item.responseStatus,
        deliveryStatus: item.deliveryStatus,
        deliveryNote: item.deliveryNote,
        channel: item.channel,
        notifiedAt: item.notifiedAt,
        respondedAt: item.respondedAt,
        message: item.responseMessage,
      })),
      volunteers: [],
      volunteersAlerted: 0,
      volunteersAccepted: 0,
      volunteersDeclined: 0,
      volunteersPending: 0,
    };
  }

  if (a === "sos" && b === "cancel" && c && method === "POST") {
    const sessionId = await resolveId("sos", c);
    const res = await cancelSos(user.id, sessionId, str(body, "reason"));
    return {
      success: true,
      alreadyEnded: res.alreadyEnded,
      status: res.session.status,
      endedAt: res.session.endedAt,
      message: res.alreadyEnded ? "SOS session already ended." : "SOS session ended.",
    };
  }

  if (a === "sos" && b === "location" && c && method === "POST") {
    const sessionId = await resolveId("sos", c);
    const res = await recordSosLocation(user.id, sessionId, {
      latitude: body.latitude,
      longitude: body.longitude,
      accuracy: body.accuracy,
      sequence: body.sequence,
      recordedAt: body.recordedAt ?? body.timestamp,
      isOfflineSync: body.isOfflineSync,
    });
    return {
      success: true,
      sosId: await publicId("sos", res.session.id),
      latitude: res.session.latitude,
      longitude: res.session.longitude,
      mapsLink: res.session.mapsLink,
      ignoredAsStale: res.ignoredAsStale,
      message: res.ignoredAsStale ? "Stale location update recorded." : "Location updated.",
    };
  }

  if (key === "GET sos/history") {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") || 1);
    const limit = Number(url.searchParams.get("limit") || 20);
    const data = await getSosHistory(user.id, page, limit);
    const ids = await publicIds("sos", data.sessions.map((s) => s.id));
    return {
      success: true,
      total: data.total,
      page: data.page,
      limit: data.limit,
      history: data.sessions.map((s) => ({
        sosId: ids.get(s.id),
        status: s.status,
        activatedAt: s.activatedAt,
        endedAt: s.endedAt,
        endedBy: s.endedBy,
        locationAvailable: s.locationAvailable,
        latitude: s.latitude,
        longitude: s.longitude,
        mapsLink: s.mapsLink,
        contactsNotified: s.contactAlerts.length,
        contactsAccepted: s.contactAlerts.filter((a) => a.responseStatus === "ACCEPTED").length,
        locationCount: s._count.locations,
        evidenceCount: s._count.evidence,
        hasAudio: Boolean(s.audioFileId),
        hasVideo: Boolean(s.videoFileId),
      })),
    };
  }

  if (key === "GET sos/incoming") {
    const alerts = await getIncomingSosAlerts(user.id);
    const ids = await publicIds("sos", alerts.map((a) => a.sessionId));
    return {
      success: true,
      alerts: alerts.map((a) => ({
        sosId: ids.get(a.sessionId),
        senderName: a.session.user.name,
        senderPhone: a.session.user.phone || "",
        latitude: a.session.latitude,
        longitude: a.session.longitude,
        locationAvailable: a.session.locationAvailable,
        mapsLink: a.session.mapsLink,
        status: a.session.status,
        responseStatus: a.responseStatus,
        activatedAt: a.session.activatedAt,
      })),
    };
  }

  if (a === "sos" && b === "incoming" && c && d === "respond" && method === "POST") {
    const sessionId = await resolveId("sos", c);
    const actionRaw = str(body, "action").toUpperCase();
    if (actionRaw !== "ACCEPT" && actionRaw !== "REJECT") {
      throw new AppError("Action must be ACCEPT or REJECT.", 400, "INVALID_ACTION");
    }
    const updated = await respondToIncomingSos(user.id, sessionId, actionRaw, str(body, "message"));
    return {
      success: true,
      sosId: await publicId("sos", sessionId),
      responseStatus: updated.responseStatus,
    };
  }

  if (a === "sos" && b === "track" && c && method === "GET") {
    const sessionId = await resolveId("sos", c);
    const tracked = await trackSosForResponder(user.id, sessionId);
    const s = tracked.session;
    return {
      success: true,
      active: s.status === "ACTIVE" || s.status === "ACCEPTED" || s.status === "ESCALATED",
      status: s.status,
      senderName: s.user.name,
      latitude: s.latitude,
      longitude: s.longitude,
      locationAvailable: s.locationAvailable,
      mapsLink: s.mapsLink,
      lastLocationAt: s.lastLocationAt,
      isStale: tracked.isStale,
    };
  }

  if (a === "sos" && b && c === "proof" && method === "POST") {
    const sessionId = await resolveId("sos", b);
    const form = await request.formData();
    const file = form.get("file");
    const kind = String(form.get("kind") || "video");
    if (!(file instanceof File)) throw new AppError("Choose a media file to upload.", 400, "INVALID_FILE");
    const bytes = Buffer.from(await file.arrayBuffer());
    const saved = await attachSosEvidence(
      user.id,
      sessionId,
      {
        bytes,
        mimeType: file.type || (kind === "audio" ? "audio/mp4" : "video/mp4"),
        fileName: file.name || (kind === "audio" ? "sos_audio.m4a" : "sos_video.mp4"),
      },
      kind,
    );
    return {
      success: true,
      url: `/api/files/${saved.fileId}`,
      kind: saved.kind.toLowerCase(),
    };
  }

  if (key === "GET landing/notifications" || key === "GET notifications") {
    const items = await prisma.notification.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const ids = await publicIds("notification", items.map((item) => item.id));
    return {
      notifications: items.map((item) => ({
        id: ids.get(item.id),
        title: item.title,
        body: item.body,
        message: item.body,
        type: item.type,
        source: item.type,
        createdAt: item.createdAt,
        read: Boolean(item.readAt),
      })),
      unread: items.filter((item) => !item.readAt).length,
    };
  }
  if (key === "POST landing/notifications/read" || key === "POST notifications/read-all") {
    await prisma.notification.updateMany({
      where: { userId: user.id, archivedAt: null, readAt: null },
      data: { readAt: new Date() },
    });
    return { message: "Notifications marked read." };
  }

  if (a === "doctors" && !b && method === "GET") {
    const listed = await listDoctors(new URL(request.url).searchParams);
    return { doctors: await mapDoctors(listed as { items?: Rec[] }) };
  }
  if (a === "doctors" && b && !c && method === "GET" && b !== "appointments" && b !== "provider") {
    const doctorUserId = await resolveId("doctor", b);
    const listed = await listDoctors(new URLSearchParams());
    const match = ((listed as { items?: Rec[] }).items || []).find((item) => String(item.userId) === doctorUserId);
    if (!match) throw new AppError("Doctor not found.", 404, "NOT_FOUND");
    const cards = await mapDoctors({ items: [match] });
    return { doctor: cards[0] };
  }
  if (a === "doctors" && b && c === "appointments" && !d && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const doctorUserId = await resolveId("doctor", b);
    const created = await bookMatchedDoctor(
      member,
      doctorUserId,
      str(body, "appointmentTime", "startsAt"),
      str(body, "consultationType", "mode") || "VIDEO",
      `mobile:doctor:${member.id}:${doctorUserId}:${str(body, "appointmentTime")}`,
    );
    const order = (created as { paymentOrder?: Parameters<typeof paymentPayload>[0] | null }).paymentOrder;
    return {
      ...(order ? await paymentPayload(order) : {}),
      appointmentId: await publicId("booking", created.id),
      status: created.status,
      message: created.status === "CONFIRMED" ? "Appointment confirmed." : "Complete payment to confirm this appointment.",
    };
  }
  if (key === "GET doctors/appointments/me") {
    const rows = await memberAppointments((await requireUser(["MEMBER"])).id);
    return { appointments: await appointmentCards(rows as unknown as Rec[], "provider") };
  }
  if (a === "doctors" && b === "appointments" && c && d === "cancel" && method === "POST") {
    const bookingId = await resolveId("booking", c);
    await changeBookingStatus({ bookingId, actorId: user.id, actorIsProvider: user.role === "DOCTOR", next: "CANCELLED", reason: str(body, "reason") });
    return { message: "Appointment cancelled.", status: "CANCELLED" };
  }
  if (a === "doctors" && b === "appointments" && c && d === "reschedule" && method === "POST") {
    const bookingId = await resolveId("booking", c);
    const target = parseLocalAppointment(str(body, "appointmentTime"));
    if (!target) throw new AppError("Choose a valid appointment time.", 400, "INVALID_SLOT");
    await rescheduleBooking({ bookingId, memberId: user.id, startsAt: target, endsAt: new Date(target.getTime() + 30 * 60 * 1000) });
    return { message: "Appointment rescheduled." };
  }
  if (a === "doctors" && b && c === "reviews" && method === "GET") {
    const doctorUserId = await resolveId("doctor", b);
    const reviews = await prisma.review.findMany({
      where: { subjectUserId: doctorUserId, module: "DOCTORS" },
      include: { author: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const ids = await publicIds("review", reviews.map((item) => item.id));
    return {
      reviews: reviews.map((item) => ({
        id: ids.get(item.id),
        rating: item.rating,
        comment: item.comment,
        userName: item.author.name,
        createdAt: item.createdAt,
      })),
    };
  }
  if (a === "doctors" && b && c === "reviews" && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const doctorUserId = await resolveId("doctor", b);
    const booking = await prisma.booking.findFirst({
      where: { memberId: member.id, providerId: doctorUserId, module: "DOCTORS", status: "COMPLETED", review: { is: null } },
      orderBy: { startsAt: "desc" },
    });
    if (!booking) throw new AppError("A completed consultation is required before leaving a review.", 409, "REVIEW_NOT_ALLOWED");
    await createReview(member.id, booking.id, Number(body.rating || 0), str(body, "comment"));
    return { message: "Review submitted." };
  }
  if (a === "doctors" && b && c === "chat" && method === "GET") {
    const doctorUserId = await resolveId("doctor", b);
    const conversation = await openOrCreateDoctorConversation(user.id, doctorUserId);
    const detail = await getConversation(user.id, conversation.id);
    return { messages: await messageCards(detail.messages || [], user.id) };
  }
  if (a === "doctors" && b && c === "chat" && method === "POST") {
    const doctorUserId = await resolveId("doctor", b);
    const conversation = await openOrCreateDoctorConversation(user.id, doctorUserId);
    await sendMessage(user.id, conversation.id, str(body, "message", "body"));
    return { message: "Message sent." };
  }
  if (key === "GET doctors/provider/me" || key === "GET doctors/provider/profile") {
    const doctor = await requireUser(["DOCTOR"]);
    const profile = await prisma.doctorProfile.findUnique({ where: { userId: doctor.id } });
    const status = await moduleStatus(doctor.id, "DOCTORS");
    const appointments = await providerAppointments(doctor.id);
    const notifications = await prisma.notification.findMany({ where: { userId: doctor.id, archivedAt: null }, orderBy: { createdAt: "desc" }, take: 20 });
    return {
      doctor: profile
        ? {
            id: await publicId("doctor", doctor.id),
            fullName: doctor.name,
            specialization: profile.specialization,
            city: profile.city,
            ...(status),
          }
        : { fullName: doctor.name, ...status },
      profile: { fullName: doctor.name, ...status, ...(profile || {}) },
      appointments: await appointmentCards(appointments as unknown as Rec[], "member"),
      notifications,
      online: false,
      ...status,
    };
  }
  if ((key === "PUT doctors/provider/profile" || key === "POST doctors/provider/profile") && user.role === "DOCTOR") {
    const draft = doctorDraftProfileSchema.parse({
      isDraft: true,
      doctorName: str(body, "fullName", "doctorName") || user.name,
      phone: str(body, "phone", "phoneNumber") || user.phone || "",
      specialization: str(body, "specialization"),
      qualifications: str(body, "qualification", "qualifications"),
      registrationNumber: str(body, "registrationNumber"),
      experienceYears: Number(body.experienceYears || 0),
      clinicName: str(body, "hospitalName", "clinicName"),
      clinicAddress: str(body, "clinicAddress"),
      city: str(body, "city"),
      bio: str(body, "bio"),
      feeInPerson: String(body.consultationFee ?? body.feeInPerson ?? "0"),
      feeOnline: String(body.videoFee ?? body.feeOnline ?? body.consultationFee ?? "0"),
      modes: "BOTH",
    });
    try {
      await saveDoctorProfile(user.id, draft, undefined, { isDraft: true, doctorName: draft.doctorName, phone: draft.phone });
    } catch (error) {
      raise(error);
    }
    return { message: "Doctor profile saved.", ...(await moduleStatus(user.id, "DOCTORS")) };
  }
  if (key === "POST doctors/provider/submit-verification") {
    await requireUser(["DOCTOR"]);
    await submitForReview(user.id, "DOCTORS");
    return { message: "Verification submitted for review.", ...(await moduleStatus(user.id, "DOCTORS")) };
  }
  if (key === "POST doctors/provider/online" || (key === "POST provider/online" && user.role === "DOCTOR")) {
    await setDoctorManualAvailability(user.id, Boolean(body.online));
    return { online: Boolean(body.online) };
  }

  if ((a === "marketplace" && b === "providers" && !c && method === "GET") || (a === "lawyers" && !b && method === "GET")) {
    const params = new URL(request.url).searchParams;
    if (params.get("category") && params.get("category") !== "WOMEN_LAWYER" && a === "marketplace") {
      throw new AppError("That marketplace category is outside the current mobile release. Women Lawyers remain available.", 410, "MOBILE_DEFERRED");
    }
    // Flutter sends category=WOMEN_LAWYER as the catalog kind. The lawyer service treats category as a practice area.
    if (a === "lawyers" || params.get("category") === "WOMEN_LAWYER") params.delete("category");
    const listed = await listLawyers(params);
    const items = ((listed as { items?: Rec[] }).items || []);
    const ids = items.map((item) => String(item.userId || ""));
    const idMap = await publicIds("lawyer", ids);
    return {
      providers: items.map((item) => {
        const person = (item.user || {}) as Rec;
        return {
          id: idMap.get(String(item.userId)) || 0,
          fullName: person.name || "Lawyer",
          name: person.name || "Lawyer",
          practiceAreas: item.practiceAreas || "",
          category: "WOMEN_LAWYER",
          isLawyer: true,
          city: item.city || "",
          locationText: item.officeAddress || item.city || "",
          consultationFee: rupeesFromMinor(Number(item.feeOnlineMinor || item.feeMinor || 0)),
          experienceYears: item.experienceYears || 0,
          rating: 0,
        };
      }),
    };
  }
  if (a === "marketplace" && b === "providers" && c && d === "bookings" && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const lawyerUserId = await resolveId("lawyer", c);
    const target = parseLocalAppointment(str(body, "appointmentTime", "startsAt", "bookingDate"));
    if (!target) throw new AppError("Choose a valid appointment time.", 400, "INVALID_SLOT");
    const slots = await lawyerSlots(lawyerUserId);
    const match = nearestSlot(slots, target);
    if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
    const mode = str(body, "consultationType", "mode").toUpperCase().includes("PERSON") ? "IN_PERSON" : "ONLINE";
    const created = await bookLawyer({
      member,
      lawyerUserId,
      startsAt: match.start.toISOString(),
      mode,
      matterDescription: str(body, "notes", "reason"),
      idempotencyKey: `mobile:lawyer:${member.id}:${lawyerUserId}:${match.start.toISOString()}`,
    });
    return { bookingId: await publicId("booking", created.id), status: created.status };
  }
  if (key === "GET marketplace/bookings/me") {
    const rows = await myConsultations((await requireUser(["MEMBER"])).id);
    const list = Array.isArray(rows) ? rows : ((rows as { items?: Rec[] }).items || []);
    const ids = await publicIds("booking", list.map((item) => String((item as Rec).id || "")));
    return {
      bookings: list.map((item) => {
        const row = item as Rec;
        const provider = (row.provider || {}) as Rec;
        return {
          id: ids.get(String(row.id)) || 0,
          status: row.status,
          appointmentTime: row.startsAt,
          provider: { fullName: provider.name || "Lawyer", category: "WOMEN_LAWYER", isLawyer: true },
        };
      }),
    };
  }

  if (a === "fitness" && b === "trainers" && !c && method === "GET") {
    const listed = await listTrainers(new URL(request.url).searchParams);
    const items = (listed as { items?: Rec[] }).items || [];
    const ids = await publicIds("trainer", items.map((item) => String(item.userId || "")));
    return {
      trainers: items.map((item) => {
        const person = (item.user || {}) as Rec;
        return {
          id: ids.get(String(item.userId)) || 0,
          fullName: person.name || "Trainer",
          name: person.name || "Trainer",
          specializations: item.specializations || "",
          city: item.city || "",
          locationText: item.city || "",
          consultationFee: rupeesFromMinor(Number(item.sessionFeeMinor || item.startingPriceMinor || 0)),
          sessionFees: rupeesFromMinor(Number(item.sessionFeeMinor || item.startingPriceMinor || 0)),
          experienceYears: item.experienceYears || 0,
          rating: 0,
        };
      }),
    };
  }
  if (a === "fitness" && b === "trainers" && c && d === "bookings" && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const trainerUserId = await resolveId("trainer", c);
    const target = parseLocalAppointment(str(body, "startsAt", "appointmentTime"));
    if (!target) throw new AppError("Choose a valid session time.", 400, "INVALID_SLOT");
    const slots = await trainerSlots(trainerUserId);
    const match = nearestSlot(slots as { start: Date }[], target);
    if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
    const created = await bookTrainerSession({
      member,
      trainerUserId,
      startsAt: match.start.toISOString(),
      mode: str(body, "mode").toUpperCase().includes("PERSON") ? "IN_PERSON" : "ONLINE",
      idempotencyKey: `mobile:fitness:${member.id}:${trainerUserId}:${match.start.toISOString()}`,
    });
    return { bookingId: await publicId("booking", created.id), status: created.status };
  }
  if (key === "GET fitness/bookings/me") {
    const mine = await myFitness(user.id);
    const ids = await publicIds("booking", mine.bookings.map((item) => item.id));
    return {
      bookings: mine.bookings.map((item) => ({
        id: ids.get(item.id),
        status: item.status,
        startsAt: item.startsAt,
        trainerName: item.provider.name,
        amount: rupeesFromMinor(item.amountMinor),
      })),
    };
  }
  if (key === "GET fitness/classes") {
    const classes = await listClasses();
    const ids = await publicIds("class", classes.map((item) => item.id));
    return {
      classes: classes.map((item) => ({
        id: ids.get(item.id),
        title: item.title,
        fee: rupeesFromMinor(item.feeMinor),
        startsAt: item.startsAt,
        capacity: item.capacity,
      })),
    };
  }
  if (a === "fitness" && b === "classes" && c && d === "book" && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const classId = await resolveId("class", c);
    const created = await bookClass(member, classId, `mobile:class:${member.id}:${classId}`);
    return { bookingId: await publicId("booking", created.booking.id), status: created.booking.status };
  }
  if (key === "POST fitness/book-package") {
    const member = await requireUser(["MEMBER"]);
    const packageId = await resolveId("package", str(body, "packageId"));
    return purchasePackage(member, packageId);
  }

  if (a === "glow" && b === "salons" && !c && method === "GET") {
    const listed = await listSalons(new URL(request.url).searchParams);
    const items = (listed as { items?: Rec[] }).items || [];
    const ids = await publicIds("salon", items.map((item) => String(item.id)));
    return {
      salons: items.map((item) => ({
        id: ids.get(String(item.id)) || 0,
        name: item.name,
        city: item.city,
        locationText: item.city,
        primarySpecialization: item.primarySpecialization,
        rating: item.ratingAverage || 0,
        startingPrice: rupeesFromMinor(Number(item.startingPriceMinor || 0)),
      })),
    };
  }
  if (a === "glow" && b === "salons" && c && !d && method === "GET") {
    const salon = await getSalon(await resolveId("salon", c));
    const services = Array.isArray((salon as { services?: Rec[] }).services) ? (salon as { services: Rec[] }).services : [];
    const serviceIds = await publicIds("glowService", services.map((item) => String(item.id)));
    return {
      salon: {
        id: await publicId("salon", salon.id),
        name: salon.name,
        city: salon.city,
        services: services.map((service) => ({
          id: serviceIds.get(String(service.id)),
          name: service.name,
          durationMinutes: service.durationMinutes,
          price: rupeesFromMinor(Number(service.priceMinor || 0)),
        })),
      },
    };
  }
  if (key === "POST glow/bookings") {
    const member = await requireUser(["MEMBER"]);
    const serviceId = await resolveId("glowService", str(body, "itemId"));
    const service = await prisma.salonService.findUnique({ where: { id: serviceId } });
    if (!service) throw new AppError("That service was not found.", 404, "NOT_FOUND");
    const when = parseLocalAppointment(`${str(body, "bookingDate")} ${str(body, "preferredTime")}`);
    if (!when) throw new AppError("Choose a valid appointment time.", 400, "INVALID_SLOT");
    const slots = await salonSlots(service.salonId, service.id);
    const match = nearestSlot(slots, when);
    if (!match) throw new AppError("That time is not available.", 409, "SLOT_UNAVAILABLE");
    const created = await bookSalon({
      member,
      salonId: service.salonId,
      serviceId: service.id,
      startsAt: match.start.toISOString(),
      idempotencyKey: `mobile:glow:${member.id}:${service.id}:${match.start.toISOString()}`,
    });
    return { bookingId: await publicId("booking", created.id), status: created.status };
  }
  if (key === "GET glow/bookings/me") {
    const rows = await memberGlowBookings(user.id);
    const list = Array.isArray(rows) ? rows : [];
    const ids = await publicIds("booking", list.map((item) => String((item as { id: string }).id)));
    return { bookings: list.map((item) => ({ ...(item as object), id: ids.get(String((item as { id: string }).id)) })) };
  }
  if (key === "POST glow/provider/submit-verification" || key === "POST glow/provider/submit") {
    await requireUser(["SALON_OWNER"]);
    await submitForReview(user.id, "GLOW_SPACE");
    return { message: "Glow Space profile submitted.", ...(await moduleStatus(user.id, "GLOW_SPACE")) };
  }
  if (key === "POST provider/online" && user.role === "SALON_OWNER") {
    await setGlowAccepting(user.id, Boolean(body.online));
    return { online: Boolean(body.online) };
  }

  if (a === "martial-arts" && b === "centres" && !c && method === "GET") {
    const listed = await listCentres(new URL(request.url).searchParams);
    const ids = await publicIds("centre", listed.items.map((item) => item.id));
    return {
      centres: listed.items.map((item) => {
        const programFees = (item.programs || []).map((program) => program.feeMinor).filter((fee) => fee > 0);
        const batchFees = (item.programs || [])
          .flatMap((program) => program.batches || [])
          .map((batch) => batch.monthlyFeeMinor)
          .filter((fee): fee is number => typeof fee === "number" && fee > 0);
        const fees = batchFees.length ? batchFees : programFees;
        const batchCount = (item.programs || []).reduce((count, program) => count + (program.batches?.length || 0), 0);
        const min = fees.length ? Math.min(...fees) : null;
        const max = fees.length ? Math.max(...fees) : null;
        return {
          id: ids.get(item.id),
          name: item.name,
          city: item.city,
          locationText: item.city,
          minFee: min == null ? null : rupeesFromMinor(min),
          maxFee: max == null ? null : rupeesFromMinor(max),
          batchCount,
        };
      }),
    };
  }
  if (a === "martial-arts" && b === "centres" && c && !d && method === "GET") {
    const centre = await getCentre(await resolveId("centre", c));
    const programs = centre.programs || [];
    const batches = programs.flatMap((program) => program.batches || []);
    const batchIds = await publicIds("batch", batches.map((batch) => batch.id));
    return {
      centre: {
        id: await publicId("centre", centre.id),
        name: centre.name,
        city: centre.city,
        programs: programs.map((program) => ({
          id: program.id,
          name: program.title,
          batches: (program.batches || []).map((batch) => ({
            id: batchIds.get(batch.id),
            name: batch.name,
            fee: rupeesFromMinor(batch.monthlyFeeMinor),
          })),
        })),
      },
    };
  }
  if (key === "POST martial-arts/enroll") {
    const member = await requireUser(["MEMBER"]);
    const batchId = await resolveId("batch", str(body, "batchId"));
    const created = await enroll(member, batchId);
    return { enrollmentId: await publicId("enrollment", created.enrollment.id), status: created.enrollment.status };
  }
  if (key === "GET martial-arts/my-enrollments") {
    const rows = await myEnrollments(user.id);
    const ids = await publicIds("enrollment", rows.map((item) => item.id));
    return { enrollments: rows.map((item) => ({ ...item, id: ids.get(item.id), enrollmentId: ids.get(item.id) })) };
  }
  if (key === "POST martial-arts/centre/submit-verification") {
    await requireUser(["MARTIAL_ARTS_CENTRE"]);
    await submitForReview(user.id, "MARTIAL_ARTS");
    return { message: "Centre profile submitted.", ...(await moduleStatus(user.id, "MARTIAL_ARTS")) };
  }

  if (a === "women-events" && !b && method === "GET") {
    const listed = await listEvents(new URL(request.url).searchParams);
    const ids = await publicIds("event", listed.items.map((item) => item.id));
    return {
      events: listed.items.map((item) => mobileEventView(item, ids.get(item.id) || 0)),
    };
  }
  if (a === "women-events" && b && b !== "registrations" && b !== "categories" && b !== "host" && !c && method === "GET") {
    const event = await getEvent(await resolveId("event", b));
    const view = mobileEventView(event, await publicId("event", event.id));
    if (session?.role === "MEMBER" && session.id) {
      const mine = (await myRegistrations(session.id)).find((row) => row.eventId === event.id && row.status === "CONFIRMED");
      if (mine) {
        return {
          event: {
            ...view,
            alreadyRegistered: true,
            myPaid: true,
            myStatus: mine.status,
            myTicketCode: mine.ticketCode,
            qrToken: mine.ticketToken,
            qrDataUrl: mine.qrDataUrl,
            myRegistrationId: await publicId("registration", mine.id),
          },
        };
      }
    }
    return { event: view };
  }
  if (a === "women-events" && b && c === "register" && method === "POST") {
    const member = await requireUser(["MEMBER"]);
    const eventId = await resolveId("event", b);
    const event = await getEvent(eventId);
    const ticket = event.tickets[0];
    if (!ticket) throw new AppError("This event has no tickets.", 409, "SOLD_OUT");
    const created = await registerForEvent(member, eventId, ticket.id, 1);
    return {
      registrationId: await publicId("registration", created.registration.id),
      status: created.registration.status,
      paymentRequired: Boolean(created.payment),
      amount: created.payment ? rupeesFromMinor(created.payment.amountMinor) : 0,
      ticketCode: created.ticketToken ? formatTicketCode(created.registration.id) : null,
      qrToken: created.ticketToken,
      qrDataUrl: created.qrDataUrl,
    };
  }
  if (key === "GET women-events/registrations/me") {
    const rows = await myRegistrations(user.id);
    const ids = await publicIds("registration", rows.map((item) => item.id));
    return { registrations: rows.map((item) => ({ ...item, id: ids.get(item.id) })) };
  }
  if (a === "women-events" && b === "registrations" && c && d === "cancel" && method === "POST") {
    await cancelRegistration(user.id, await resolveId("registration", c));
    return { message: "Registration cancelled." };
  }
  if (key === "GET women-events/categories") return { categories: [] };
  if (key === "POST women-events/host/submit-verification") {
    await requireUser(["EVENT_HOST"]);
    await submitForReview(user.id, "EVENTS");
    return { message: "Event host profile submitted.", ...(await moduleStatus(user.id, "EVENTS")) };
  }

  if (key === "GET entrepreneur/me" || key === "GET entrepreneur/profile") {
    await requireUser(["ENTREPRENEUR"]);
    const data = await getEntrepreneurDashboardData(user.id);
    const proposals = await publicIds("proposal", data.proposals.map((item) => item.id));
    return {
      entrepreneur: { fullName: user.name, ...(await moduleStatus(user.id, "ENTREPRENEURS")) },
      proposals: data.proposals.map((item) => ({ ...item, id: proposals.get(item.id) })),
      interests: data.interests.map((item) => ({
        id: item.id,
        status: item.status,
        proposalTitle: item.proposal?.title,
        investorName: "Verified Investor (Admin Mediated)",
      })),
      approvedInvestors: [],
      funding: data.stats,
      questions: [],
      canCreateProposal: true,
      message: "Investor identities stay private. Introductions are handled by an administrator.",
    };
  }
  if (key === "PUT entrepreneur/profile" || key === "POST entrepreneur/profile") {
    await requireUser(["ENTREPRENEUR"]);
    const parsed = entrepreneurDraftSaveSchema.parse({
      personal: { fullName: str(body, "fullName", "name") || user.name, ...(body.personal as Rec || {}) },
      business: { businessName: str(body, "businessName"), category: str(body, "category"), ...(body.business as Rec || {}) },
      location: (body.location as Rec) || undefined,
      contact: (body.contact as Rec) || undefined,
    });
    await saveEntrepreneurDraft(user.id, parsed);
    return { message: "Entrepreneur profile saved." };
  }
  if (key === "POST entrepreneur/submit-verification") {
    await requireUser(["ENTREPRENEUR"]);
    await submitForReview(user.id, "ENTREPRENEURS");
    return { message: "Profile submitted for review.", ...(await moduleStatus(user.id, "ENTREPRENEURS")) };
  }
  if (key === "POST entrepreneur/proposals" || (a === "entrepreneur" && b === "proposals" && c && method === "PUT")) {
    await requireUser(["ENTREPRENEUR"]);
    const existing = c ? await resolveId("proposal", c) : undefined;
    let parsed: z.infer<typeof fullProposalSchema>;
    try {
      parsed = fullProposalSchema.parse({
        id: existing,
        title: str(body, "title", "businessName"),
        businessName: str(body, "businessName", "title"),
        category: str(body, "category", "businessCategory") || "General",
        summary: str(body, "summary", "description", "overview"),
        problem: str(body, "problem", "problemStatement"),
        solution: str(body, "solution", "productService"),
        targetMarket: str(body, "targetMarket", "targetCustomers"),
        businessModel: str(body, "businessModel", "revenueModel"),
        stage: str(body, "stage") || "Idea Stage",
        fundingInr: Number(body.fundingInr ?? body.fundingAmount ?? body.amount ?? 0),
        useOfFunds: str(body, "useOfFunds", "fundUtilization"),
        pitchDeckFileId: str(body, "pitchDeckFileId"),
        submit: body.submit !== false && Boolean(str(body, "pitchDeckFileId")),
      });
    } catch (error) {
      raise(error);
    }
    const { saveEntrepreneurProposal } = await import("@/server/services/funding-service");
    const saved = await saveEntrepreneurProposal(user.id, parsed);
    return { proposal: { id: await publicId("proposal", saved.id) }, message: parsed.submit ? "Proposal submitted." : "Proposal draft saved. A pitch deck is required before submission." };
  }
  if (key === "GET entrepreneur/investors/approved") {
    await requireUser(["ENTREPRENEUR"]);
    return { investors: [], message: "Investor identities are private. An administrator mediates introductions." };
  }

  if (key === "GET investor/me" || key === "GET investor/marketplace" || key === "GET investor/profile") {
    const investor = await requireUser(["INVESTOR"]);
    const listed = await exploreOpportunities(investor.id, new URL(request.url).searchParams);
    const ids = await publicIds("proposal", listed.items.map((item) => item.id));
    return {
      proposals: listed.items.map((item) => ({
        ...item,
        id: ids.get(item.id),
        funding: rupeesFromMinor(item.fundingMinor),
      })),
      investor: { fullName: investor.name, ...(await moduleStatus(investor.id, "INVESTORS")) },
      ...(await moduleStatus(investor.id, "INVESTORS")),
    };
  }
  if (a === "investor" && b === "proposals" && c && !d && method === "GET") {
    const investor = await requireUser(["INVESTOR"]);
    const proposal = await getProposalForInvestor(investor.id, await resolveId("proposal", c));
    return { proposal: { ...proposal, id: await publicId("proposal", proposal.id) } };
  }
  if (key === "POST investor/invest") {
    const investor = await requireUser(["INVESTOR"]);
    const proposalId = await resolveId("proposal", str(body, "proposalId", "id"));
    let interest: ReturnType<typeof expressInterestSchema.parse>;
    try {
      interest = expressInterestSchema.parse({
        proposedAmountInr: Number(body.amount ?? body.proposedAmountInr ?? 0) || undefined,
        message: str(body, "message") || undefined,
      });
    } catch (error) {
      raise(error);
    }
    const saved = await submitInvestorInterest(investor.id, proposalId, interest);
    return { message: "Interest sent to the administrator for review.", interestId: saved.id };
  }
  if (key === "PUT investor/profile" || key === "POST investor/profile") {
    await requireUser(["INVESTOR"]);
    const parsed = investorDraftSaveSchema.parse(body.personal ? body : { personal: { fullName: str(body, "fullName", "name") || user.name } });
    await saveInvestorDraft(user.id, parsed);
    return { message: "Investor profile saved." };
  }
  if (key === "POST investor/submit-verification") {
    await requireUser(["INVESTOR"]);
    await submitForReview(user.id, "INVESTORS");
    return { message: "Investor profile submitted.", ...(await moduleStatus(user.id, "INVESTORS")) };
  }

  if (key === "POST provider/online" && user.role === "LAWYER") {
    await setLawyerOnlineStatus(user.id, Boolean(body.online));
    return { online: Boolean(body.online) };
  }
  if (key === "POST marketplace/provider/submit-verification") {
    await requireUser(["LAWYER"]);
    await submitForReview(user.id, "LAWYERS");
    return { message: "Lawyer profile submitted.", ...(await moduleStatus(user.id, "LAWYERS")) };
  }
  if (key === "POST fitness/trainer/submit-verification") {
    await requireUser(["FITNESS_TRAINER"]);
    await submitForReview(user.id, "FITNESS");
    return { message: "Trainer profile submitted.", ...(await moduleStatus(user.id, "FITNESS")) };
  }

  if (key === "GET admin/dashboard-stats") {
    await requireUser(["ADMIN", "SUPER_ADMIN"]);
    const overview = await adminOverview();
    return { stats: overview, message: "Use the website admin console for approvals. Mobile shows the same records." };
  }

  if (key === "POST payment/create-order" || key === "POST payments/create-order") {
    return createMobileOrder(request, user, body);
  }
  if (key === "POST payment/verify" || key === "POST payments/verify") {
    return verifyMobilePayment(user, body);
  }
  if (key === "GET payment/config") {
    return {
      provider: process.env.RAZORPAY_KEY_ID ? "RAZORPAY" : "SANDBOX",
      key: process.env.RAZORPAY_KEY_ID || "",
      currency: "INR",
    };
  }

  throw new AppError(deferredMessage(path), 410, "MOBILE_DEFERRED");
}

function moduleForRole(role: UserRole): ModuleKey {
  const map: Partial<Record<UserRole, ModuleKey>> = {
    DOCTOR: "DOCTORS",
    LAWYER: "LAWYERS",
    FITNESS_TRAINER: "FITNESS",
    SALON_OWNER: "GLOW_SPACE",
    STYLIST: "GLOW_SPACE",
    MARTIAL_ARTS_CENTRE: "MARTIAL_ARTS",
    EVENT_HOST: "EVENTS",
    ENTREPRENEUR: "ENTREPRENEURS",
    INVESTOR: "INVESTORS",
  };
  return map[role] || "DOCTORS";
}

async function lookupPincode(pin: string) {
  if (!/^[1-9]\d{5}$/.test(pin)) return { address: "" };
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return { address: "" };
    const payload = (await response.json()) as { Status?: string; PostOffice?: { Name?: string; District?: string; State?: string }[] }[];
    const office = payload?.[0]?.PostOffice?.[0];
    if (!office) return { address: "" };
    return { address: [office.Name, office.District, office.State, pin].filter(Boolean).join(", ") };
  } catch {
    return { address: "" };
  }
}

async function uploadAvatar(request: Request, userId: string) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("Choose a profile photo.", 400, "VALIDATION_ERROR");
  const bytes = Buffer.from(await file.arrayBuffer());
  const saved = await savePrivateFile({
    ownerId: userId,
    bytes,
    mimeType: file.type || "image/jpeg",
    fileName: file.name || "avatar.jpg",
    purpose: "avatar",
    visibility: "PUBLIC",
  });
  await prisma.memberProfile.upsert({
    where: { userId },
    create: { userId, avatarKey: saved.id },
    update: { avatarKey: saved.id },
  });
  return { profilePhoto: `/api/media/${saved.id}`, message: "Photo saved." };
}

async function messageCards(messages: { id: string; body: string; senderId: string; createdAt: Date }[], viewerId: string) {
  const ids = await publicIds("message", messages.map((item) => item.id));
  return messages.map((item) => ({
    id: ids.get(item.id),
    message: item.body,
    senderType: item.senderId === viewerId ? "ME" : "THEM",
    createdAt: item.createdAt,
  }));
}

async function createMobileOrder(request: Request, user: User, body: Rec) {
  const type = str(body, "type").toUpperCase();
  if (type === "DOCTOR") {
    const member = await requireUser(["MEMBER"]);
    const doctorUserId = await resolveId("doctor", str(body, "targetId", "doctorId"));
    const created = await bookMatchedDoctor(
      member,
      doctorUserId,
      str(body, "appointmentTime"),
      str(body, "consultationType") || "VIDEO",
      request.headers.get("idempotency-key") || `mobile:doctor-pay:${member.id}:${doctorUserId}:${str(body, "appointmentTime")}`,
    );
    const order = (created as { paymentOrder?: Parameters<typeof paymentPayload>[0] | null }).paymentOrder;
    if (!order) return { appointmentId: await publicId("booking", created.id), status: created.status, message: "No payment is due." };
    return paymentPayload(order);
  }
  const order = await findOwnedPayment(user, body, type);
  if (!order) {
    throw new AppError("Payment order not found. Start the booking again.", 404, "NOT_FOUND");
  }
  return paymentPayload(order);
}

async function findOwnedPayment(user: User, body: Rec, type: string) {
  const bookingRaw = type === "LAWYER_BOOKING" ? str(body, "bookingId", "targetId") : str(body, "bookingId");
  if (bookingRaw && (type === "GLOW_BOOKING" || type === "FITNESS" || type === "LAWYER_BOOKING" || type === "")) {
    const bookingId = await resolveId("booking", bookingRaw);
    return prisma.paymentOrder.findFirst({ where: { bookingId, userId: user.id } });
  }
  const enrollmentRaw = str(body, "enrollmentId");
  if (enrollmentRaw && (type === "MARTIAL_ARTS" || type === "")) {
    const enrollmentId = await resolveId("enrollment", enrollmentRaw);
    return prisma.paymentOrder.findFirst({ where: { enrollmentId, userId: user.id } });
  }
  const registrationRaw = str(body, "registrationId");
  if (registrationRaw && (type === "WOMEN_EVENT" || type === "EVENT" || type === "")) {
    const registrationId = await resolveId("registration", registrationRaw);
    return prisma.paymentOrder.findFirst({ where: { registrationId, userId: user.id } });
  }
  return null;
}

async function verifyMobilePayment(user: User, body: Rec) {
  if (str(body, "provider") === "SANDBOX" || str(body, "proof")) {
    const orderId = str(body, "paymentOrderId", "orderId");
    const order = await confirmSandboxPayment(user.id, orderId, str(body, "proof"));
    return {
      status: "Confirmed",
      paymentStatus: order.status,
      appointmentId: order.bookingId ? await publicId("booking", order.bookingId) : null,
    };
  }
  const razorpayOrderId = str(body, "razorpay_order_id", "razorpayOrderId");
  const order = await prisma.paymentOrder.findFirst({ where: { providerOrderId: razorpayOrderId, userId: user.id } });
  if (!order) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
  const paid = await verifyRazorpayCheckout({
    userId: user.id,
    orderId: order.id,
    razorpayOrderId,
    razorpayPaymentId: str(body, "razorpay_payment_id", "razorpayPaymentId"),
    razorpaySignature: str(body, "razorpay_signature", "razorpaySignature"),
  });
  return {
    status: "Confirmed",
    paymentStatus: paid.status,
    appointmentId: paid.bookingId ? await publicId("booking", paid.bookingId) : null,
  };
}
