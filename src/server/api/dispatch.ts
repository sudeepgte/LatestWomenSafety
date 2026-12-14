import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { parsePortalHeader } from "@/lib/portal-auth";
import { sandboxProof } from "@/server/services/payment-service";
import { getAdminSosSessionDetail, listAdminSosSessions, resolveAdminSosSession } from "@/server/services/sos-service";
import { requireAdmin, requireUser, toPublicUser } from "@/server/auth/session";
import { clearSession } from "@/server/auth/session";
import { readJson } from "@/server/validate";
import { centreOtpRequestSchema, centreOtpVerifySchema, centreRegisterSchema, doctorOtpRequestSchema, doctorOtpVerifySchema, forgotSchema, glowOtpRequestSchema, glowOtpVerifySchema, glowRegisterSchema, lawyerOtpRequestSchema, lawyerOtpVerifySchema, lawyerRegisterSchema, loginSchema, otpRequestSchema, otpVerifySchema, profileSettingsSchema, registerSchema, resetSchema, trainerOtpRequestSchema, trainerOtpVerifySchema, trainerRegisterSchema, userOtpRequestSchema, userOtpVerifySchema, userRegisterSchema } from "@/validations/auth";
import { availabilitySchema, centreProfileSchema, doctorAvailabilitySchema, doctorDraftProfileSchema, doctorProfileSchema, entrepreneurProfileSchema, hostProfileSchema, investorProfileSchema, lawyerDraftProfileSchema, lawyerProfileSchema, trainerProfileSchema } from "@/validations/profiles";
import { forgotPassword, loginAccount, registerAccount, registerCentreAccount, registerEntrepreneurAccount, registerEventHostAccount, registerGlowAccount, registerInvestorAccount, registerLawyerAccount, registerTrainerAccount, registerUserAccount, requestCentreRegistrationOtp, requestDoctorRegistrationOtp, requestEntrepreneurRegistrationOtp, requestEventHostRegistrationOtp, requestGlowRegistrationOtp, requestInvestorRegistrationOtp, requestLawyerRegistrationOtp, requestOtp, requestTrainerRegistrationOtp, requestUserRegistrationOtp, resetPassword, verifyCentreRegistrationOtp, verifyDoctorRegistrationOtp, verifyEntrepreneurRegistrationOtp, verifyEventHostRegistrationOtp, verifyGlowRegistrationOtp, verifyInvestorRegistrationOtp, verifyLawyerRegistrationOtp, verifyOtp, verifyTrainerRegistrationOtp, verifyUserRegistrationOtp } from "@/server/services/auth-service";
import {
  getAdminInvestorDetail,
  getInvestorWorkspace,
  listAdminInvestors,
  revealInvestorSensitive,
  reviewInvestorProfile,
  saveInvestorDraft,
  submitInvestorProfile,
} from "@/server/services/investor-service";
import {
  investorDraftSaveSchema,
  investorOtpRequestSchema,
  investorOtpVerifySchema,
  investorRegisterSchema,
} from "@/validations/investor";
import * as funding from "@/server/services/funding-service";
import {
  agreementCreateSchema,
  expressInterestSchema,
  fullProposalSchema,
  refundDisputeSchema,
} from "@/validations/entrepreneur";
import { computeEventHostCompletion, eventHostOtpRequestSchema, eventHostOtpVerifySchema, eventHostRegisterSchema, type EventHostProfessionalData } from "@/lib/event-host-profile";
import { assessEntrepreneurProfile, mergeEntrepreneurProfile } from "@/lib/entrepreneur-profile";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";
import {
  getAdminEntrepreneurDetail,
  getEntrepreneurWorkspace,
  listAdminEntrepreneurs,
  revealEntrepreneurSensitive,
  reviewEntrepreneurProfile,
  saveEntrepreneurDraft,
  submitEntrepreneurProfile,
} from "@/server/services/entrepreneur-service";
import {
  entrepreneurDraftSaveSchema,
  entrepreneurOtpRequestSchema,
  entrepreneurOtpVerifySchema,
  entrepreneurRegisterSchema,
} from "@/validations/entrepreneur";
import { getPrescriptionWorkspace, listDoctors, getPublicDoctor, doctorSlots, bookDoctor, saveDoctorProfile, getDoctorOnboardingDraft, saveDoctorAvailability, memberAppointments, providerAppointments, addPrescription, updatePrescription, readPrescription, doctorPracticeSummary, doctorConsultationsQuery, doctorPrescriptionsQuery, doctorEarningsQuery, doctorPatientsQuery, doctorPatientDetail, assertDoctorApproved, assertDoctorProfileComplete, acknowledgeDoctorApprovalPopup } from "@/server/services/doctor-service";
import { getDoctorAvailabilitySnapshot, getDoctorsAvailabilitySnapshots, recordDoctorHeartbeat, setDoctorManualAvailability } from "@/server/services/doctor-availability-service";
import { generatePrescriptionPdfBuffer } from "@/server/services/prescription-pdf";
import {
  acknowledgeLawyerPopup,
  assertLawyerProfileComplete,
  attachMatterDocument,
  closeLegalMatter,
  getLawyerOnboardingDraft,
  getLawyerOnlineStatus,
  getLegalMatterDetails,
  getMemberLegalMatters,
  lawyerAppointmentAction,
  listLawyers,
  getPublicLawyer,
  lawyerSlots,
  bookLawyer,
  publishMatterClientUpdate,
  saveLawyerProfile,
  saveLawyerAvailability,
  setLawyerOnlineStatus,
  shareMatterDocument,
  updateLegalMatter,
  myConsultations,
} from "@/server/services/lawyer-service";
import { listTrainers, getTrainer, trainerSlots, bookTrainerSession, listClasses, bookClass, purchasePackage, saveTrainerProfile, saveTrainerAvailability, myFitness, addProgress, upsertClass, upsertPackage, deactivatePackage } from "@/server/services/fitness-service";
import { addBlockedDate, attachProfileMedia, bookSalon, deleteOffer, deletePackage, deleteService, deleteStylist, getGlowWorkspace, getSalon, glowGate, listSalons, listStylists, purchaseGlowPackage, removeBlockedDate, removeGalleryImage, reorderGallery, rescheduleGlowBooking, salonSlots, saveGalleryImage, saveGlowProfile, saveStylistSchedule, setCoverImage, setGlowAccepting, setOfferActive, setPackageActive, setServiceActive, setStylistActive, upsertOffer, upsertPackage as upsertGlowPackage, upsertService, upsertStylist } from "@/server/services/glow-service";
import { getGlowDashboard, glowFinance, glowReviews, listGlowCustomers, listProviderAppointments, memberGlowBookings } from "@/server/services/glow-dashboard-service";
import { listCentres, getCentre, enroll, myEnrollments, saveCentre, addProgram, addBatch, addInstructor, awardBelt } from "@/server/services/martial-service";
import {
  acknowledgeHostApprovalPopup,
  cancelRegistration,
  deleteDraftEvent,
  getEvent,
  getHostEvent,
  getHostOnboardingDraft,
  hostDashboardData,
  listEvents,
  listHostEvents,
  listHostNotifications,
  listHostRecentEvents,
  myRegistrations,
  registerForEvent,
  reviewEvent,
  saveEvent,
  saveEventWizard,
  saveHostProfile,
  scanEventTicket,
} from "@/server/services/event-service";
import { eventHostProfileSaveSchema, eventWizardPayloadSchema } from "@/validations/event-host";
import * as venture from "@/server/services/venture-service";
import { handleFitnessApi } from "@/server/api/fitness-routes";
import { handleMartialApi } from "@/server/api/martial-routes";
import { handleAdminOpsApi } from "@/server/api/admin-ops-routes";
import { handleCreatorHubApi } from "@/server/api/creator-hub-routes";
import { handleDoctorAdminApi } from "@/server/api/doctor-admin-routes";
import { handleLawyerAdminApi } from "@/server/api/lawyer-admin-routes";
import { issueCheckInCode, redeemCheckIn } from "@/server/services/checkin-service";
import { getConversation, listConversations, openOrCreateDoctorConversation, recordCallEvent, sendMessage, setBlocked } from "@/server/services/chat-service";
import { createReview, doctorReviewsDashboardQuery, doctorReviewsQuery, lawyerReviewsQuery, myReviews, replyToReview } from "@/server/services/review-service";
import { changeBookingStatus, rescheduleBooking } from "@/server/services/booking-service";
import { activePaymentProvider, attachProviderOrder, confirmSandboxPayment, createRefund, handleRazorpayWebhookEvent, verifyRazorpayCheckout } from "@/server/services/payment-service";
import { deleteVerificationDocument, getOwnedFile, readStoredFile, savePrivateFile } from "@/server/services/file-service";
import { getAuthorizedInvoicePdf, sendPaymentConfirmationEmailNow } from "@/server/services/invoice-service";
import { rateLimit } from "@/server/security/rate-limit";
import { getCountries, getDistricts, getStates } from "@/lib/locations";
import { submitForReview } from "@/server/services/verification-service";
import { moduleForRole, reviewVerification } from "@/server/services/verification-service";
import { adminOverview, createStaff, listUsers, listVerifications, setUserStatus } from "@/server/services/admin-service";
import { glowAdminOverview } from "@/server/services/glow-admin-service";
import { memberSummary } from "@/server/services/member-service";
import { audit } from "@/server/services/audit-service";
import { prisma } from "@/server/database/prisma";
import { isAdmin } from "@/lib/rbac";
import type { ModuleKey } from "@prisma/client";

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function search(request: Request) {
  return new URL(request.url).searchParams;
}

async function fileResponse(fileId: string, userId: string, admin: boolean) {
  const file = await getOwnedFile(fileId, userId, admin);
  const bytes = await readStoredFile(file.storageKey);
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function handleApi(request: Request, path: string[]): Promise<unknown> {
  const method = request.method;
  const [a, b, c, d] = path;
  const key = `${method} ${path.join("/")}`;
  const fitnessResult = await handleFitnessApi(request, path, method);
  if (fitnessResult !== undefined) return fitnessResult;
  const martialResult = await handleMartialApi(request, path, method);
  if (martialResult !== undefined) return martialResult;
  const doctorAdminResult = await handleDoctorAdminApi(request, path, method);
  if (doctorAdminResult !== undefined) return doctorAdminResult;
  const lawyerAdminResult = await handleLawyerAdminApi(request, path, method);
  if (lawyerAdminResult !== undefined) return lawyerAdminResult;
  const adminOpsResult = await handleAdminOpsApi(request, path, method);
  if (adminOpsResult !== undefined) return adminOpsResult;
  const creatorHubResult = await handleCreatorHubApi(request, path, method);
  if (creatorHubResult !== undefined) return creatorHubResult;

  if (key === "GET health") {
    const { getSystemHealth } = await import("@/server/services/health-service");
    const report = await getSystemHealth();
    return NextResponse.json(report, { status: report.ok ? 200 : 503 });
  }
  if (a === "media" && b && method === "GET") {
    const file = await prisma.uploadedFile.findFirst({ where: { id: b } });
    if (!file || !file.mimeType.startsWith("image/")) throw new AppError("Image not found.", 404, "NOT_FOUND");
    const bytes = await readStoredFile(file.storageKey);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": file.mimeType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }
  if (key === "GET ready") {
    const { checkDatabaseHealth, DatabaseUnavailableError } = await import("@/server/database/prisma");
    const health = await checkDatabaseHealth(2500);
    if (!health.ok) {
      throw new DatabaseUnavailableError(health.errorCode);
    }
    return { status: "ready", latencyMs: health.latencyMs };
  }
  if (key === "GET locations/countries") {
    return getCountries();
  }
  if (key === "GET locations/states") {
    const country = search(request).get("country") || "India";
    return getStates(country);
  }
  if (key === "GET locations/districts") {
    const country = search(request).get("country") || "India";
    const state = search(request).get("state") || "";
    return getDistricts(country, state);
  }
  if (key === "POST auth/register") {
    const body = await readJson(request, registerSchema);
    return registerAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/login") {
    const body = await readJson(request, loginSchema);
    const portal = body.portal ?? parsePortalHeader(request.headers.get("x-fdf-portal")) ?? "MEMBER";
    return loginAccount(body.email, body.password, clientIp(request), portal);
  }
  if (key === "POST auth/logout") {
    await clearSession();
    return { loggedOut: true };
  }
  if (key === "GET auth/me") {
    const user = await requireUser();
    const [verification, doctorProfile, lawyerProfile, memberProfile, martialCentre, eventHostProfile, entrepreneurProfile] = await Promise.all([
      prisma.verificationRequest.findFirst({ where: { userId: user.id }, include: { documents: true } }),
      user.role === "DOCTOR"
        ? prisma.doctorProfile.findUnique({ where: { userId: user.id } })
        : Promise.resolve(null),
      user.role === "LAWYER"
        ? prisma.lawyerProfile.findUnique({ where: { userId: user.id } })
        : Promise.resolve(null),
      user.role === "MEMBER"
        ? prisma.memberProfile.findUnique({ where: { userId: user.id } })
        : Promise.resolve(null),
      user.role === "MARTIAL_ARTS_CENTRE"
        ? prisma.martialCentre.findUnique({
          where: { ownerId: user.id },
          select: { id: true, name: true, centreType: true, address: true, city: true, pincode: true, philosophy: true, methodology: true },
        })
        : Promise.resolve(null),
      user.role === "EVENT_HOST"
        ? prisma.eventHostProfile.findUnique({ where: { userId: user.id } })
        : Promise.resolve(null),
      user.role === "ENTREPRENEUR"
        ? prisma.entrepreneurProfile.findUnique({ where: { userId: user.id } })
        : Promise.resolve(null),
    ]);
    const lawyerProfileComplete =
      user.role === "LAWYER"
        ? (verification?.status === "APPROVED" && user.status === "ACTIVE") ||
          isLawyerProfileComplete(lawyerProfile as Parameters<typeof isLawyerProfileComplete>[0]).complete
        : undefined;
    const doctorProfileComplete =
      user.role === "DOCTOR"
        ? Boolean(
          doctorProfile &&
          doctorProfile.specialization &&
          doctorProfile.qualifications &&
          doctorProfile.registrationNumber &&
          doctorProfile.clinicName &&
          doctorProfile.city,
        )
        : undefined;
    const centreProfileComplete =
      user.role === "MARTIAL_ARTS_CENTRE"
        ? Boolean(
          martialCentre &&
          martialCentre.name &&
          martialCentre.centreType &&
          martialCentre.address &&
          martialCentre.city &&
          martialCentre.pincode &&
          martialCentre.philosophy &&
          martialCentre.methodology,
        )
        : undefined;
    const eventHostCompletion =
      user.role === "EVENT_HOST"
        ? computeEventHostCompletion(
            (eventHostProfile?.professionalData as EventHostProfessionalData | null) ?? null,
            verification?.documents?.map((d) => ({ kind: d.kind, fileId: d.fileId })),
          )
        : undefined;
    const entrepreneurAssessment =
      user.role === "ENTREPRENEUR"
        ? assessEntrepreneurProfile(
            mergeEntrepreneurProfile(entrepreneurProfile?.professionalData, {
              fullName: user.name,
              email: user.email,
              phone: user.phone || "",
            }),
          )
        : undefined;
    return {
      user: toPublicUser(user),
      verification,
      doctorProfileComplete,
      lawyerProfileComplete,
      centreProfileComplete,
      memberProfile,
      eventHostProfileComplete: eventHostCompletion?.isComplete,
      eventHostCompletionPct: eventHostCompletion?.percentage,
      entrepreneurProfileComplete: entrepreneurAssessment?.readyToSubmit,
      entrepreneurCompletionPct: entrepreneurAssessment?.percentage,
    };
  }
  if (key === "PUT auth/me") {
    const user = await requireUser();
    const body = await readJson(request, profileSettingsSchema);
    const cleanPhone = body.phone?.trim() || null;
    if (cleanPhone) {
      const clash = await prisma.user.findFirst({ where: { phone: cleanPhone, NOT: { id: user.id } } });
      if (clash) throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name: body.name, phone: cleanPhone, timezone: body.timezone },
    });
    let memberProfile = null;
    if (user.role === "MEMBER") {
      const dobDate = body.dateOfBirth ? new Date(body.dateOfBirth) : null;
      const isComplete = Boolean(
        body.name.trim().length >= 2 &&
        cleanPhone &&
        /^\d{10}$/.test(cleanPhone) &&
        body.city?.trim() &&
        body.gender &&
        body.emergencyName?.trim() &&
        body.emergencyPhone?.trim() &&
        /^\d{10}$/.test(body.emergencyPhone.trim()) &&
        body.emergencyLocation?.trim() &&
        body.emergencyRelationship,
      );
      memberProfile = await prisma.memberProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          city: body.city?.trim() || null,
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          mapAddress: body.mapAddress?.trim() || null,
          gender: body.gender || null,
          dateOfBirth: dobDate && !Number.isNaN(dobDate.getTime()) ? dobDate : null,
          bio: body.bio?.trim() || null,
          avatarKey: body.avatarKey || null,
          emergencyName: body.emergencyName?.trim() || null,
          emergencyPhone: body.emergencyPhone?.trim() || null,
          emergencyLocation: body.emergencyLocation?.trim() || null,
          emergencyLatitude: body.emergencyLatitude ?? null,
          emergencyLongitude: body.emergencyLongitude ?? null,
          emergencyRelationship: body.emergencyRelationship || null,
          profileCompleted: isComplete,
        },
        update: {
          ...(body.city !== undefined ? { city: body.city.trim() || null } : {}),
          ...(body.latitude !== undefined ? { latitude: body.latitude } : {}),
          ...(body.longitude !== undefined ? { longitude: body.longitude } : {}),
          ...(body.mapAddress !== undefined ? { mapAddress: body.mapAddress.trim() || null } : {}),
          ...(body.gender !== undefined ? { gender: body.gender } : {}),
          ...(body.dateOfBirth !== undefined
            ? { dateOfBirth: dobDate && !Number.isNaN(dobDate.getTime()) ? dobDate : null }
            : {}),
          ...(body.bio !== undefined ? { bio: body.bio.trim() || null } : {}),
          ...(body.avatarKey !== undefined ? { avatarKey: body.avatarKey } : {}),
          ...(body.emergencyName !== undefined ? { emergencyName: body.emergencyName.trim() || null } : {}),
          ...(body.emergencyPhone !== undefined ? { emergencyPhone: body.emergencyPhone.trim() || null } : {}),
          ...(body.emergencyLocation !== undefined ? { emergencyLocation: body.emergencyLocation.trim() || null } : {}),
          ...(body.emergencyLatitude !== undefined ? { emergencyLatitude: body.emergencyLatitude } : {}),
          ...(body.emergencyLongitude !== undefined ? { emergencyLongitude: body.emergencyLongitude } : {}),
          ...(body.emergencyRelationship !== undefined
            ? { emergencyRelationship: body.emergencyRelationship || null }
            : {}),
          profileCompleted: isComplete,
        },
      });
    }
    return { user: toPublicUser(updated), memberProfile };
  }
  if (key === "POST auth/user-otp/request") {
    const body = await readJson(request, userOtpRequestSchema);
    return requestUserRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/user-otp/verify") {
    const body = await readJson(request, userOtpVerifySchema);
    return verifyUserRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/users/register") {
    const body = await readJson(request, userRegisterSchema);
    return registerUserAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/lawyer-otp/request") {
    const body = await readJson(request, lawyerOtpRequestSchema);
    return requestLawyerRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/lawyer-otp/verify") {
    const body = await readJson(request, lawyerOtpVerifySchema);
    return verifyLawyerRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/lawyer/register") {
    const body = await readJson(request, lawyerRegisterSchema);
    return registerLawyerAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/trainer-otp/request") {
    const body = await readJson(request, trainerOtpRequestSchema);
    return requestTrainerRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/trainer-otp/verify") {
    const body = await readJson(request, trainerOtpVerifySchema);
    return verifyTrainerRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/trainer/register") {
    const body = await readJson(request, trainerRegisterSchema);
    return registerTrainerAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/glow-otp/request") {
    const body = await readJson(request, glowOtpRequestSchema);
    return requestGlowRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/glow-otp/verify") {
    const body = await readJson(request, glowOtpVerifySchema);
    return verifyGlowRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/glow/register") {
    const body = await readJson(request, glowRegisterSchema);
    return registerGlowAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/centre-otp/request") {
    const body = await readJson(request, centreOtpRequestSchema);
    return requestCentreRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/centre-otp/verify") {
    const body = await readJson(request, centreOtpVerifySchema);
    return verifyCentreRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/centre/register") {
    const body = await readJson(request, centreRegisterSchema);
    return registerCentreAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/doctor-otp/request") {
    const body = await readJson(request, doctorOtpRequestSchema);
    return requestDoctorRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/doctor-otp/verify") {
    const body = await readJson(request, doctorOtpVerifySchema);
    return verifyDoctorRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/event-host-otp/request") {
    const body = await readJson(request, eventHostOtpRequestSchema);
    return requestEventHostRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/event-host-otp/verify") {
    const body = await readJson(request, eventHostOtpVerifySchema);
    return verifyEventHostRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/event-host/register") {
    const body = await readJson(request, eventHostRegisterSchema);
    return registerEventHostAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/entrepreneur-otp/request") {
    const body = await readJson(request, entrepreneurOtpRequestSchema);
    return requestEntrepreneurRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/entrepreneur-otp/verify") {
    const body = await readJson(request, entrepreneurOtpVerifySchema);
    return verifyEntrepreneurRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/entrepreneur/register") {
    const body = await readJson(request, entrepreneurRegisterSchema);
    return registerEntrepreneurAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/investor/otp/request") {
    const body = await readJson(request, investorOtpRequestSchema);
    return requestInvestorRegistrationOtp(body.email, clientIp(request));
  }
  if (key === "POST auth/investor/otp/verify") {
    const body = await readJson(request, investorOtpVerifySchema);
    return verifyInvestorRegistrationOtp(body.email, body.code);
  }
  if (key === "POST auth/investor/register") {
    const body = await readJson(request, investorRegisterSchema);
    return registerInvestorAccount({ ...body, clientIp: clientIp(request) });
  }
  if (key === "POST auth/otp/request") {
    const body = await readJson(request, otpRequestSchema);
    return requestOtp(body.email, body.purpose, clientIp(request));
  }
  if (key === "POST auth/otp/verify") {
    const body = await readJson(request, otpVerifySchema);
    return verifyOtp(body.email, body.code, body.purpose);
  }
  if (key === "POST auth/forgot-password") {
    const body = await readJson(request, forgotSchema);
    const originHeader = request.headers.get("origin");
    const origin = originHeader && /^https?:\/\//i.test(originHeader) ? originHeader : undefined;
    return forgotPassword(body.email, { resetPath: body.resetPath, origin });
  }
  if (key === "POST auth/reset-password") {
    const body = await readJson(request, resetSchema);
    return resetPassword(body.token, body.password);
  }
  if (key === "POST contact") {
    const body = await readJson(request, z.object({ name: z.string().min(2), email: z.string().email(), topic: z.string().min(2), message: z.string().min(10).max(2000) }));
    return prisma.contactMessage.create({ data: body });
  }
  if (key === "POST support") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ subject: z.string().min(3).max(120), body: z.string().min(10).max(4000) }));
    return prisma.supportTicket.create({ data: { userId: user.id, subject: body.subject, body: body.body } });
  }

  if (key === "GET doctors/availability") {
    const sp = search(request);
    const ids = (sp.get("ids") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return getDoctorsAvailabilitySnapshots(ids);
  }
  if (key === "GET doctors/provider/online-status") {
    const user = await requireUser(["DOCTOR"]);
    return getDoctorAvailabilitySnapshot(user.id);
  }
  if (key === "POST doctors/provider/online-status") {
    const user = await requireUser(["DOCTOR"]);
    const body = await readJson(request, z.object({ online: z.boolean() }));
    return setDoctorManualAvailability(user.id, body.online);
  }
  if (key === "POST doctors/provider/heartbeat") {
    const user = await requireUser(["DOCTOR"]);
    let active = true;
    try {
      const text = await request.text();
      if (text) {
        const parsed = JSON.parse(text) as { active?: boolean };
        if (typeof parsed.active === "boolean") active = parsed.active;
      }
    } catch {
      active = true;
    }
    return recordDoctorHeartbeat(user.id, active);
  }
  if (a === "doctors" && method === "GET" && !b) return listDoctors(search(request));
  if (a === "doctors" && b && c === "slots" && method === "GET") return doctorSlots(b);
  if (a === "doctors" && b && b !== "provider" && c === "appointments" && !d && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ startsAt: z.string(), mode: z.enum(["ONLINE", "IN_PERSON", "VIDEO", "AUDIO", "CHAT"]) }));
    return bookDoctor({ member: user, doctorUserId: b, startsAt: body.startsAt, mode: body.mode, idempotencyKey: request.headers.get("idempotency-key") || undefined });
  }
  if (a === "doctors" && b && !c && method === "GET" && b !== "appointments" && b !== "provider" && b !== "availability") return getPublicDoctor(b);
  if (key === "GET doctors/appointments/me") return memberAppointments((await requireUser(["MEMBER"])).id);
  if (key === "GET doctors/provider/draft") {
    const user = await requireUser(["DOCTOR"]);
    return getDoctorOnboardingDraft(user.id);
  }
  if ((key === "POST doctors/provider/profile" || key === "PUT doctors/provider/profile")) {
    const user = await requireUser(["DOCTOR"]);
    const raw = (await request.clone().json()) as Record<string, unknown>;
    const isDraft = Boolean(raw?.isDraft);
    if (isDraft) {
      const validatedDraft = doctorDraftProfileSchema.parse(raw);
      return saveDoctorProfile(user.id, validatedDraft, validatedDraft.professionalData, {
        isDraft: true,
        doctorName: validatedDraft.doctorName,
        phone: validatedDraft.phone,
      });
    }
    const validated = doctorProfileSchema.parse(raw);
    return saveDoctorProfile(
      user.id,
      validated,
      raw.professionalData as Record<string, unknown> | undefined,
      {
        isDraft: false,
        doctorName: typeof raw.doctorName === "string" ? raw.doctorName : undefined,
        phone: typeof raw.phone === "string" ? raw.phone : undefined,
      },
    );
  }
  if (a === "doctors" && b === "provider" && c === "documents" && d && method === "DELETE") {
    const user = await requireUser(["DOCTOR"]);
    return deleteVerificationDocument(user.id, d);
  }
  if (key === "POST doctors/provider/approval-ack") {
    const user = await requireUser(["DOCTOR"]);
    return acknowledgeDoctorApprovalPopup(user.id);
  }
  if (key === "GET doctors/provider/appointments") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    return providerAppointments(user.id);
  }
  if (key === "GET doctors/provider/summary") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    return doctorPracticeSummary(user.id);
  }
  if (key === "GET doctors/provider/consultations") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const sp = search(request);
    return doctorConsultationsQuery(user.id, {
      tab: sp.get("tab"),
      q: sp.get("q"),
      mode: sp.get("mode"),
      status: sp.get("status"),
      from: sp.get("from"),
      to: sp.get("to"),
      sort: sp.get("sort"),
      page: sp.get("page"),
      pageSize: sp.get("pageSize"),
    });
  }
  if (key === "GET doctors/provider/prescriptions") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const sp = search(request);
    return doctorPrescriptionsQuery(user.id, {
      q: sp.get("q"),
      from: sp.get("from"),
      to: sp.get("to"),
      mode: sp.get("mode"),
      sort: sp.get("sort"),
      page: sp.get("page"),
      pageSize: sp.get("pageSize"),
    });
  }
  if (key === "GET doctors/provider/earnings") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const sp = search(request);
    return doctorEarningsQuery(user.id, {
      period: sp.get("period"),
      q: sp.get("q"),
      paymentStatus: sp.get("paymentStatus"),
      payoutStatus: sp.get("payoutStatus"),
      mode: sp.get("mode"),
      from: sp.get("from"),
      to: sp.get("to"),
      sort: sp.get("sort"),
      page: sp.get("page"),
      pageSize: sp.get("pageSize"),
    });
  }
  if (key === "GET doctors/provider/patients") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const sp = search(request);
    return doctorPatientsQuery(user.id, {
      tab: sp.get("tab"),
      visitStatus: sp.get("visitStatus"),
      q: sp.get("q"),
      mode: sp.get("mode"),
      from: sp.get("from"),
      to: sp.get("to"),
      sort: sp.get("sort"),
      page: sp.get("page"),
      pageSize: sp.get("pageSize"),
    });
  }
  if (a === "doctors" && b === "provider" && c === "patients" && d && method === "GET") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    return doctorPatientDetail(user.id, d);
  }
  if (a === "doctors" && b === "provider" && c === "appointments" && d && method === "POST") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    await assertDoctorApproved(user.id);
    const body = await readJson(request, z.object({ status: z.enum(["CONFIRMED", "REJECTED", "CANCELLED", "COMPLETED", "NO_SHOW", "IN_PROGRESS"]), reason: z.string().max(300).optional() }));
    return changeBookingStatus({ bookingId: d, actorId: user.id, actorIsProvider: true, next: body.status, reason: body.reason });
  }
  if (key === "POST doctors/provider/availability") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    return saveDoctorAvailability(user.id, await readJson(request, doctorAvailabilitySchema));
  }
  if (key === "POST doctors/provider/prescriptions") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const body = await readJson(request, z.object({ bookingId: z.string(), content: z.string().min(2).max(5000) }));
    return addPrescription(user.id, body.bookingId, body.content);
  }
  if (a === "doctors" && b === "provider" && c === "prescriptions" && d && method === "PUT") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const body = await readJson(request, z.object({ content: z.string().min(2).max(5000) }));
    return updatePrescription(user.id, d, body.content);
  }
  if (a === "doctors" && b === "prescriptions" && c && d === "pdf" && method === "GET") {
    const user = await requireUser();
    const booking = await getPrescriptionWorkspace(user.id, c);
    if (!booking.prescription) {
      throw new AppError("Prescription not found.", 404, "NOT_FOUND");
    }
    const raw = booking.prescription.content;
    const diagnosisMatch = raw.match(/Diagnosis:\s*(.+)/i);
    const notesMatch = raw.match(/Clinical notes:\s*([\s\S]*?)(?:\n\nMedications|\nInstructions:|$)/i);
    const instructionsMatch = raw.match(/Instructions:\s*(.+)/i);
    const followUpMatch = raw.match(/Follow-up:\s*(.+)/i);
    const medsSection = raw.match(/Medications\n([\s\S]*?)(?:\n\nInstructions:|\n\nFollow-up:|$)/i)?.[1] || "";
    const medicines: Array<{ name: string; dose: string; frequency: string; duration: string }> = [];
    for (const line of medsSection.split("\n")) {
      const m = /^\d+\.\s*(.+?)\s*—\s*(.+?)\s*—\s*(.+?)\s*—\s*(.+)$/.exec(line.trim());
      if (m) {
        medicines.push({ name: m[1].trim(), dose: m[2].trim(), frequency: m[3].trim(), duration: m[4].trim() });
      }
    }
    const dp = booking.provider.doctorProfile;
    const pd = dp?.professionalData as { clinic?: { phone?: string; email?: string } } | null | undefined;
    const dob = booking.member.memberProfile?.dateOfBirth;
    const ageYears = dob ? Math.max(0, Math.floor((Date.now() - dob.getTime()) / (365.25 * 86_400_000))) : null;
    const rxRef = `RX-${booking.prescription.id.slice(-8).toUpperCase()}`;
    const modeText =
      booking.mode === "VIDEO"
        ? "Video Consultation"
        : booking.mode === "AUDIO"
          ? "Audio Consultation"
          : booking.mode === "CHAT"
            ? "Chat Consultation"
            : booking.mode === "ONLINE"
              ? "Online Consultation"
              : "In-Person Consultation";

    const bytes = generatePrescriptionPdfBuffer({
      prescriptionRef: rxRef,
      bookingId: booking.id,
      issuedAt: booking.prescription.createdAt,
      appointmentStartsAt: booking.startsAt,
      modeLabel: modeText,
      doctorName: booking.provider.name,
      qualifications: dp?.qualifications,
      specialization: dp?.specialization,
      registrationNumber: dp?.registrationNumber,
      clinicName: dp?.clinicName,
      clinicAddress: dp ? `${dp.clinicAddress}, ${dp.city}` : null,
      clinicPhone: pd?.clinic?.phone || null,
      clinicEmail: pd?.clinic?.email || null,
      patientName: booking.member.name,
      patientRef: booking.member.id.slice(0, 10).toUpperCase(),
      patientAge: ageYears !== null ? `${ageYears} yrs` : null,
      patientGender: booking.member.memberProfile?.gender || null,
      diagnosis: diagnosisMatch?.[1]?.trim() === "None recorded." ? "" : diagnosisMatch?.[1]?.trim() || "",
      notes: notesMatch?.[1]?.trim() === "None recorded." ? "" : notesMatch?.[1]?.trim() || "",
      instructions: instructionsMatch?.[1]?.trim() === "None recorded." ? "" : instructionsMatch?.[1]?.trim() || "",
      followUp: followUpMatch?.[1]?.trim() === "None recorded." ? "" : followUpMatch?.[1]?.trim() || "",
      medicines,
      rawContent: raw,
    });
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Prescription-${rxRef}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (a === "doctors" && b === "prescriptions" && c && method === "GET") return readPrescription((await requireUser()).id, c);
  if (key === "POST doctors/provider/submit") return submitForReview((await requireUser(["DOCTOR"])).id, "DOCTORS");

  if (key === "GET marketplace/providers") {
    const category = search(request).get("category");
    if (category && category !== "WOMEN_LAWYER") throw new AppError("This marketplace category is outside the eight-module scope.", 404, "NOT_FOUND");
    return listLawyers(search(request));
  }
  if (a === "marketplace" && b === "providers" && c && d === "slots") return lawyerSlots(c);
  if (a === "marketplace" && b === "providers" && c && d === "bookings" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(
      request,
      z.object({
        startsAt: z.string(),
        mode: z.enum(["ONLINE", "IN_PERSON"]),
        legalCategory: z.string().trim().max(120).optional(),
        matterDescription: z.string().trim().max(2000).optional(),
        clientNotes: z.string().trim().max(1000).optional(),
        opposingParty: z.string().trim().max(150).optional(),
        documentFileIds: z.array(z.string()).max(5).optional(),
      }),
    );
    return bookLawyer({
      member: user,
      lawyerUserId: c,
      startsAt: body.startsAt,
      mode: body.mode,
      legalCategory: body.legalCategory,
      matterDescription: body.matterDescription,
      clientNotes: body.clientNotes,
      opposingParty: body.opposingParty,
      documentFileIds: body.documentFileIds,
      idempotencyKey: request.headers.get("idempotency-key") || undefined,
    });
  }
  if (a === "marketplace" && b === "providers" && c && !d) return getPublicLawyer(c);
  if (key === "GET lawyer/provider/draft") {
    const user = await requireUser(["LAWYER"]);
    return getLawyerOnboardingDraft(user.id);
  }
  if (a === "lawyer" && b === "provider" && c === "documents" && d && method === "DELETE") {
    const user = await requireUser(["LAWYER"]);
    return deleteVerificationDocument(user.id, d);
  }
  if (key === "POST lawyer/provider/approval-ack") {
    const user = await requireUser(["LAWYER"]);
    return acknowledgeLawyerPopup(user.id);
  }
  if (key === "POST lawyer/provider/profile" || key === "PUT lawyer/provider/profile") {
    const user = await requireUser(["LAWYER"]);
    const raw = (await request.clone().json()) as Record<string, unknown>;
    if (raw?.isDraft) {
      const validatedDraft = lawyerDraftProfileSchema.parse(raw);
      return saveLawyerProfile(user.id, validatedDraft, validatedDraft.professionalData, {
        isDraft: true,
        lawyerName: validatedDraft.lawyerName,
        phone: validatedDraft.phone,
      });
    }
    const validated = lawyerProfileSchema.parse(raw);
    return saveLawyerProfile(
      user.id,
      validated,
      raw.professionalData as Record<string, unknown> | undefined,
      {
        isDraft: false,
        lawyerName: typeof raw.lawyerName === "string" ? raw.lawyerName : undefined,
        phone: typeof raw.phone === "string" ? raw.phone : undefined,
      },
    );
  }
  if (key === "GET lawyer/provider/online-status") {
    const user = await requireUser(["LAWYER"]);
    return getLawyerOnlineStatus(user.id);
  }
  if (key === "POST lawyer/provider/online-status") {
    const user = await requireUser(["LAWYER"]);
    const body = await readJson(request, z.object({ online: z.boolean() }));
    return setLawyerOnlineStatus(user.id, body.online);
  }
  if (key === "POST lawyer/provider/availability") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    return saveLawyerAvailability(user.id, (await readJson(request, availabilitySchema)).rules);
  }
  if (key === "GET lawyer/consultations/me") return myConsultations((await requireUser(["MEMBER"])).id);
  if (key === "POST lawyer/provider/submit") return submitForReview((await requireUser(["LAWYER"])).id, "LAWYERS");
  if (a === "lawyer" && b === "provider" && c === "appointments" && d && method === "POST") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const body = await readJson(
      request,
      z.object({
        status: z.enum(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "REJECTED"]),
        reason: z.string().max(300).optional(),
      }),
    );
    return lawyerAppointmentAction(user.id, d, body.status, body.reason);
  }
  if (key === "GET lawyer/provider/reviews") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const sp = search(request);
    return lawyerReviewsQuery(user.id, {
      rating: sp.get("rating") ? Number(sp.get("rating")) : undefined,
      mode: sp.get("mode") || undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      sort: sp.get("sort") || undefined,
    });
  }
  if (a === "lawyer" && b === "matters" && c && !d && method === "PATCH") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const body = await readJson(
      request,
      z.object({
        status: z
          .enum(["INTAKE", "CONFLICT_REVIEW", "ACTIVE", "AWAITING_CLIENT", "ON_HOLD", "COMPLETED", "CLOSED", "WITHDRAWN"])
          .optional(),
        conflictStatus: z.enum(["CLEARED", "POTENTIAL_CONFLICT", "FLAGGED"]).optional(),
        conflictNotes: z.string().max(4000).optional(),
        notes: z.string().max(8000).optional(),
      }),
    );
    return updateLegalMatter(c, user.id, body);
  }
  if (a === "lawyer" && b === "matters" && c && d === "updates" && method === "POST") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const body = await readJson(
      request,
      z.object({
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().min(2).max(4000),
        nextSteps: z.string().trim().max(1500).optional(),
        documentIds: z.array(z.string()).optional(),
      }),
    );
    return publishMatterClientUpdate(c, user.id, body);
  }
  if (a === "lawyer" && b === "matters" && c && d === "close" && method === "POST") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const body = await readJson(
      request,
      z.object({
        reason: z.string().trim().min(2).max(300),
        finalSummary: z.string().trim().min(5).max(4000),
        memberMessage: z.string().trim().min(5).max(2000),
        nextSteps: z.string().trim().max(1500).optional(),
      }),
    );
    return closeLegalMatter(c, user.id, body);
  }
  if (a === "lawyer" && b === "matters" && c && d === "documents" && !path[4] && method === "POST") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    const body = await readJson(
      request,
      z.object({
        fileId: z.string().min(1),
        category: z.string().trim().max(80).default("LAWYER_INTERNAL"),
        description: z.string().trim().max(500).optional(),
      }),
    );
    return attachMatterDocument(c, user.id, body.fileId, body.category || "LAWYER_INTERNAL", body.description);
  }
  if (a === "lawyer" && b === "matters" && c && d === "documents" && path[4] && path[5] === "share" && method === "PATCH") {
    const user = await requireUser(["LAWYER"]);
    await assertLawyerProfileComplete(user.id);
    return shareMatterDocument(c, user.id, path[4]);
  }
  if (key === "GET member/matters") {
    const user = await requireUser(["MEMBER"]);
    return getMemberLegalMatters(user.id);
  }
  if (a === "member" && b === "matters" && c && !d && method === "GET") {
    const user = await requireUser(["MEMBER"]);
    return getLegalMatterDetails(c, user.id);
  }
  if (a === "member" && b === "matters" && c && d === "documents" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(
      request,
      z.object({
        fileId: z.string().min(1),
        description: z.string().trim().max(500).optional(),
      }),
    );
    return attachMatterDocument(c, user.id, body.fileId, "CLIENT_SUBMITTED", body.description);
  }

  if (key === "GET fitness/trainers") return listTrainers(search(request));
  if (a === "fitness" && b === "trainers" && c && d === "bookings" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ startsAt: z.string(), mode: z.enum(["ONLINE", "IN_PERSON"]) }));
    return bookTrainerSession({ member: user, trainerUserId: c, startsAt: body.startsAt, mode: body.mode, idempotencyKey: request.headers.get("idempotency-key") || undefined });
  }
  if (a === "fitness" && b === "trainers" && c && !d) return getTrainer(c);
  if (a === "fitness" && b === "trainers" && c === undefined) return listTrainers(search(request));
  if (key === "GET fitness/trainers") return listTrainers(search(request));
  if (a === "fitness" && b === "trainers" && c && method === "GET" && !d) return getTrainer(c);
  if (key === "GET fitness/bookings/me" || key === "GET fitness/my-bookings") return myFitness((await requireUser(["MEMBER"])).id);
  if (key === "GET fitness/classes") return listClasses();
  if (key === "POST fitness/classes") return upsertClass((await requireUser(["FITNESS_TRAINER"])).id, await readJson(request, z.object({ id: z.string().optional(), title: z.string().min(2), description: z.string().min(2), fee: z.string(), mode: z.string(), capacity: z.number().int().positive(), startsAt: z.string(), endsAt: z.string() })));
  if (key === "POST fitness/classes/book") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ classId: z.string() }));
    return bookClass(user, body.classId, request.headers.get("idempotency-key") || undefined);
  }
  if (key === "POST fitness/packages") return purchasePackage(await requireUser(["MEMBER"]), (await readJson(request, z.object({ packageId: z.string() }))).packageId);
  if (key === "POST fitness/trainer/packages") return upsertPackage((await requireUser(["FITNESS_TRAINER"])).id, await readJson(request, z.object({ id: z.string().optional(), name: z.string().min(2), description: z.string().min(2), sessions: z.number().int().positive(), price: z.string() })));
  if (a === "fitness" && b === "trainer" && c === "package" && d === "delete") {
    const id = path[4];
    if (method === "GET") throw new AppError("Use POST or DELETE to deactivate a package.", 405, "METHOD_NOT_ALLOWED");
    if (method === "POST" || method === "DELETE") return deactivatePackage((await requireUser(["FITNESS_TRAINER"])).id, id);
  }
  if (key === "POST fitness/trainer/profile" || key === "PUT fitness/trainer/profile") return saveTrainerProfile((await requireUser(["FITNESS_TRAINER"])).id, await readJson(request, trainerProfileSchema));
  if (key === "POST fitness/trainer/availability") return saveTrainerAvailability((await requireUser(["FITNESS_TRAINER"])).id, (await readJson(request, availabilitySchema)).rules);
  if (key === "POST fitness/trainer/progress") {
    const user = await requireUser(["FITNESS_TRAINER"]);
    const body = await readJson(request, z.object({ memberId: z.string(), metric: z.string().min(2), value: z.string().min(1), note: z.string().min(2) }));
    return addProgress(user.id, body.memberId, body.metric, body.value, body.note);
  }
  if (key === "POST fitness/trainer/submit") return submitForReview((await requireUser(["FITNESS_TRAINER"])).id, "FITNESS");
  if (key === "GET fitness/trainers") return listTrainers(search(request));
  if (a === "fitness" && b === "trainers" && c && method === "GET" && d === "slots") return trainerSlots(c);

  if (["POST qr-checkin", "POST fitness/qr/check-in", "POST fitness/user/check-in", "POST fitness/api/qr-checkin"].includes(key)) {
    const user = await requireUser();
    const body = await readJson(request, z.object({ token: z.string().optional(), subjectType: z.string().optional(), subjectId: z.string().optional() }));
    if (body.token) return redeemCheckIn(user.id, body.token);
    if (!body.subjectType || !body.subjectId) throw new AppError("Provide a check-in token or a booking to generate one.", 400, "VALIDATION_ERROR");
    return issueCheckInCode(user.id, body.subjectType, body.subjectId);
  }

  if (key === "GET glow/salons") return listSalons(search(request));
  if (key === "GET glow/stylists") return listStylists(search(request));
  if (a === "glow" && b === "salons" && c && d === "slots") {
    return salonSlots(c, search(request).get("serviceId") || "", search(request).get("stylistId") || undefined, search(request).get("date") || undefined);
  }
  if (a === "glow" && b === "salons" && c && !d) return getSalon(c);
  if (key === "POST glow/bookings") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ salonId: z.string(), serviceId: z.string(), stylistId: z.string().optional(), offerId: z.string().optional(), startsAt: z.string(), packagePurchaseId: z.string().optional() }));
    return bookSalon({ member: user, ...body, idempotencyKey: request.headers.get("idempotency-key") || undefined });
  }
  if (key === "POST glow/packages/purchase") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ packageId: z.string() }));
    return purchaseGlowPackage(user, body.packageId, request.headers.get("idempotency-key") || undefined);
  }
  if (key === "GET glow/bookings/me") return memberGlowBookings((await requireUser(["MEMBER"])).id);
  if (key === "GET glow/provider/gate") return glowGate((await requireUser(["SALON_OWNER"])).id);
  if (key === "GET glow/provider/workspace") return getGlowWorkspace((await requireUser(["SALON_OWNER"])).id);
  if (key === "GET glow/provider/dashboard") return getGlowDashboard((await requireUser(["SALON_OWNER"])).id, search(request).get("range") || "30D");
  if (key === "GET glow/provider/appointments") return listProviderAppointments((await requireUser(["SALON_OWNER"])).id, search(request));
  if (key === "GET glow/provider/customers") return listGlowCustomers((await requireUser(["SALON_OWNER"])).id, search(request));
  if (key === "GET glow/provider/finance") return glowFinance((await requireUser(["SALON_OWNER"])).id, search(request));
  if (key === "GET glow/provider/reviews") return glowReviews((await requireUser(["SALON_OWNER"])).id, search(request));
  if (key === "POST glow/provider/online-status") {
    const user = await requireUser(["SALON_OWNER"]);
    const body = await readJson(request, z.object({ accepting: z.boolean() }));
    return setGlowAccepting(user.id, body.accepting);
  }
  if (key === "POST glow/provider/profile" || key === "PUT glow/provider/profile") {
    const user = await requireUser(["SALON_OWNER"]);
    const body = await readJson(request, z.object({ profile: z.record(z.unknown()), section: z.string().optional(), isDraft: z.boolean().optional() }));
    return saveGlowProfile(user.id, { profile: body.profile as never, section: body.section as never, isDraft: body.isDraft });
  }
  if (key === "POST glow/provider/submit") return submitForReview((await requireUser(["SALON_OWNER"])).id, "GLOW_SPACE");
  if (key === "POST glow/services" || key === "POST glow/provider/services") {
    return upsertService((await requireUser(["SALON_OWNER"])).id, await readJson(request, z.object({
      id: z.string().optional(), name: z.string().min(2).max(120), category: z.string().min(2), subcategory: z.string().optional(),
      description: z.string().min(2), durationMin: z.number().int().positive(), bufferMin: z.number().int().min(0),
      price: z.string(), homePrice: z.string().optional(), mode: z.string(), stylistId: z.string().optional(),
      assigneeIds: z.array(z.string()).optional(), active: z.boolean().optional(), instructions: z.string().optional(), imageFileId: z.string().optional(), imageFileIds: z.array(z.string()).optional(),
    })));
  }
  if (a === "glow" && b === "provider" && c === "services" && d && path[4] === "active" && method === "POST") {
    const body = await readJson(request, z.object({ active: z.boolean() }));
    return setServiceActive((await requireUser(["SALON_OWNER"])).id, d, body.active);
  }
  if (a === "glow" && b === "provider" && c === "services" && d && !path[4] && method === "DELETE") {
    return deleteService((await requireUser(["SALON_OWNER"])).id, d);
  }
  if (key === "POST glow/provider/stylists") {
    return upsertStylist((await requireUser(["SALON_OWNER"])).id, await readJson(request, z.object({
      id: z.string().optional(), name: z.string().min(2), phone: z.string().optional(), email: z.string().optional(),
      specialization: z.string().min(2), experienceYears: z.number().int().min(0).max(60), bio: z.string().min(2),
      designation: z.string().optional(), qualifications: z.string().optional(), photoFileId: z.string().optional(), active: z.boolean().optional(),
    })));
  }
  if (a === "glow" && b === "provider" && c === "stylists" && d && path[4] === "active" && method === "POST") {
    const body = await readJson(request, z.object({ active: z.boolean() }));
    return setStylistActive((await requireUser(["SALON_OWNER"])).id, d, body.active);
  }
  if (a === "glow" && b === "provider" && c === "stylists" && d && !path[4] && method === "DELETE") {
    return deleteStylist((await requireUser(["SALON_OWNER"])).id, d);
  }
  if (a === "glow" && b === "provider" && c === "stylists" && d && path[4] === "schedule" && method === "POST") {
    const body = await readJson(request, z.object({ schedule: z.record(z.unknown()) }));
    return saveStylistSchedule((await requireUser(["SALON_OWNER"])).id, d, body.schedule);
  }
  if (key === "POST glow/provider/offers") {
    return upsertOffer((await requireUser(["SALON_OWNER"])).id, await readJson(request, z.object({
      id: z.string().optional(), title: z.string().min(2), description: z.string().optional(), percentOff: z.number().int().optional(),
      discountKind: z.enum(["PERCENT", "FIXED"]).optional(), discountMinor: z.number().int().optional(),
      startsAt: z.string().nullable().optional(), endsAt: z.string().nullable().optional(), usageLimit: z.number().int().nullable().optional(),
      minOrderMinor: z.number().int().nullable().optional(), serviceIds: z.array(z.string()).optional(), packageIds: z.array(z.string()).optional(), imageFileId: z.string().optional(), imageFileIds: z.array(z.string()).optional(), active: z.boolean().optional(),
    })));
  }
  if (a === "glow" && b === "provider" && c === "offers" && d && path[4] === "active" && method === "POST") {
    const body = await readJson(request, z.object({ active: z.boolean() }));
    return setOfferActive((await requireUser(["SALON_OWNER"])).id, d, body.active);
  }
  if (a === "glow" && b === "provider" && c === "offers" && d && !path[4] && method === "DELETE") {
    return deleteOffer((await requireUser(["SALON_OWNER"])).id, d);
  }
  if (key === "POST glow/provider/packages") {
    return upsertGlowPackage((await requireUser(["SALON_OWNER"])).id, await readJson(request, z.object({
      id: z.string().optional(), name: z.string().min(2), description: z.string().min(2), price: z.string(),
      validityDays: z.number().int().positive(), terms: z.string().optional(), imageFileId: z.string().optional(), imageFileIds: z.array(z.string()).optional(),
      included: z.array(z.object({ serviceId: z.string(), quantity: z.number().int().positive() })).min(1), active: z.boolean().optional(),
    })));
  }
  if (a === "glow" && b === "provider" && c === "packages" && d && path[4] === "active" && method === "POST") {
    const body = await readJson(request, z.object({ active: z.boolean() }));
    return setPackageActive((await requireUser(["SALON_OWNER"])).id, d, body.active);
  }
  if (a === "glow" && b === "provider" && c === "packages" && d && !path[4] && method === "DELETE") {
    return deletePackage((await requireUser(["SALON_OWNER"])).id, d);
  }
  if (key === "POST glow/provider/blocked-dates") {
    const body = await readJson(request, z.object({ date: z.string(), reason: z.string().optional() }));
    return addBlockedDate((await requireUser(["SALON_OWNER"])).id, body.date, body.reason);
  }
  if (key === "DELETE glow/provider/blocked-dates") {
    const body = await readJson(request, z.object({ date: z.string() }));
    return removeBlockedDate((await requireUser(["SALON_OWNER"])).id, body.date);
  }
  if (key === "POST glow/provider/gallery") {
    const body = await readJson(request, z.object({ fileId: z.string(), caption: z.string().optional(), category: z.string().optional(), isCover: z.boolean().optional() }));
    return saveGalleryImage((await requireUser(["SALON_OWNER"])).id, body);
  }
  if (key === "POST glow/provider/gallery/cover") {
    const body = await readJson(request, z.object({ imageId: z.string() }));
    return setCoverImage((await requireUser(["SALON_OWNER"])).id, body.imageId);
  }
  if (key === "POST glow/provider/gallery/remove") {
    const body = await readJson(request, z.object({ imageId: z.string() }));
    return removeGalleryImage((await requireUser(["SALON_OWNER"])).id, body.imageId);
  }
  if (key === "POST glow/provider/gallery/reorder") {
    const body = await readJson(request, z.object({ orderedIds: z.array(z.string()) }));
    return reorderGallery((await requireUser(["SALON_OWNER"])).id, body.orderedIds);
  }
  if (key === "POST glow/provider/media") {
    const body = await readJson(request, z.object({ kind: z.enum(["photo", "logo", "cover"]), fileId: z.string() }));
    return attachProfileMedia((await requireUser(["SALON_OWNER"])).id, body.kind, body.fileId);
  }
  if (a === "glow" && b === "provider" && c === "appointments" && d && path[4] === "reschedule" && method === "POST") {
    const user = await requireUser(["SALON_OWNER"]);
    const body = await readJson(request, z.object({ startsAt: z.string(), stylistId: z.string().optional() }));
    return rescheduleGlowBooking(user.id, d, body.startsAt, body.stylistId);
  }
  if (a === "glow" && b === "provider" && c === "appointments" && d && method === "POST") {
    const user = await requireUser(["SALON_OWNER"]);
    const verification = await prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "GLOW_SPACE" } } });
    if (verification?.status !== "APPROVED") throw new AppError("Appointment actions unlock after approval.", 403, "NOT_APPROVED");
    const booking = await prisma.booking.findUnique({ where: { id: d } });
    if (!booking || booking.providerId !== user.id || booking.module !== "GLOW_SPACE") throw new AppError("You do not have access to this booking.", 403, "FORBIDDEN");
    const body = await readJson(request, z.object({ status: z.enum(["CONFIRMED", "REJECTED", "CANCELLED", "COMPLETED", "NO_SHOW"]), reason: z.string().max(300).optional() }));
    return changeBookingStatus({ bookingId: d, actorId: user.id, actorIsProvider: true, next: body.status, reason: body.reason });
  }

  if (key === "GET martial-arts/centres") return listCentres(search(request));
  if (a === "martial-arts" && b === "centres" && c && !d) return getCentre(c);
  if (key === "POST martial-arts/enroll") return enroll(await requireUser(["MEMBER"]), (await readJson(request, z.object({ batchId: z.string() }))).batchId);
  if (key === "GET martial-arts/my-enrollments") return myEnrollments((await requireUser(["MEMBER"])).id);
  if (key === "POST martial-arts/centre/profile") return saveCentre((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, await readJson(request, centreProfileSchema));
  if (key === "POST martial-arts/centre/programs") return addProgram((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, await readJson(request, z.object({ discipline: z.string().min(2), title: z.string().min(2), description: z.string().min(2), fee: z.string(), mode: z.string(), durationWeeks: z.number().int().positive() })));
  if (key === "POST martial-arts/centre/batches") return addBatch((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, await readJson(request, z.object({ programId: z.string(), name: z.string().min(2), days: z.string().min(2), startMinute: z.number().int(), endMinute: z.number().int(), capacity: z.number().int().positive() })));
  if (key === "POST martial-arts/centre/instructors") return addInstructor((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, await readJson(request, z.object({ name: z.string().min(2), credentials: z.string().min(2), bio: z.string().min(2) })));
  if (key === "POST martial-arts/centre/belts") {
    const user = await requireUser(["MARTIAL_ARTS_CENTRE"]);
    const body = await readJson(request, z.object({ enrollmentId: z.string(), belt: z.string().min(2), notes: z.string().optional() }));
    return awardBelt(user.id, body.enrollmentId, body.belt, body.notes);
  }
  if (key === "POST martial-arts/centre/submit") return submitForReview((await requireUser(["MARTIAL_ARTS_CENTRE"])).id, "MARTIAL_ARTS");

  if (key === "GET women-events") return listEvents(search(request));
  if (a === "women-events" && b && c === "register" && method === "POST") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ ticketTypeId: z.string(), quantity: z.number().int() }));
    return registerForEvent(user, b, body.ticketTypeId, body.quantity);
  }
  if (a === "women-events" && b && !c && method === "GET" && !["registrations", "host"].includes(b)) return getEvent(b);
  if (key === "GET women-events/registrations/me") return myRegistrations((await requireUser(["MEMBER"])).id);
  if (a === "women-events" && b === "registrations" && c && d === "cancel") return cancelRegistration((await requireUser(["MEMBER"])).id, c);
  if (key === "GET women-events/host/profile") return getHostOnboardingDraft((await requireUser(["EVENT_HOST"])).id);
  if (key === "POST women-events/host/profile") {
    return saveHostProfile((await requireUser(["EVENT_HOST"])).id, await readJson(request, eventHostProfileSaveSchema));
  }
  if (key === "GET women-events/host/dashboard") return hostDashboardData((await requireUser(["EVENT_HOST"])).id);
  if (key === "GET women-events/host/events") return listHostEvents((await requireUser(["EVENT_HOST"])).id, search(request));
  if (key === "GET women-events/host/recent-events") return listHostRecentEvents((await requireUser(["EVENT_HOST"])).id, search(request));
  if (key === "GET women-events/host/notifications") return listHostNotifications((await requireUser(["EVENT_HOST"])).id, search(request));
  if (key === "POST women-events/host/acknowledge-approval") {
    return acknowledgeHostApprovalPopup((await requireUser(["EVENT_HOST"])).id);
  }
  if (key === "POST women-events/host/events/wizard") {
    return saveEventWizard(
      (await requireUser(["EVENT_HOST"])).id,
      await readJson(request, eventWizardPayloadSchema),
    );
  }
  if (a === "women-events" && b === "host" && c === "events" && d && method === "GET") {
    return getHostEvent((await requireUser(["EVENT_HOST"])).id, d);
  }
  if (a === "women-events" && b === "host" && c === "events" && d && method === "DELETE") {
    return deleteDraftEvent((await requireUser(["EVENT_HOST"])).id, d);
  }
  if (key === "POST women-events/host/scan") {
    const body = await readJson(request, z.object({ eventId: z.string().min(1), token: z.string().min(1) }));
    return scanEventTicket((await requireUser(["EVENT_HOST"])).id, body.eventId, body.token);
  }
  if (key === "POST women-events/host/events") return saveEvent((await requireUser(["EVENT_HOST"])).id, await readJson(request, z.object({ id: z.string().optional(), title: z.string().min(3), category: z.string().min(2), description: z.string().min(10), organizerName: z.string().min(2), startsAt: z.string(), endsAt: z.string(), mode: z.string(), venue: z.string().optional(), meetingLink: z.string().optional(), registrationDeadline: z.string(), cancellationPolicy: z.string().min(5), tickets: z.array(z.object({ name: z.string(), price: z.string(), capacity: z.number().int().positive() })).min(1), submit: z.boolean().optional() })));
  if (key === "POST women-events/host/submit") return submitForReview((await requireUser(["EVENT_HOST"])).id, "EVENTS");

  if (key === "GET entrepreneur/profile") {
    return getEntrepreneurWorkspace((await requireUser(["ENTREPRENEUR"])).id);
  }
  if (key === "POST entrepreneur/profile/draft") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const body = await readJson(request, entrepreneurDraftSaveSchema);
    return saveEntrepreneurDraft(user.id, body);
  }
  if (key === "POST entrepreneur/profile/submit") {
    return submitEntrepreneurProfile((await requireUser(["ENTREPRENEUR"])).id);
  }
  if (key === "POST entrepreneur/profile/edit") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const body = await readJson(request, entrepreneurDraftSaveSchema);
    return saveEntrepreneurDraft(user.id, body, { submitReverification: true });
  }
  if (key === "GET entrepreneur/dashboard") {
    return funding.getEntrepreneurDashboardData((await requireUser(["ENTREPRENEUR"])).id);
  }
  if (key === "POST entrepreneur/proposals") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const raw = await request.clone().json().catch(() => ({}));
    if (raw && typeof raw === "object" && "fundingInr" in raw) {
      const body = await readJson(request, fullProposalSchema);
      return funding.saveEntrepreneurProposal(user.id, body);
    }
    return venture.saveProposal(user.id, await readJson(request, proposalBody));
  }
  if (a === "entrepreneur" && b === "interests" && c && d === "consent" && method === "POST") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const body = await readJson(request, z.object({ consent: z.boolean() }));
    return funding.respondIntroductionConsent(user.id, "ENTREPRENEUR", c, body.consent);
  }
  if (a === "entrepreneur" && b === "agreements" && c && d === "sign" && method === "POST") {
    return funding.signAgreement((await requireUser(["ENTREPRENEUR"])).id, "ENTREPRENEUR", c);
  }
  if (a === "entrepreneur" && b === "funding" && c && d === "refund-dispute" && method === "POST") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const body = await readJson(request, refundDisputeSchema);
    return funding.requestRefundOrDispute(user.id, c, body);
  }
  if (key === "POST entrepreneur/profile") return venture.saveEntrepreneur((await requireUser(["ENTREPRENEUR"])).id, await readJson(request, entrepreneurProfileSchema));
  if (key === "GET entrepreneur/proposals") return venture.myProposals((await requireUser(["ENTREPRENEUR"])).id);
  if (key === "GET entrepreneur/interests") return venture.founderWallet((await requireUser(["ENTREPRENEUR"])).id);
  if (key === "GET entrepreneur/questions") {
    const user = await requireUser(["ENTREPRENEUR"]);
    const profile = await prisma.entrepreneurProfile.findUnique({ where: { userId: user.id } });
    return prisma.proposalQuestion.findMany({ where: { proposal: { entrepreneurId: profile?.id || "" } }, orderBy: { createdAt: "desc" } });
  }
  if (a === "entrepreneur" && b === "questions" && c && method === "POST") return venture.answerQuestion((await requireUser(["ENTREPRENEUR"])).id, c, (await readJson(request, z.object({ answer: z.string().min(2) }))).answer);
  if (key === "POST entrepreneur/submit") return submitForReview((await requireUser(["ENTREPRENEUR"])).id, "ENTREPRENEURS");
  if (key === "GET entrepreneur/investors") {
    throw new AppError("Investor directory is private and mediated through platform administrators.", 403, "FORBIDDEN");
  }

  if (key === "GET investor/profile") {
    return getInvestorWorkspace((await requireUser(["INVESTOR"])).id);
  }
  if (key === "POST investor/profile/draft") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, investorDraftSaveSchema);
    return saveInvestorDraft(user.id, body);
  }
  if (key === "POST investor/profile/submit") {
    return submitInvestorProfile((await requireUser(["INVESTOR"])).id);
  }
  if (key === "GET investor/dashboard") {
    return funding.getInvestorDashboardData((await requireUser(["INVESTOR"])).id);
  }
  if (key === "GET investor/marketplace") return funding.exploreOpportunities((await requireUser(["INVESTOR"])).id, search(request));
  if (a === "investor" && b === "proposals" && c && !d && method === "GET") return funding.getProposalForInvestor((await requireUser(["INVESTOR"])).id, c);
  if (a === "investor" && b === "proposals" && c && d === "shortlist" && method === "POST") {
    return funding.toggleShortlistProposal((await requireUser(["INVESTOR"])).id, c);
  }
  if (a === "investor" && b === "proposals" && c && d === "interest" && method === "POST") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, expressInterestSchema);
    return funding.submitInvestorInterest(user.id, c, body);
  }
  if (a === "investor" && b === "interests" && c && d === "consent" && method === "POST") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, z.object({ consent: z.boolean() }));
    return funding.respondIntroductionConsent(user.id, "INVESTOR", c, body.consent);
  }
  if (a === "investor" && b === "agreements" && c && d === "sign" && method === "POST") {
    return funding.signAgreement((await requireUser(["INVESTOR"])).id, "INVESTOR", c);
  }
  if (a === "investor" && b === "funding" && c && d === "initiate" && method === "POST") {
    return funding.initiateInvestorPayment((await requireUser(["INVESTOR"])).id, c);
  }
  if (key === "POST investor/funding/callback") {
    await requireUser(["INVESTOR", "ADMIN", "SUPER_ADMIN"]);
    const body = await readJson(
      request,
      z.object({
        transactionRef: z.string().min(4),
        providerOrderId: z.string().min(4),
        providerPaymentId: z.string().min(4),
        signature: z.string().min(10),
        success: z.boolean(),
        bankReference: z.string().optional(),
        failureReason: z.string().optional(),
      }),
    );
    return funding.verifyFundingPaymentCallback(body);
  }
  if (a === "investor" && b === "funding" && c && d === "refund-dispute" && method === "POST") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, refundDisputeSchema);
    return funding.requestRefundOrDispute(user.id, c, body);
  }
  if (key === "POST investor/interest") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, z.object({ proposalId: z.string(), message: z.string().min(2).max(1000) }));
    return venture.expressInterest(user.id, body.proposalId, body.message);
  }
  if (key === "POST investor/invest") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, z.object({ proposalId: z.string(), amount: z.string(), note: z.string().min(2).max(500) }));
    return venture.sandboxInvest(user.id, body.proposalId, body.amount, body.note);
  }
  if (key === "POST investor/questions") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, z.object({ proposalId: z.string(), question: z.string().min(5).max(1000) }));
    return venture.askQuestion(user.id, body.proposalId, body.question);
  }
  if (key === "POST investor/meetings") {
    const user = await requireUser(["INVESTOR"]);
    const body = await readJson(request, z.object({ proposalId: z.string(), startsAt: z.string(), note: z.string().optional() }));
    return venture.requestMeeting(user.id, body.proposalId, body.startsAt, body.note);
  }
  if (method === "POST" && ((a === "investor" && b === "proposals" && d === "create-order") || (a === "investor" && b === "proposal" && d === "create-order"))) {
    return venture.createUnlockOrder((await requireUser(["INVESTOR"])).id, c);
  }
  if (a === "investor" && b === "proposals" && d === "save" && method === "POST") return venture.saveProposalBookmark((await requireUser(["INVESTOR"])).id, c);
  if (key === "POST investor/profile") return venture.saveInvestor((await requireUser(["INVESTOR"])).id, await readJson(request, investorProfileSchema));
  if (key === "GET investor/portfolio") return venture.portfolio((await requireUser(["INVESTOR"])).id);
  if (key === "POST investor/submit") return submitForReview((await requireUser(["INVESTOR"])).id, "INVESTORS");
  if (a === "meetings" && b && method === "POST") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ status: z.enum(["ACCEPTED", "DECLINED", "CANCELLED"]) }));
    return venture.respondMeeting(user.id, b, body.status);
  }

  if (a === "payments" && b === "orders" && c && d === "invoice" && path.length === 4 && method === "GET") {
    const user = await requireUser();
    const { bytes, fileName } = await getAuthorizedInvoicePdf(c, user.id, isAdmin(user.role));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  if (a === "payments" && b === "orders" && c && d === "invoice" && path[4] === "resend" && method === "POST") {
    const user = await requireUser();
    await rateLimit(`resend-invoice:${user.id}:${c}`, 5, 15 * 60 * 1000);
    const { invoice } = await getAuthorizedInvoicePdf(c, user.id, isAdmin(user.role));
    await sendPaymentConfirmationEmailNow(c);
    return { resent: true, invoiceNumber: invoice.invoiceNumber };
  }
  if (a === "payments" && b === "orders" && c && method === "GET") {
    const user = await requireUser();
    const order = await prisma.paymentOrder.findFirst({
      where: { id: c, userId: user.id },
      include: {
        booking: {
          include: {
            legalMatter: { select: { id: true, category: true, title: true, matterNumber: true } },
            provider: {
              select: {
                name: true,
                doctorProfile: { select: { specialization: true, clinicName: true, clinicAddress: true, city: true, professionalData: true } },
                lawyerProfile: { select: { practiceAreas: true, officeAddress: true, city: true, professionalData: true } },
              },
            },
          },
        },
        enrollment: {
          include: {
            batch: {
              include: {
                program: {
                  include: {
                    centre: { select: { id: true, name: true, city: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!order) throw new AppError("Payment order not found.", 404, "NOT_FOUND");
    let resolvedOrder = order;
    if (order.module === "LAWYERS" && order.status !== "PAID" && order.status !== "REFUNDED") {
      if (activePaymentProvider() !== "RAZORPAY") {
        throw new AppError(
          "Razorpay payment gateway is not configured for legal consultations.",
          503,
          "PAYMENTS_UNAVAILABLE",
        );
      }
      if (resolvedOrder.provider !== "RAZORPAY") {
        const upgraded = await prisma.paymentOrder.update({
          where: { id: order.id },
          data: { provider: "RAZORPAY" },
        });
        resolvedOrder = { ...resolvedOrder, provider: upgraded.provider };
      }
    }
    if (
      (order.module === "FITNESS" || order.module === "MARTIAL_ARTS") &&
      order.status !== "PAID" &&
      order.status !== "REFUNDED" &&
      activePaymentProvider() === "RAZORPAY" &&
      resolvedOrder.provider !== "RAZORPAY"
    ) {
      const upgraded = await prisma.paymentOrder.update({
        where: { id: order.id },
        data: { provider: "RAZORPAY" },
      });
      resolvedOrder = { ...resolvedOrder, provider: upgraded.provider };
    }
    if (
      resolvedOrder.provider === "RAZORPAY" &&
      !resolvedOrder.providerOrderId &&
      resolvedOrder.amountMinor > 0 &&
      resolvedOrder.status !== "PAID"
    ) {
      const attached = await attachProviderOrder(resolvedOrder);
      resolvedOrder = { ...resolvedOrder, providerOrderId: attached.providerOrderId, status: attached.status };
    }
    const enrollSnap =
      order.enrollment?.snapshot && typeof order.enrollment.snapshot === "object"
        ? (order.enrollment.snapshot as Record<string, unknown>)
        : {};
    const docPd = order.booking?.provider.doctorProfile?.professionalData as
      | { personal?: { avatarFileId?: string }; consultation?: { autoConfirm?: boolean } }
      | null
      | undefined;
    const lawyerPd = order.booking?.provider.lawyerProfile?.professionalData as
      | { personal?: { avatarFileId?: string }; practice?: { areas?: unknown } }
      | null
      | undefined;
    const holdSetting =
      order.module === "DOCTORS" || order.module === "LAWYERS"
        ? await prisma.platformSetting.findUnique({ where: { key: "unpaid_hold_minutes" } })
        : null;
    const holdMinutesVal = Number(holdSetting?.value ?? 15);
    const holdExpiresAt =
      order.booking && order.booking.status === "PENDING_PAYMENT"
        ? new Date(order.booking.createdAt.getTime() + (Number.isInteger(holdMinutesVal) && holdMinutesVal > 0 ? holdMinutesVal : 15) * 60 * 1000).toISOString()
        : null;
    const selectedPracticeArea =
      order.booking?.legalMatter?.category?.trim() ||
      (Array.isArray(lawyerPd?.practice?.areas)
        ? lawyerPd.practice.areas.find((a): a is string => typeof a === "string" && a.trim().length > 0)?.trim()
        : undefined) ||
      order.booking?.provider.lawyerProfile?.practiceAreas?.split(",")[0]?.trim() ||
      "Legal Consultation";
    return {
      ...resolvedOrder,
      sandboxProof:
        resolvedOrder.provider === "SANDBOX" && resolvedOrder.module !== "LAWYERS"
          ? sandboxProof(resolvedOrder.id)
          : null,
      razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || null,
      doctorSummary:
        order.module === "DOCTORS" && order.booking
          ? {
              avatarFileId: docPd?.personal?.avatarFileId || null,
              clinicName: order.booking.provider.doctorProfile?.clinicName || null,
              autoConfirm: docPd?.consultation?.autoConfirm !== false,
              verificationStatus: "Verified Practitioner",
              holdExpiresAt,
            }
          : null,
      lawyerSummary:
        order.module === "LAWYERS" && order.booking
          ? {
              avatarFileId: lawyerPd?.personal?.avatarFileId || null,
              practiceArea: selectedPracticeArea,
              city: order.booking.provider.lawyerProfile?.city || null,
              officeAddress: order.booking.provider.lawyerProfile?.officeAddress || null,
              verificationStatus: "Verified Advocate",
              holdExpiresAt,
            }
          : null,
      fitnessSummary: order.module === "FITNESS"
        ? {
            referenceType: order.referenceType,
            acceptanceRequired: order.booking?.resourceType === "TRAINER_SESSION" || order.booking?.resourceType === "COACHING_SESSION",
            providerName: order.booking?.provider.name || null,
            service: order.booking?.resourceType || order.referenceType,
            startsAt: order.booking?.startsAt || null,
            mode: order.booking?.mode || null,
          }
        : null,
      martialSummary: order.module === "MARTIAL_ARTS" && order.enrollment
        ? {
            enrollmentId: order.enrollment.id,
            reference: order.enrollment.reference || order.enrollment.id,
            centreName: order.enrollment.batch.program.centre.name,
            centreCity: order.enrollment.batch.program.centre.city,
            batchName: order.enrollment.batch.name,
            discipline: order.enrollment.batch.program.discipline,
            trainingMode: order.enrollment.batch.trainingMode,
            monthlyFeeMinor: typeof enrollSnap.monthlyFeeMinor === "number" ? enrollSnap.monthlyFeeMinor : order.enrollment.batch.monthlyFeeMinor,
            admissionFeeMinor: typeof enrollSnap.admissionFeeMinor === "number" ? enrollSnap.admissionFeeMinor : order.enrollment.batch.admissionFeeMinor,
            trial: order.enrollment.trial,
            enrollmentStatus: order.enrollment.status,
          }
        : null,
    };
  }
  if (key === "POST payments/sandbox/confirm") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ orderId: z.string(), proof: z.string() }));
    return confirmSandboxPayment(user.id, body.orderId, body.proof);
  }
  if (key === "POST payments/razorpay/verify") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ orderId: z.string(), razorpayOrderId: z.string(), razorpayPaymentId: z.string(), razorpaySignature: z.string() }));
    return verifyRazorpayCheckout({ userId: user.id, ...body });
  }
  if (key === "POST payments/razorpay/webhook") {
    const raw = await request.text();
    return handleRazorpayWebhookEvent(raw, request.headers.get("x-razorpay-signature"));
  }
  if (key === "GET payments/me") return prisma.paymentOrder.findMany({ where: { userId: (await requireUser()).id }, orderBy: { createdAt: "desc" }, take: 50 });

  if (key === "GET notifications") {
    const user = await requireUser();
    const items = await prisma.notification.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unread = items.filter((item) => !item.readAt).length;
    return { items, unread };
  }
  if (key === "POST notifications/read") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ id: z.string().optional(), all: z.boolean().optional() }));
    if (body.all) await prisma.notification.updateMany({ where: { userId: user.id, archivedAt: null, readAt: null }, data: { readAt: new Date() } });
    else if (body.id) await prisma.notification.updateMany({ where: { id: body.id, userId: user.id, archivedAt: null }, data: { readAt: new Date() } });
    return { updated: true };
  }
  if (key === "POST notifications/clear") {
    const user = await requireUser();
    await prisma.notification.updateMany({
      where: { userId: user.id, archivedAt: null },
      data: { archivedAt: new Date(), readAt: new Date() },
    });
    return { cleared: true };
  }
  if (key === "GET notifications/stream") {
    const user = await requireUser();
    const encoder = new TextEncoder();
    let timer: NodeJS.Timeout | undefined;
    const stream = new ReadableStream({
      start(controller) {
        const send = async () => {
          const unread = await prisma.notification.count({ where: { userId: user.id, archivedAt: null, readAt: null } });
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ unread })}\n\n`));
        };
        void send();
        timer = setInterval(() => void send().catch(() => undefined), 5000);
      },
      cancel() {
        if (timer) clearInterval(timer);
      },
    });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
  }
  if (key === "POST notifications/preferences") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ channel: z.string().min(2), emailEnabled: z.boolean(), inAppEnabled: z.boolean() }));
    return prisma.notificationPreference.upsert({
      where: { userId_channel: { userId: user.id, channel: body.channel } },
      create: { userId: user.id, ...body },
      update: { emailEnabled: body.emailEnabled, inAppEnabled: body.inAppEnabled },
    });
  }

  if (key === "GET realtime/token") {
    const user = await requireUser();
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new AppError("Realtime auth is not configured.", 503, "UNAVAILABLE");
    const exp = String(Date.now() + 15 * 60 * 1000);
    const sig = createHmac("sha256", secret).update(`${user.id}.${exp}`).digest("hex");
    return {
      token: `${user.id}.${exp}.${sig}`,
      userId: user.id,
      realtimeUrl: process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:3001",
    };
  }
  if (key === "GET realtime/ice-servers") {
    await requireUser();
    const stunUrl = process.env.NEXT_PUBLIC_WEBRTC_STUN_URL || "stun:stun.l.google.com:19302";
    const iceServers: Array<{ urls: string; username?: string; credential?: string }> = [{ urls: stunUrl }];
    const turnUrl = process.env.WEBRTC_TURN_URL?.trim();
    const turnUser = process.env.WEBRTC_TURN_USERNAME?.trim();
    const turnCred = process.env.WEBRTC_TURN_CREDENTIAL?.trim();
    const turnConfigured = Boolean(turnUrl && turnUser && turnCred);
    if (turnConfigured && turnUrl) {
      iceServers.push({ urls: turnUrl, username: turnUser, credential: turnCred });
    }
    return { iceServers, turnConfigured };
  }
  if (key === "GET conversations") return listConversations((await requireUser()).id);
  if (key === "POST conversations/with") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ peerUserId: z.string().min(1) }));
    return openOrCreateDoctorConversation(user.id, body.peerUserId);
  }
  if (a === "conversations" && b && c === "messages" && method === "POST") return sendMessage((await requireUser()).id, b, (await readJson(request, z.object({ body: z.string() }))).body);
  if (a === "conversations" && b && c === "calls" && method === "POST") {
    const user = await requireUser();
    const body = await readJson(
      request,
      z.object({
        callId: z.string(),
        callType: z.enum(["VOICE", "VIDEO"]),
        outcome: z.enum(["COMPLETED", "MISSED", "DECLINED", "FAILED"]),
        durationSeconds: z.number().int().min(0).optional(),
      }),
    );
    return recordCallEvent(user.id, b, body);
  }
  if (a === "conversations" && b && c === "block" && method === "POST") return setBlocked((await requireUser()).id, b, (await readJson(request, z.object({ blocked: z.boolean() }))).blocked);
  if (a === "conversations" && b && !c && method === "GET") {
    const sp = search(request);
    return getConversation((await requireUser()).id, b, {
      before: sp.get("before"),
      limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
    });
  }

  if (key === "POST reviews") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(
      request,
      z.object({
        bookingId: z.string(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().trim().min(10).max(1000),
        communicationRating: z.number().int().min(1).max(5).optional(),
        professionalismRating: z.number().int().min(1).max(5).optional(),
        listeningRating: z.number().int().min(1).max(5).optional(),
        experienceRating: z.number().int().min(1).max(5).optional(),
        title: z.string().trim().max(100).optional(),
        wouldRecommend: z.boolean().optional(),
      }),
    );
    return createReview(user.id, body.bookingId, body.rating, body.comment, {
      communicationRating: body.communicationRating,
      professionalismRating: body.professionalismRating,
      listeningRating: body.listeningRating,
      experienceRating: body.experienceRating,
      title: body.title,
      wouldRecommend: body.wouldRecommend,
    });
  }
  if (a === "reviews" && b && c === "reply" && (method === "POST" || method === "PUT")) {
    const user = await requireUser(["DOCTOR", "LAWYER", "SALON_OWNER"]);
    const body = await readJson(request, z.object({ reply: z.string().trim().min(5).max(1000) }));
    return replyToReview(user.id, b, body.reply);
  }
  if (key === "GET doctors/provider/reviews") {
    const user = await requireUser(["DOCTOR"]);
    await assertDoctorProfileComplete(user.id);
    const sp = search(request);
    return doctorReviewsDashboardQuery(user.id, {
      q: sp.get("q") || undefined,
      rating: sp.get("rating") ? Number(sp.get("rating")) : undefined,
      mode: sp.get("mode") || undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      sort: sp.get("sort") || undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
  }
  if (key === "GET reviews/me") return myReviews((await requireUser()).id);

  if (a === "bookings" && b && c === "cancel") {
    const user = await requireUser();
    const body = await readJson(request, z.object({ reason: z.string().max(300).optional() }));
    const booking = await prisma.booking.findUnique({ where: { id: b } });
    if (!booking) throw new AppError("Booking not found.", 404, "NOT_FOUND");
    return changeBookingStatus({ bookingId: b, actorId: user.id, actorIsProvider: booking.providerId === user.id, next: "CANCELLED", reason: body.reason });
  }
  if (a === "bookings" && b && c === "reschedule") {
    const user = await requireUser(["MEMBER"]);
    const body = await readJson(request, z.object({ startsAt: z.string(), endsAt: z.string() }));
    return rescheduleBooking({ bookingId: b, memberId: user.id, startsAt: new Date(body.startsAt), endsAt: new Date(body.endsAt) });
  }

  if (key === "POST uploads") {
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Choose a file to upload.", 400, "INVALID_FILE");
    const saved = await savePrivateFile({
      ownerId: user.id,
      bytes: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      fileName: file.name,
      purpose: String(form.get("purpose") || "verification"),
      visibility: form.get("visibility") === "PUBLIC" ? "PUBLIC" : "PRIVATE",
    });
    const moduleName = moduleForRole(user.role);
    if (moduleName && String(form.get("purpose") || "") === "verification") {
      const requestRow = await prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: moduleName } } });
      if (requestRow) {
        await prisma.verificationDocument.create({ data: { requestId: requestRow.id, fileId: saved.id, kind: String(form.get("kind") || "document") } });
      }
    }
    return { id: saved.id, fileName: saved.fileName };
  }
  if (a === "files" && b && method === "GET") {
    const publicCheck = await prisma.uploadedFile.findUnique({ where: { id: b }, select: { visibility: true } });
    if (publicCheck?.visibility === "PUBLIC") {
      return fileResponse(b, "", false);
    }
    const user = await requireUser();
    return fileResponse(b, user.id, isAdmin(user.role));
  }

  if (key === "GET member/summary") return memberSummary((await requireUser(["MEMBER"])).id);
  if (key === "GET admin/stats") {
    await requireAdmin();
    return adminOverview();
  }
  if (key === "GET admin/entrepreneurs") {
    await requireAdmin();
    return listAdminEntrepreneurs(search(request).get("status") || undefined, search(request).get("q") || undefined);
  }
  if (a === "admin" && b === "entrepreneurs" && c && !d && method === "GET") {
    await requireAdmin();
    return getAdminEntrepreneurDetail(c);
  }
  if (a === "admin" && b === "entrepreneurs" && c && d === "reveal-sensitive" && method === "POST") {
    const admin = await requireAdmin();
    return revealEntrepreneurSensitive(c, admin.id);
  }
  if (a === "admin" && b === "entrepreneurs" && c && d === "review" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ decision: z.enum(["APPROVED", "REJECTED"]), note: z.string().max(1000).optional() }));
    return reviewEntrepreneurProfile({ actorId: admin.id, userId: c, decision: body.decision, note: body.note });
  }
  if (key === "GET admin/investors") {
    await requireAdmin();
    return listAdminInvestors(search(request).get("status") || undefined);
  }
  if (a === "admin" && b === "investors" && c && !d && method === "GET") {
    await requireAdmin();
    return getAdminInvestorDetail(c);
  }
  if (a === "admin" && b === "investors" && c && d === "reveal-sensitive" && method === "POST") {
    const admin = await requireAdmin();
    return revealInvestorSensitive(admin.id, c);
  }
  if (a === "admin" && b === "investors" && c && d === "review" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({ decision: z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED"]), note: z.string().max(1000).optional() }),
    );
    return reviewInvestorProfile(admin.id, c, body.decision, body.note);
  }
  if (key === "GET admin/sos" || key === "GET admin/sos-alerts") {
    await requireAdmin();
    return { sessions: await listAdminSosSessions(search(request).get("status") || undefined) };
  }
  if (a === "admin" && b === "sos" && c && !d && method === "GET") {
    const admin = await requireAdmin();
    return getAdminSosSessionDetail(admin.id, c);
  }
  if (a === "admin" && b === "sos" && c && d === "resolve" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ reason: z.string().min(5).max(500) }));
    return resolveAdminSosSession(admin.id, c, body.reason);
  }
  if (key === "GET admin/funding/overview") {
    await requireAdmin();
    return funding.getAdminFundingOverview();
  }
  if (key === "GET admin/proposals") {
    await requireAdmin();
    return funding.listAdminProposals(search(request).get("status") || undefined);
  }
  if (a === "admin" && b === "proposals" && c && d === "decision" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({
        decision: z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED", "PUBLISHED", "UNPUBLISHED", "CLOSED"]),
        note: z.string().max(1000).optional(),
      }),
    );
    return funding.adminReviewProposal(admin.id, c, body.decision, body.note);
  }
  if (a === "admin" && b === "interests" && c && d === "workflow" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({
        status: z.enum([
          "UNDER_ADMIN_REVIEW",
          "MORE_INFORMATION_REQUIRED",
          "INTRODUCTION_PENDING",
          "INTRODUCTION_APPROVED",
          "DISCUSSION_SCHEDULED",
          "DUE_DILIGENCE",
          "NEGOTIATION",
          "AGREEMENT_PENDING",
          "REJECTED",
          "CLOSED",
        ]),
        adminNote: z.string().max(1000).optional(),
        scheduledDiscussionAt: z.string().optional(),
        dueDiligenceNotes: z.string().max(2000).optional(),
      }),
    );
    return funding.adminUpdateInterestWorkflow(admin.id, c, body);
  }
  if (a === "admin" && b === "interests" && c && d === "agreement" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, agreementCreateSchema);
    return funding.createOrUpdateAgreement(admin.id, c, body);
  }
  if (a === "admin" && b === "agreements" && c && d === "authorize-funding" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({
        paymentMethod: z.enum(["ESCROW_GATEWAY", "DIRECT_BANK_TRANSFER", "SANDBOX"]).optional(),
        feeInr: z.coerce.number().min(0).optional(),
      }),
    );
    return funding.authorizeFundingTransaction(admin.id, c, body);
  }
  if (a === "admin" && b === "funding" && c && d === "settle" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({
        settlementRef: z.string().min(4),
        settlementAmountInr: z.coerce.number().positive().optional(),
        partial: z.boolean().optional(),
        note: z.string().max(500).optional(),
      }),
    );
    return funding.adminReleaseSettlement(admin.id, c, body);
  }
  if (a === "admin" && b === "refunds-disputes" && c && d === "action" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(
      request,
      z.object({
        action: z.enum(["MAKER_APPROVE", "CHECKER_CONFIRM", "REJECT"]),
        note: z.string().min(5).max(1000),
        providerRefundRef: z.string().optional(),
      }),
    );
    return funding.makerCheckerRefundAction(admin.id, c, body.action, body.note, body.providerRefundRef);
  }
  if (key === "GET admin/glow-overview") {
    await requireAdmin();
    return glowAdminOverview(search(request));
  }
  if (key === "GET admin/verifications") {
    await requireAdmin();
    const moduleName = search(request).get("module");
    if (!moduleName) throw new AppError("Choose a module.", 400, "VALIDATION_ERROR");
    return listVerifications(moduleName as ModuleKey, search(request).get("status") || undefined);
  }
  if (a === "admin" && b === "verifications" && c && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ decision: z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED", "SUSPENDED"]), note: z.string().max(500).optional() }));
    return reviewVerification({ actorId: admin.id, requestId: c, decision: body.decision, note: body.note });
  }
  if (key === "GET admin/users") {
    await requireAdmin();
    return listUsers(search(request));
  }
  if (a === "admin" && b === "users" && c && method === "POST") {
    const admin = await requireAdmin();
    if (key.startsWith("POST") && !isAdmin(admin.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
    const body = await readJson(request, z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]), reason: z.string().min(3).max(300) }));
    return setUserStatus(admin.id, admin.role, c, body.status, body.reason);
  }
  if (a === "admin" && b === "events" && c && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ decision: z.enum(["PUBLISHED", "REJECTED", "CHANGES_REQUESTED"]), note: z.string().optional() }));
    return reviewEvent(admin.id, c, body.decision, body.note);
  }
  if (a === "admin" && b === "proposals" && c && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ decision: z.enum(["PUBLISHED", "REJECTED", "CHANGES_REQUESTED"]), note: z.string().optional() }));
    return venture.reviewProposal(admin.id, c, body.decision, body.note);
  }
  if (key === "POST admin/refunds") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ orderId: z.string(), amountMinor: z.number().int().positive(), reason: z.string().min(3), idempotencyKey: z.string().min(8) }));
    return createRefund({ actorId: admin.id, ...body });
  }
  if (key === "GET admin/audit") {
    await requireAdmin();
    return prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  }
  if (key === "POST admin/staff") {
    const admin = await requireAdmin();
    return createStaff(admin.role, await readJson(request, z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(10), role: z.enum(["ADMIN", "SUPER_ADMIN"]) })));
  }
  if (key === "GET admin/settings") {
    await requireAdmin();
    return prisma.platformSetting.findMany();
  }
  if (key === "POST admin/settings") {
    const admin = await requireAdmin();
    const body = await readJson(request, z.object({ key: z.enum(["commission_bps", "cancel_window_hours", "unpaid_hold_minutes"]), value: z.string().regex(/^\d+$/) }));
    const saved = await prisma.platformSetting.upsert({ where: { key: body.key }, create: body, update: { value: body.value } });
    await audit({ actorId: admin.id, action: "UPDATE_SETTING", resourceType: "PlatformSetting", resourceId: saved.key, reason: body.value });
    return saved;
  }
  if (key === "GET admin/export/bookings") {
    await requireAdmin();
    const rows = await prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: { id: true, module: true, status: true, amountMinor: true, startsAt: true, createdAt: true },
    });
    const csv = ["id,module,status,amountMinor,startsAt,createdAt", ...rows.map((row) => `${row.id},${row.module},${row.status},${row.amountMinor},${row.startsAt.toISOString()},${row.createdAt.toISOString()}`)].join("\n");
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=bookings.csv" } });
  }

  if (key === "GET location/geocode") {
    const sp = search(request);
    const q = sp.get("q")?.trim();
    const lat = sp.get("lat")?.trim();
    const lng = sp.get("lng")?.trim();
    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (apiKey && (q || (lat && lng))) {
      const url = q
        ? `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&key=${encodeURIComponent(apiKey)}`
        : `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${lat},${lng}`)}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{
            place_id?: string;
            formatted_address?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
            address_components?: Array<{ long_name?: string; short_name?: string; types?: string[] }>;
          }>;
        };
        if (data.status === "OK" && Array.isArray(data.results)) {
          return data.results.slice(0, 5).map((r, idx) => {
            const comps = r.address_components || [];
            const pick = (type: string) => comps.find((c) => c.types?.includes(type))?.long_name || "";
            return {
              place_id: r.place_id || String(idx),
              display_name: r.formatted_address || "",
              lat: String(r.geometry?.location?.lat ?? ""),
              lon: String(r.geometry?.location?.lng ?? ""),
              components: {
                country: pick("country"),
                state: pick("administrative_area_level_1"),
                city: pick("locality") || pick("administrative_area_level_2") || pick("administrative_area_level_3"),
                pincode: pick("postal_code"),
                streetAddress: [pick("street_number"), pick("route"), pick("sublocality_level_1")].filter(Boolean).join(", ") || r.formatted_address || "",
              },
            };
          });
        }
      }
    }
    const mapNominatimAddress = (addr?: Record<string, string>, displayName?: string) => {
      if (!addr) return undefined;
      return {
        country: addr.country || "",
        state: addr.state || addr.region || "",
        city: addr.city || addr.town || addr.state_district || addr.county || addr.village || "",
        pincode: addr.postcode || "",
        streetAddress: [addr.house_number, addr.road, addr.neighbourhood, addr.suburb].filter(Boolean).join(", ") || displayName || "",
      };
    };
    if (q) {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "FightDFear/1.0 (support@fightdfear.local)",
          },
        },
      );
      if (!res.ok) throw new AppError("Location search failed.", 502, "GEOCODE_FAILED");
      const items = (await res.json()) as Array<{
        place_id?: number | string;
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: Record<string, string>;
      }>;
      return items.map((item) => ({
        place_id: item.place_id ?? "",
        display_name: item.display_name ?? "",
        lat: item.lat ?? "",
        lon: item.lon ?? "",
        components: mapNominatimAddress(item.address, item.display_name),
      }));
    }
    if (lat && lng) {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "FightDFear/1.0 (support@fightdfear.local)",
          },
        },
      );
      if (res.ok) {
        const item = (await res.json()) as {
          place_id?: number;
          display_name?: string;
          lat?: string;
          lon?: string;
          address?: Record<string, string>;
        };
        if (item?.display_name) {
          return [
            {
              place_id: item.place_id || "gps",
              display_name: item.display_name,
              lat: item.lat || lat,
              lon: item.lon || lng,
              components: mapNominatimAddress(item.address, item.display_name),
            },
          ];
        }
      }
    }
    return [];
  }

  if (method === "GET" && a === "fitness" && path.includes("delete")) {
    throw new AppError("Use POST or DELETE to deactivate a package.", 405, "METHOD_NOT_ALLOWED");
  }

  throw new AppError("This endpoint does not exist.", 404, "NOT_FOUND");
}

const proposalBody = z.object({
  id: z.string().optional(),
  title: z.string().min(3),
  summary: z.string().min(10),
  problem: z.string().min(10),
  solution: z.string().min(10),
  targetMarket: z.string().min(2),
  businessModel: z.string().min(2),
  revenueModel: z.string().min(2),
  stage: z.string().min(2),
  funding: z.string(),
  useOfFunds: z.string().min(2),
  projections: z.string().min(2),
  team: z.string().min(2),
  visibility: z.enum(["PUBLIC", "RESTRICTED"]),
  submit: z.boolean().optional(),
});
