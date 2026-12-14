import type { ModuleKey, Prisma, User, UserRole } from "@prisma/client";
import { createEmptyEntrepreneurData } from "@/lib/entrepreneur-profile";
import { createEmptyInvestorData } from "@/lib/investor-profile";
import { AppError } from "@/lib/errors";
import { canAssignRole } from "@/lib/rbac";
import { PORTAL_ALLOWED_ROLES, type PortalKey } from "@/lib/portal-auth";
import { hashSecret, randomOtp, randomToken, secretsMatch } from "@/lib/secrets";
import { hmacSha256, signaturesMatch } from "@/lib/signatures";
import { assertPasswordStrength, hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, toPublicUser } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import { rateLimit } from "@/server/security/rate-limit";
import { audit } from "@/server/services/audit-service";
import { notify, notifyAdmins } from "@/server/services/notification-service";
import { sendEmail } from "@/server/services/email-service";
import { enqueue } from "@/server/services/job-service";
import { renderOtpEmail } from "@/server/email/otp-template";
import { renderBrandedEmail, resolveAppOrigin } from "@/server/email/branded-template";

const ROLE_MODULE: Partial<Record<UserRole, ModuleKey>> = {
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

async function issueOtp(user: User, purpose: string) {
  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: user.id,
      target: user.email,
      purpose,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });
  const emailContent = renderOtpEmail({
    recipientName: user.name,
    greeting: user.name ? `Hello ${user.name},` : "Hello,",
    role: user.role === "MEMBER" ? "Member" : undefined,
    moduleName: "Account Verification",
    subject: "Verify your Fight D Fear account",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });
  try {
    const result = await sendEmail({
      to: user.email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError(
        "Email verification service is not configured. Please contact support.",
        503,
        "SMTP_NOT_CONFIGURED",
      );
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send verification email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }
  return code;
}

const DOCTOR_OTP_PURPOSE = "doctor-register";
const USER_OTP_PURPOSE = "user-register";
const LAWYER_OTP_PURPOSE = "lawyer-register";
const TRAINER_OTP_PURPOSE = "trainer-register";
const GLOW_OTP_PURPOSE = "glow-register";
const CENTRE_OTP_PURPOSE = "centre-register";
const DOCTOR_OTP_TTL_MS = 5 * 60 * 1000;
const DOCTOR_OTP_COOLDOWN_MS = 60 * 1000;
const DOCTOR_OTP_MAX_ATTEMPTS = 5;
const DOCTOR_VERIFICATION_TOKEN_TTL_MS = 30 * 60 * 1000;

function emailTokenSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be configured.");
  }
  return secret;
}

function signDoctorEmailToken(email: string, otpId: string): string {
  const exp = Date.now() + DOCTOR_VERIFICATION_TOKEN_TTL_MS;
  const sig = hmacSha256(emailTokenSecret(), `${email}|${otpId}|${exp}`);
  return `${otpId}.${exp}.${sig}`;
}

export async function consumedRegistrationToken(email: string, purpose: string) {
  const clean = email.toLowerCase().trim();
  const otp = await prisma.otpCode.findFirst({
    where: { target: clean, purpose, consumedAt: { not: null } },
    orderBy: { consumedAt: "desc" },
  });
  if (!otp?.consumedAt || otp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS) {
    throw new AppError(
      "Please verify your email address with OTP before completing registration.",
      400,
      "EMAIL_NOT_VERIFIED",
    );
  }
  return signDoctorEmailToken(clean, otp.id);
}

function parseDoctorEmailToken(email: string, token: string): { otpId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [otpId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!otpId || !Number.isFinite(exp) || exp < Date.now()) return null;
  const expected = hmacSha256(emailTokenSecret(), `${email}|${otpId}|${exp}`);
  if (!signaturesMatch(expected, sig)) return null;
  return { otpId };
}

export async function requestDoctorRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`doctor-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`doctor-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: DOCTOR_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: DOCTOR_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: DOCTOR_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });

  const emailContent = renderOtpEmail({
    greeting: "Hello Doctor,",
    role: "Doctor",
    moduleName: "Women Doctors",
    subject: "Your Fight D Fear Doctor Registration OTP",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });

  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError(
      "Failed to send OTP email. Please check your email address or try again later.",
      502,
      "EMAIL_DELIVERY_FAILED",
    );
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your registered email address.",
  };
}

export async function verifyDoctorRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: DOCTOR_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function requestUserRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`user-otp-ip:${clientIp}`, 15, 15 * 60 * 1000);
  await rateLimit(`user-otp:${email}`, 3, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: USER_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: USER_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: USER_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });

  const emailContent = renderOtpEmail({
    greeting: "Hello,",
    role: "Member",
    moduleName: "Account Verification",
    subject: "Verify your Fight D Fear account",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });

  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP sent successfully to your email address.",
  };
}

export async function verifyUserRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: USER_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerUserAccount(input: {
  name: string;
  email: string;
  phone: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  mapAddress?: string;
  gender?: string;
  womenEligibilityConfirmed?: boolean;
  dateOfBirth?: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== USER_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  let dobDate: Date | null = null;
  if (input.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)) {
    const [y, m, d] = input.dateOfBirth.split("-").map(Number);
    dobDate = new Date(Date.UTC(y, m - 1, d));
  }
  const normalizedGender = input.womenEligibilityConfirmed
    ? "Woman"
    : input.gender || "Woman";
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    return tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "MEMBER",
        status: "ACTIVE",
        emailVerified: true,
        memberProfile: {
          create: {
            city: input.city.trim(),
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
            mapAddress: input.mapAddress?.trim() || null,
            gender: normalizedGender,
            dateOfBirth: dobDate && !Number.isNaN(dobDate.getTime()) ? dobDate : null,
            profileCompleted: false,
          },
        },
      },
    });
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });
  if (input.womenEligibilityConfirmed) {
    await audit({
      actorId: user.id,
      action: "WOMEN_ELIGIBILITY_CONFIRMED",
      resourceType: "User",
      resourceId: user.id,
      metadata: { confirmedAt: new Date().toISOString() },
    });
  }

  return {
    userId: user.id,
    email: user.email,
    message: "Your Fight D Fear account has been created successfully. You can now log in using your registered email address and password.",
  };
}

export async function requestLawyerRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`lawyer-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`lawyer-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: LAWYER_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: LAWYER_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: LAWYER_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });

  const emailContent = renderOtpEmail({
    greeting: "Hello Advocate,",
    role: "Lawyer",
    moduleName: "Women Lawyers",
    subject: "Your Fight D Fear Lawyer Registration OTP",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });

  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address.",
  };
}

export async function verifyLawyerRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: LAWYER_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerLawyerAccount(input: {
  name: string;
  barCouncilId: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== LAWYER_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new AppError("Please enter a valid 10-digit mobile number.", 400, "INVALID_PHONE");
  }
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  const cleanBarId = input.barCouncilId.trim().replace(/\s+/g, "").toUpperCase();
  const existingBarId = await prisma.lawyerProfile.findFirst({
    where: { barCouncilId: { equals: cleanBarId, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingBarId) {
    throw new AppError("An account with this Bar Council Enrollment ID already exists.", 409, "BAR_ID_IN_USE");
  }
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "LAWYER",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
        lawyerProfile: {
          create: {
            practiceAreas: "",
            barCouncilId: cleanBarId,
            qualifications: "LLB",
            experienceYears: 0,
            officeAddress: "",
            city: "",
            bio: "",
            feeMinor: 0,
            modes: "BOTH",
            professionalData: {
              schemaVersion: 2,
              isDraft: true,
              personal: {
                firstName: input.name.trim(),
                phone: cleanPhone,
                email,
              },
              enrollment: {
                enrollmentNumber: cleanBarId,
              },
            },
          },
        },
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "LAWYERS", status: "DRAFT" },
    });

    return newUser;
  });

  const loginUrl = `${resolveAppOrigin()}/lawyer/login`;
  const welcomeEmail = renderBrandedEmail({
    subject: "Welcome to Fight D Fear — Lawyer Account Created",
    moduleName: "Women Lawyers",
    heading: "Welcome to Fight D Fear!",
    subHeading: "Your Women Lawyers account has been successfully created.",
    greeting: `Dear Advocate ${user.name},`,
    statusLabel: "PENDING VERIFICATION",
    statusTone: "warning",
    paragraphs: [
      "Your Fight D Fear lawyer account has been created successfully.",
      "Please complete your professional profile and submit your credentials for administrative verification before appearing in the marketplace.",
    ],
    infoTitle: "Registration Summary",
    infoItems: [
      { label: "Registered Email", value: user.email },
      { label: "Bar Council ID", value: cleanBarId },
      { label: "Account Status", value: "Pending Verification" },
    ],
    stepsTitle: "Next Steps",
    steps: [
      "Sign in to your Lawyer Portal.",
      "Complete your practice and chamber details.",
      "Upload required Bar Council & identity documents.",
      "Submit your profile for administrative review.",
    ],
    ctaLabel: "Complete My Lawyer Profile",
    ctaUrl: loginUrl,
    securityLines: [
      "Registration alone does not grant marketplace publication.",
      "Your profile will become visible after administrative approval.",
    ],
  });
  await sendEmail({
    to: user.email,
    subject: welcomeEmail.subject,
    body: welcomeEmail.text,
    html: welcomeEmail.html,
    attachments: [welcomeEmail.attachment],
  }).catch((err) => {
    console.error("Failed to send lawyer registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || cleanPhone,
    barCouncilId: cleanBarId,
    emailVerified: user.emailVerified,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
    termsAccepted: true,
    message: "Your lawyer account has been created successfully. You can now log in using your registered email address and password.",
  };
}

const EVENT_HOST_OTP_PURPOSE = "event-host-register";
const EVENT_HOST_OTP_TTL_MS = 10 * 60 * 1000;
const EVENT_HOST_OTP_COOLDOWN_MS = 30 * 1000;

export async function requestEventHostRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`event-host-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`event-host-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: EVENT_HOST_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - EVENT_HOST_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((EVENT_HOST_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: EVENT_HOST_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: EVENT_HOST_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + EVENT_HOST_OTP_TTL_MS),
    },
  });

  const subject = "Your Fight D Fear Event Host Registration OTP";
  const body = [
    "Hello,",
    "",
    `Your 6-digit verification OTP for Fight D Fear Event Host registration is: ${code}`,
    "",
    "This OTP is valid for 10 minutes. Do not share it with anyone.",
    "",
    "Best Regards,",
    "Fight D Fear Team",
  ].join("\n");

  let delivered = false;
  try {
    const result = await sendEmail(email, subject, body);
    delivered = result.delivered;
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError(
      "Failed to send OTP email. Please check your email address or try again later.",
      502,
      "EMAIL_DELIVERY_FAILED",
    );
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address. Valid for 5 minutes.",
  };
}

export async function verifyEventHostRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: EVENT_HOST_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= 5) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerEventHostAccount(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== EVENT_HOST_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - 30 * 60 * 1000
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "EVENT_HOST",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
        eventHostProfile: {
          create: {
            organization: "",
            city: "",
            bio: "",
            professionalData: {
              lastSavedStep: 0,
              identity: {
                fullName: input.name.trim(),
                officialPhone: cleanPhone,
              },
            },
          },
        },
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "EVENTS", status: "INCOMPLETE" },
    });

    return newUser;
  });

  await notify({
    userId: user.id,
    type: "REGISTRATION",
    title: "Welcome to Fight D Fear Event Host Studio",
    body: "Your Event Host account was created. Complete your 11-section organizer profile to submit for verification.",
    href: "/women-events/organizer/profile-completion",
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your Event Host account has been created successfully! Please sign in to continue.",
  };
}

export async function requestTrainerRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`trainer-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`trainer-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: TRAINER_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: TRAINER_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: TRAINER_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });

  const emailContent = renderOtpEmail({
    greeting: "Hello Coach,",
    role: "Fitness Trainer",
    moduleName: "Fitness & Wellness",
    subject: "Your Fight D Fear Fitness Trainer Registration OTP",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });

  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address.",
  };
}

export async function verifyTrainerRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: TRAINER_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerTrainerAccount(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== TRAINER_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "FITNESS_TRAINER",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "FITNESS", status: "DRAFT" },
    });

    return newUser;
  });

  const profileUrl = `${resolveAppOrigin()}/fitness/trainer/login?redirect=/fitness/trainer/profile-completion`;
  const trainerWelcome = renderBrandedEmail({
    subject: "Welcome to Fight D Fear — Fitness Trainer Account Created",
    moduleName: "Fitness & Wellness",
    heading: "Welcome to Fight D Fear!",
    subHeading: "Your Fitness Trainer account has been successfully created.",
    greeting: `Hello Coach ${user.name},`,
    statusLabel: "PENDING VERIFICATION",
    statusTone: "warning",
    paragraphs: [
      "Thank you for joining Fight D Fear. Your Fitness Trainer account has been created successfully.",
      "Before your Coach Studio profile can go live in the Fitness & Wellness marketplace, you must complete your onboarding profile and receive administrative approval.",
    ],
    infoTitle: "Account Summary",
    infoItems: [
      { label: "Registered Email", value: user.email },
      { label: "Account Role", value: "Fitness Trainer" },
      { label: "Verification Status", value: "Pending Profile Completion & Approval" },
    ],
    stepsTitle: "Next Steps to Activate Your Coach Studio",
    steps: [
      "Complete your professional profile.",
      "Configure your coaching availability.",
      "Upload required professional credentials.",
      "Submit your profile for administrative verification.",
    ],
    ctaLabel: "Complete My Trainer Profile",
    ctaUrl: profileUrl,
    securityLines: [
      "Account creation does not grant administrative approval or marketplace publication.",
      "If you did not create this account, please contact Fight D Fear support immediately.",
    ],
  });
  await sendEmail({
    to: user.email,
    subject: trainerWelcome.subject,
    body: trainerWelcome.text,
    html: trainerWelcome.html,
    attachments: [trainerWelcome.attachment],
  }).catch((err) => {
    console.error("Failed to send trainer registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your trainer account has been created successfully. You can now log in using your registered email address and password.",
  };
}

export async function requestGlowRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`glow-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`glow-otp:${email}`, 8, 15 * 60 * 1000);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  const recentOtp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: GLOW_OTP_PURPOSE, createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) } },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - (Date.now() - recentOtp.createdAt.getTime())) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }
  const now = new Date();
  await prisma.otpCode.updateMany({
    where: { target: email, purpose: GLOW_OTP_PURPOSE, consumedAt: null, expiresAt: { gt: now } },
    data: { expiresAt: now },
  });
  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: { userId: null, target: email, purpose: GLOW_OTP_PURPOSE, codeHash: hashSecret(code), expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS) },
  });
  const emailContent = renderOtpEmail({
    greeting: "Hello,",
    role: "Glow Space partner",
    moduleName: "Glow Space",
    subject: "Your Fight D Fear Glow Space Registration OTP",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });
  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }
  return {
    sent: true,
    email,
    cooldownSeconds: Math.round(DOCTOR_OTP_COOLDOWN_MS / 1000),
    expiresInSeconds: Math.round(DOCTOR_OTP_TTL_MS / 1000),
    message: "A verification code has been sent to your email.",
  };
}

export async function verifyGlowRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({ where: { target: email, purpose: GLOW_OTP_PURPOSE }, orderBy: { createdAt: "desc" } });
  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError(otp && otp.expiresAt.getTime() <= Date.now() ? "This OTP has expired. Request a new code." : "The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }
  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  return { verified: true, email, emailVerificationToken: signDoctorEmailToken(email, otp.id), message: "Email verified successfully." };
}

export async function registerGlowAccount(input: {
  name: string;
  salonName?: string;
  providerType: "SALON" | "INDEPENDENT";
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);
  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (!verifiedOtp || verifiedOtp.target !== email || verifiedOtp.purpose !== GLOW_OTP_PURPOSE || !verifiedOtp.consumedAt || verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }
  if (input.confirmPassword !== input.password) throw new AppError("Password and Confirm Password do not match.", 400, "PASSWORD_MISMATCH");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) throw new AppError("Enter a valid 10-digit Indian mobile number.", 400, "VALIDATION_ERROR");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  const salonName = input.providerType === "SALON" ? (input.salonName || "").trim() : input.name.trim();
  if (salonName.length < 2) throw new AppError("Enter the salon or business name.", 400, "VALIDATION_ERROR");
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { name: input.name.trim(), email, phone: cleanPhone, passwordHash, role: "SALON_OWNER", status: "PENDING_VERIFICATION", emailVerified: true },
    });
    await tx.verificationRequest.create({ data: { userId: created.id, module: "GLOW_SPACE", status: "DRAFT" } });
    await tx.salon.create({
      data: {
        ownerId: created.id,
        name: salonName,
        description: "Profile pending",
        address: "Pending",
        city: "Pending",
        phone: cleanPhone,
        hygieneNotes: "Pending",
        hours: [],
        providerType: input.providerType,
        designation: input.providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner",
        profileData: {
          identity: { providerType: input.providerType, businessName: input.providerType === "SALON" ? salonName : "", ownerName: input.name.trim(), designation: input.providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner" },
        },
      },
    });
    return created;
  });
  const profileUrl = `${resolveAppOrigin()}/salons/login`;
  const welcome = renderBrandedEmail({
    subject: "Welcome to Fight D Fear — Glow Space Account Created",
    moduleName: "Glow Space",
    heading: "Welcome to Glow Space",
    subHeading: "Your beauty and wellness partner account has been created.",
    greeting: `Hello ${user.name},`,
    statusLabel: "PROFILE PENDING",
    statusTone: "warning",
    paragraphs: [
      "Your Glow Space account is ready. Complete your professional profile and submit it for administrator review before accepting bookings.",
      "Registration does not publish your studio or activate payouts.",
    ],
    infoTitle: "Account Summary",
    infoItems: [
      { label: "Provider type", value: input.providerType === "SALON" ? "Salon / Beauty & Wellness Business" : "Independent Stylist" },
      { label: "Name", value: user.name },
      { label: "Business", value: salonName },
      { label: "Email", value: user.email },
    ],
    ctaLabel: "Sign In to Complete Profile",
    ctaUrl: profileUrl,
  });
  await sendEmail({ to: user.email, subject: welcome.subject, body: welcome.text, html: welcome.html, attachments: [welcome.attachment] }).catch((err) => {
    console.error("Failed to send Glow Space welcome email:", err);
  });
  await notify({ userId: user.id, type: "REGISTRATION", title: "Glow Space account created", body: "Complete your professional profile to request verification.", href: "/salons/profile-completion" });
  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });
  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    phone: cleanPhone,
    providerType: input.providerType,
    salonName,
    message: "Your Glow Space account has been created successfully.",
  };
}

export async function requestCentreRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`centre-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`centre-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: CENTRE_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: CENTRE_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: CENTRE_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
    },
  });

  const emailContent = renderOtpEmail({
    greeting: "Hello Centre Owner,",
    role: "Martial Arts Centre",
    moduleName: "Martial Arts",
    subject: "Your Fight D Fear Martial Arts Centre Registration OTP",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });

  try {
    const result = await sendEmail({
      to: email,
      subject: emailContent.subject,
      body: emailContent.text,
      html: emailContent.html,
      attachments: [emailContent.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: Math.round(DOCTOR_OTP_TTL_MS / 1000),
    message: "OTP has been sent to your email address.",
  };
}

export async function verifyCentreRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`otp-verify:${email}`, 10, 15 * 60 * 1000);
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: CENTRE_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerCentreAccount(input: {
  centreName: string;
  name: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== CENTRE_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  try {
    assertPasswordStrength(input.password);
  } catch (error) {
    throw new AppError(
      error instanceof Error ? error.message : "Use 10–72 characters with uppercase, lowercase, and a number.",
      400,
      "WEAK_PASSWORD",
    );
  }
  if (input.confirmPassword !== input.password) {
    throw new AppError("Password and confirm password must match.", 400, "PASSWORD_MISMATCH");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  const passwordHash = await hashPassword(input.password);
  const cleanCentreName = input.centreName.trim();
  const cleanOwnerName = input.name.trim();

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: cleanOwnerName,
        email,
        phone: cleanPhone,
        passwordHash,
        role: "MARTIAL_ARTS_CENTRE",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
      },
    });

    await tx.martialCentre.create({
      data: {
        ownerId: newUser.id,
        name: cleanCentreName,
        philosophy: "",
        methodology: "",
        address: "",
        city: "",
        facilities: "",
        bio: "",
        phone: cleanPhone,
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "MARTIAL_ARTS", status: "DRAFT" },
    });

    return newUser;
  });

  const loginUrl = `${resolveAppOrigin()}/centres/login?email=${encodeURIComponent(user.email)}`;
  const centreWelcome = renderBrandedEmail({
    subject: "Welcome to Fight D Fear — Martial Arts Centre Account Created",
    moduleName: "Martial Arts",
    heading: "Welcome to Fight D Fear!",
    subHeading: "Your Martial Arts Centre account has been created successfully.",
    greeting: `Hello ${user.name},`,
    statusLabel: "PENDING VERIFICATION",
    statusTone: "warning",
    paragraphs: [
      `Your Martial Arts Centre account for ${cleanCentreName} has been created successfully.`,
      "Complete your centre profile and submit your registration credentials for administrative verification before publishing batches to members.",
    ],
    infoTitle: "Registration Summary",
    infoItems: [
      { label: "Centre Name", value: cleanCentreName },
      { label: "Owner / Head Coach", value: cleanOwnerName },
      { label: "Registered Email", value: user.email },
      { label: "Verification Status", value: "Pending Profile Completion & Approval" },
    ],
    stepsTitle: "Next Steps to Activate Your Centre",
    steps: [
      "Sign in to your Martial Arts Centre workspace.",
      "Complete your centre identity, venue location, disciplines, and operating hours.",
      "Upload your private verification registration document and accept declarations.",
      "Submit your profile for administrative review.",
    ],
    ctaLabel: "Continue to Centre Login",
    ctaUrl: loginUrl,
    securityLines: [
      "Account creation alone does not grant marketplace listing or operational batch access.",
      "If you did not create this account, please contact Fight D Fear support immediately.",
    ],
  });
  await sendEmail({
    to: user.email,
    subject: centreWelcome.subject,
    body: centreWelcome.text,
    html: centreWelcome.html,
    attachments: [centreWelcome.attachment],
  }).catch((err) => {
    console.error("Failed to send centre registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your Martial Arts Centre account has been created successfully. You can now sign in with your registered email and password.",
  };
}

export async function registerAccount(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword?: string;
  emailVerificationToken?: string;
  centreName?: string;
  role: UserRole;
  clientIp?: string;
}) {
  if (!canAssignRole(null, input.role)) {
    throw new AppError("That account type cannot be created here.", 403, "FORBIDDEN");
  }

  const isDoctor = input.role === "DOCTOR";

  if (isDoctor) {
    if (
      input.password.length < 6 ||
      input.password.length > 72 ||
      !/\d/.test(input.password) ||
      !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(input.password)
    ) {
      throw new AppError(
        "At least 6 characters, including a number and a special character (!@#$%^&*)",
        400,
        "WEAK_PASSWORD",
      );
    }
    if (input.confirmPassword !== undefined && input.confirmPassword !== input.password) {
      throw new AppError("Password and Confirm Password do not match.", 400, "PASSWORD_MISMATCH");
    }
  } else {
    try {
      assertPasswordStrength(input.password);
    } catch (error) {
      throw new AppError(
        error instanceof Error ? error.message : "Password does not meet requirements: use 10+ characters with uppercase, lowercase, and a number.",
        400,
        "WEAK_PASSWORD",
      );
    }
  }
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  const canResumePendingMember =
    Boolean(existing) &&
    input.role === "MEMBER" &&
    existing!.role === "MEMBER" &&
    !existing!.emailVerified &&
    existing!.status === "PENDING_VERIFICATION";

  if (existing && !canResumePendingMember) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  if (isDoctor) {
    const parsedToken = input.emailVerificationToken
      ? parseDoctorEmailToken(email, input.emailVerificationToken)
      : null;
    if (!parsedToken) {
      throw new AppError(
        "Please verify your email address with OTP before completing registration.",
        400,
        "EMAIL_NOT_VERIFIED",
      );
    }
    const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
    if (
      !verifiedOtp ||
      verifiedOtp.target !== email ||
      verifiedOtp.purpose !== DOCTOR_OTP_PURPOSE ||
      !verifiedOtp.consumedAt ||
      verifiedOtp.consumedAt.getTime() < Date.now() - DOCTOR_VERIFICATION_TOKEN_TTL_MS
    ) {
      throw new AppError(
        "Email OTP verification has expired. Please verify your email again.",
        400,
        "EMAIL_NOT_VERIFIED",
      );
    }
  }

  const phone = input.phone?.trim() || null;
  if (isDoctor && !phone) {
    throw new AppError("Phone Number is required.", 400, "VALIDATION_ERROR");
  }
  if (phone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone } });
    if (existingPhone && existingPhone.id !== existing?.id) {
      throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
  }
  const passwordHash = await hashPassword(input.password);
  const moduleKey = ROLE_MODULE[input.role];
  const code = isDoctor ? "" : randomOtp();

  const { user, otpId } = await prisma.$transaction(async (tx) => {
    const targetUser = canResumePendingMember && existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: {
            name: input.name.trim(),
            phone,
            passwordHash,
          },
        })
      : await tx.user.create({
          data: {
            name: input.name.trim(),
            email,
            phone,
            passwordHash,
            role: input.role,
            status: "PENDING_VERIFICATION",
            emailVerified: isDoctor,
            ...(input.role === "MEMBER" ? { memberProfile: { create: {} } } : {}),
          },
        });

    if (canResumePendingMember) {
      await tx.memberProfile.upsert({
        where: { userId: targetUser.id },
        create: { userId: targetUser.id },
        update: {},
      });
    }

    if (moduleKey && !canResumePendingMember) {
      await tx.verificationRequest.create({
        data: { userId: targetUser.id, module: moduleKey, status: "DRAFT" },
      });
    }

    if (input.role === "MARTIAL_ARTS_CENTRE" && !canResumePendingMember) {
      await tx.martialCentre.create({
        data: {
          ownerId: targetUser.id,
          name: input.centreName?.trim() || `${targetUser.name}'s Centre`,
          philosophy: "",
          methodology: "",
          address: "",
          city: "",
          facilities: "",
          bio: "",
          phone: targetUser.phone,
        },
      });
    }

    let createdOtpId: string | null = null;
    if (!isDoctor) {
      const now = new Date();
      await tx.otpCode.updateMany({
        where: {
          userId: targetUser.id,
          purpose: "verify-email",
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: { expiresAt: now },
      });
      const otpRow = await tx.otpCode.create({
        data: {
          userId: targetUser.id,
          target: targetUser.email,
          purpose: "verify-email",
          codeHash: hashSecret(code),
          expiresAt: new Date(Date.now() + DOCTOR_OTP_TTL_MS),
        },
      });
      createdOtpId = otpRow.id;
    }

    return { user: targetUser, otpId: createdOtpId };
  });

  if (isDoctor) {
    await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

    return {
      userId: user.id,
      email: user.email,
      needsVerification: false,
      message: "Your account has been created successfully. Please sign in to continue.",
    };
  }

  const otpEmail = renderOtpEmail({
    recipientName: user.name,
    greeting: user.name ? `Hello ${user.name},` : "Hello,",
    role: user.role === "MEMBER" ? "Member" : undefined,
    moduleName: "Account Verification",
    subject: "Verify your Fight D Fear account",
    otp: code,
    validityMinutes: Math.round(DOCTOR_OTP_TTL_MS / 60000),
  });
  try {
    const result = await sendEmail({
      to: user.email,
      subject: otpEmail.subject,
      body: otpEmail.text,
      html: otpEmail.html,
      attachments: [otpEmail.attachment],
    });
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      if (otpId) {
        await prisma.otpCode.update({ where: { id: otpId }, data: { expiresAt: new Date() } }).catch(() => {});
      }
      throw new AppError(
        "Email verification service is not configured. Please contact support.",
        503,
        "SMTP_NOT_CONFIGURED",
      );
    }
  } catch (error) {
    if (otpId) {
      await prisma.otpCode.update({ where: { id: otpId }, data: { expiresAt: new Date() } }).catch(() => {});
    }
    if (error instanceof AppError) throw error;
    throw new AppError(
      "Could not send the verification email right now. Please try again shortly.",
      502,
      "EMAIL_DELIVERY_FAILED",
    );
  }

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    needsVerification: true,
    cooldownSeconds: Math.round(DOCTOR_OTP_COOLDOWN_MS / 1000),
    expiresInSeconds: Math.round(DOCTOR_OTP_TTL_MS / 1000),
    message: "Verification code sent to your email address. Please enter it to activate your account.",
  };
}

export async function requestOtp(email: string, purpose: string, clientIp = "unknown") {
  const cleanEmail = email.toLowerCase().trim();
  await rateLimit(`otp-ip:${clientIp}`, 15, 15 * 60 * 1000);
  await rateLimit(`otp:${cleanEmail}`, 3, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (!user) return { sent: true, cooldownSeconds: 60, expiresInSeconds: 300 };
  const recent = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose, createdAt: { gt: new Date(Date.now() - DOCTOR_OTP_COOLDOWN_MS) } },
    orderBy: { createdAt: "desc" },
  });
  if (recent) {
    const waitSeconds = Math.max(1, Math.ceil((DOCTOR_OTP_COOLDOWN_MS - (Date.now() - recent.createdAt.getTime())) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new code.`, 429, "OTP_COOLDOWN");
  }
  await prisma.otpCode.updateMany({
    where: { userId: user.id, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { expiresAt: new Date() },
  });
  await issueOtp(user, purpose);
  return { sent: true, cooldownSeconds: 60, expiresInSeconds: 300 };
}

export async function verifyOtp(email: string, code: string, purpose: string) {
  const cleanEmail = email.toLowerCase().trim();
  await rateLimit(`otp-verify:${cleanEmail}`, 10, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (!user) throw new AppError("The verification code is invalid or has expired.", 400, "INVALID_OTP");
  const otp = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw new AppError("The verification code is invalid or has expired.", 400, "INVALID_OTP");
  if (otp.attempts >= DOCTOR_OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new verification code.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect verification code. Please check your email and try again.", 400, "INVALID_OTP");
  }
  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This verification code has already been used. Please request a new code.", 400, "INVALID_OTP");
  }
  const status = user.role === "MEMBER" ? "ACTIVE" : user.status;
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, status },
  });
  if (updated.role === "MARTIAL_ARTS_CENTRE") {
    await prisma.martialCentre.upsert({
      where: { ownerId: updated.id },
      create: {
        ownerId: updated.id,
        name: `${updated.name}'s Centre`,
        philosophy: "",
        methodology: "",
        address: "",
        city: "",
        facilities: "",
        bio: "",
        phone: updated.phone,
      },
      update: {},
    });
  }
  if (updated.role !== "MEMBER") {
    await createSession(updated.id);
  }
  await notify({
    userId: updated.id,
    type: "REGISTRATION",
    title: "Welcome to Fight D Fear",
    body: "Your email is verified. You can continue in your dashboard.",
    href:
      updated.role === "MEMBER"
        ? "/dashboard"
        : updated.role === "DOCTOR"
          ? "/doctors/profile-completion"
          : updated.role === "MARTIAL_ARTS_CENTRE"
            ? "/centres/profile-completion"
            : "/partner",
  });
  return { user: toPublicUser(updated) };
}

async function verifyUserCredentials(identifier: string, password: string, ip: string) {
  const cleanId = identifier.trim();
  await rateLimit(`login:${cleanId.toLowerCase()}:${ip}`, 10, 15 * 60 * 1000);
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: cleanId.toLowerCase() },
        { phone: cleanId },
      ],
    },
  });
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) throw new AppError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
  if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
    throw new AppError("This account is not active.", 403, "ACCOUNT_INACTIVE");
  }
  if (!user.emailVerified) throw new AppError("Verify your email before signing in.", 403, "EMAIL_UNVERIFIED");
  return user;
}

export async function authenticateCredentials(identifier: string, password: string, ip: string) {
  const user = await verifyUserCredentials(identifier, password, ip);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ actorId: user.id, action: "LOGIN", resourceType: "User", resourceId: user.id });
  return user;
}

export async function loginAccount(
  identifier: string,
  password: string,
  ip: string,
  portal: PortalKey = "MEMBER",
) {
  const user = await verifyUserCredentials(identifier, password, ip);
  const allowedRoles = PORTAL_ALLOWED_ROLES[portal] ?? ["MEMBER"];
  if (!allowedRoles.includes(user.role)) {
    await audit({
      actorId: user.id,
      action: "LOGIN_PORTAL_MISMATCH",
      resourceType: "User",
      resourceId: user.id,
      metadata: { portal, role: user.role },
    });
    if (portal === "MEMBER") {
      if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
        throw new AppError(
          "This account cannot sign in through the Member Portal. Please use the Administrator Login.",
          403,
          "PORTAL_ROLE_MISMATCH",
        );
      }
      throw new AppError(
        "This account cannot sign in through the Member Portal. Please use the appropriate Partner Login.",
        403,
        "PORTAL_ROLE_MISMATCH",
      );
    }
    if (user.role === "MEMBER") {
      throw new AppError(
        "This account is registered as a Member and cannot sign in through this Partner Portal. Please use the Member Login.",
        403,
        "PORTAL_ROLE_MISMATCH",
      );
    }
    throw new AppError(
      "This account cannot sign in through this portal. Please use the login page for your registered role.",
      403,
      "PORTAL_ROLE_MISMATCH",
    );
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ actorId: user.id, action: "LOGIN", resourceType: "User", resourceId: user.id });
  await createSession(user.id);
  return { user: toPublicUser(user) };
}

export async function forgotPassword(
  email: string,
  options?: { resetPath?: string; origin?: string },
) {
  await rateLimit(`forgot:${email.toLowerCase()}`, 5, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return { sent: true };

  // Remove any previously issued reset tokens so only the latest link is valid.
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const token = randomToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });

  const baseOrigin = (options?.origin || resolveAppOrigin()).replace(/\/+$/, "");
  const defaultPath =
    user.role === "DOCTOR"
      ? "/doctors/reset-password"
      : user.role === "FITNESS_TRAINER"
        ? "/fitness/trainer/reset-password"
        : user.role === "SALON_OWNER"
          ? "/salons/reset-password"
          : "/reset-password";
  const resetPath = options?.resetPath || defaultPath;
  const link = `${baseOrigin}${resetPath}?token=${token}`;
  const resetEmail = renderBrandedEmail({
    subject: "Reset your Fight D Fear password",
    moduleName: "Account Security",
    heading: "Reset Your Password",
    subHeading: "Password reset request received",
    greeting: user.name ? `Hello ${user.name},` : "Hello,",
    paragraphs: [
      "We received a request to reset the password for your Fight D Fear account.",
      "Click the button below to choose a new password. This link is valid for 30 minutes.",
    ],
    ctaLabel: "Reset My Password",
    ctaUrl: link,
    securityLines: [
      "This password reset link expires in 30 minutes.",
      "If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.",
    ],
  });
  const result = await sendEmail({
    to: user.email,
    subject: resetEmail.subject,
    body: resetEmail.text,
    html: resetEmail.html,
    attachments: [resetEmail.attachment],
  });
  if (!result.delivered && process.env.NODE_ENV !== "test") {
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }).catch(() => {});
    throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
  }
  return { sent: true, delivered: result.delivered };
}

export async function resetPassword(token: string, password: string) {
  await rateLimit(`reset:${hashSecret(token).slice(0, 24)}`, 8, 15 * 60 * 1000);
  try {
    assertPasswordStrength(password);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "Password is too weak.", 400, "WEAK_PASSWORD");
  }
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashSecret(token) } });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
    throw new AppError("This reset link is invalid or expired.", 400, "INVALID_TOKEN");
  }
  await prisma.user.update({
    where: { id: row.userId },
    data: { passwordHash: await hashPassword(password) },
  });
  await prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
  await prisma.session.deleteMany({ where: { userId: row.userId } });
  await audit({ actorId: row.userId, action: "PASSWORD_RESET", resourceType: "User", resourceId: row.userId });
  return { reset: true };
}

const ENTREPRENEUR_OTP_PURPOSE = "ENTREPRENEUR_REGISTRATION";
const ENTREPRENEUR_OTP_TTL_MS = 10 * 60 * 1000;
const ENTREPRENEUR_OTP_COOLDOWN_MS = 30 * 1000;

export async function requestEntrepreneurRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`entrepreneur-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`entrepreneur-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: ENTREPRENEUR_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - ENTREPRENEUR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((ENTREPRENEUR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: ENTREPRENEUR_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: ENTREPRENEUR_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + ENTREPRENEUR_OTP_TTL_MS),
    },
  });

  const subject = "Your Fight D Fear Entrepreneur Registration OTP";
  const body = [
    "Hello,",
    "",
    `Your 6-digit verification OTP for Fight D Fear Entrepreneur registration is: ${code}`,
    "",
    "This OTP is valid for 10 minutes. Do not share it with anyone.",
    "",
    "Best Regards,",
    "Fight D Fear Team",
  ].join("\n");

  let delivered = false;
  try {
    const result = await sendEmail(email, subject, body);
    delivered = result.delivered;
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
    if (error instanceof AppError) throw error;
    throw new AppError(
      "Failed to send OTP email. Please check your email address or try again later.",
      502,
      "EMAIL_DELIVERY_FAILED",
    );
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address. Valid for 5 minutes.",
  };
}

export async function verifyEntrepreneurRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: ENTREPRENEUR_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= 5) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerEntrepreneurAccount(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== ENTREPRENEUR_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - 30 * 60 * 1000
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const cleanPhone = input.phone.trim().replace(/[\s()-]/g, "");
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this mobile number already exists.", 409, "PHONE_IN_USE");
  }

  assertPasswordStrength(input.password);
  const passwordHash = await hashPassword(input.password);
  const initialData = createEmptyEntrepreneurData({
    fullName: input.name.trim(),
    email,
    phone: cleanPhone,
  });

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "ENTREPRENEUR",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
        entrepreneurProfile: {
          create: {
            bio: "",
            businessName: "",
            category: "",
            stage: "EARLY",
            description: "",
            professionalData: initialData as unknown as Prisma.InputJsonValue,
          },
        },
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "ENTREPRENEURS", status: "INCOMPLETE" },
    });

    return newUser;
  });

  await Promise.all([
    notify({
      userId: user.id,
      type: "REGISTRATION",
      title: "Registration successful",
      body: "Your entrepreneur account has been created. Complete your 6-step business profile to submit for verification.",
      href: "/entrepreneur/profile-completion",
    }),
    notifyAdmins({
      type: "REGISTRATION",
      title: "New entrepreneur registration",
      body: `${user.name} (${user.email}) registered as a new entrepreneur.`,
      href: `/admin/entrepreneur-application/${user.id}`,
    }),
  ]);

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your entrepreneur account has been created successfully. You can now sign in and complete your business profile.",
  };
}

const INVESTOR_OTP_PURPOSE = "INVESTOR_REGISTRATION";
const INVESTOR_OTP_TTL_MS = 5 * 60 * 1000;
const INVESTOR_OTP_COOLDOWN_MS = 30 * 1000;

export async function requestInvestorRegistrationOtp(rawEmail: string, clientIp = "unknown") {
  const email = rawEmail.toLowerCase().trim();
  await rateLimit(`investor-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`investor-otp:${email}`, 8, 15 * 60 * 1000);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }

  const recentOtp = await prisma.otpCode.findFirst({
    where: {
      target: email,
      purpose: INVESTOR_OTP_PURPOSE,
      createdAt: { gt: new Date(Date.now() - INVESTOR_OTP_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (recentOtp) {
    const elapsedMs = Date.now() - recentOtp.createdAt.getTime();
    const waitSeconds = Math.max(1, Math.ceil((INVESTOR_OTP_COOLDOWN_MS - elapsedMs) / 1000));
    throw new AppError(`Please wait ${waitSeconds} seconds before requesting a new OTP.`, 429, "OTP_COOLDOWN");
  }

  const now = new Date();
  await prisma.otpCode.updateMany({
    where: {
      target: email,
      purpose: INVESTOR_OTP_PURPOSE,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { expiresAt: now },
  });

  const code = randomOtp();
  const otpRow = await prisma.otpCode.create({
    data: {
      userId: null,
      target: email,
      purpose: INVESTOR_OTP_PURPOSE,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + INVESTOR_OTP_TTL_MS),
    },
  });

  const subject = "Your Fight D Fear Investor Registration OTP";
  const body = [
    "Hello,",
    "",
    `Your 6-digit verification OTP for Fight D Fear Investor registration is: ${code}`,
    "",
    "This OTP is valid for 5 minutes. Do not share it with anyone.",
    "",
    "Best Regards,",
    "Fight D Fear Team",
  ].join("\n");

  let delivered = false;
  try {
    const result = await sendEmail(email, subject, body);
    delivered = result.delivered;
    if (!result.delivered && process.env.NODE_ENV !== "test") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please check your email address or try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address. Valid for 5 minutes.",
  };
}

export async function verifyInvestorRegistrationOtp(rawEmail: string, code: string) {
  const email = rawEmail.toLowerCase().trim();
  const otp = await prisma.otpCode.findFirst({
    where: { target: email, purpose: INVESTOR_OTP_PURPOSE },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.consumedAt || otp.expiresAt.getTime() <= Date.now()) {
    throw new AppError("The OTP is invalid or has expired.", 400, "INVALID_OTP");
  }
  if (otp.attempts >= 5) {
    throw new AppError("Too many incorrect OTP attempts. Please request a new OTP.", 429, "OTP_ATTEMPTS_EXCEEDED");
  }
  if (!secretsMatch(otp.codeHash, code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("Incorrect OTP. Please try again.", 400, "INVALID_OTP");
  }

  const claimed = await prisma.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new AppError("This OTP has already been used. Please request a new OTP.", 400, "INVALID_OTP");
  }

  const emailVerificationToken = signDoctorEmailToken(email, otp.id);
  return {
    verified: true,
    email,
    emailVerificationToken,
    message: "Email verified successfully.",
  };
}

export async function registerInvestorAccount(input: {
  name: string;
  email: string;
  phone: string;
  countryCode?: string;
  password: string;
  confirmPassword: string;
  emailVerificationToken: string;
  clientIp?: string;
}) {
  const email = input.email.toLowerCase().trim();
  const ip = input.clientIp || "unknown";
  await rateLimit(`register:${ip}`, 20, 15 * 60 * 1000);
  await rateLimit(`register-email:${email}`, 5, 15 * 60 * 1000);

  const parsedToken = parseDoctorEmailToken(email, input.emailVerificationToken);
  if (!parsedToken) {
    throw new AppError("Please verify your email address with OTP before creating your account.", 400, "EMAIL_NOT_VERIFIED");
  }
  const verifiedOtp = await prisma.otpCode.findUnique({ where: { id: parsedToken.otpId } });
  if (
    !verifiedOtp ||
    verifiedOtp.target !== email ||
    verifiedOtp.purpose !== INVESTOR_OTP_PURPOSE ||
    !verifiedOtp.consumedAt ||
    verifiedOtp.consumedAt.getTime() < Date.now() - 30 * 60 * 1000
  ) {
    throw new AppError("Email OTP verification has expired. Please verify your email again.", 400, "EMAIL_NOT_VERIFIED");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  }
  const rawClean = input.phone.trim().replace(/[\s()-]/g, "");
  const cleanPhone = rawClean.startsWith("+") ? rawClean : `${input.countryCode || "+91"}${rawClean}`;
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this mobile number already exists.", 409, "PHONE_IN_USE");
  }

  assertPasswordStrength(input.password);
  const passwordHash = await hashPassword(input.password);
  const nowIso = new Date().toISOString();
  const initialData = createEmptyInvestorData({
    fullName: input.name.trim(),
    email,
    phone: cleanPhone,
    termsAcceptedAt: nowIso,
    privacyAcceptedAt: nowIso,
  });

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        phone: cleanPhone,
        passwordHash,
        role: "INVESTOR",
        status: "PENDING_VERIFICATION",
        emailVerified: true,
        investorProfile: {
          create: {
            background: "",
            industries: "",
            minMinor: 100000,
            maxMinor: 10000000,
            bio: "",
            professionalData: initialData as unknown as Prisma.InputJsonValue,
          },
        },
      },
    });

    await tx.verificationRequest.create({
      data: { userId: newUser.id, module: "INVESTORS", status: "INCOMPLETE" },
    });

    return newUser;
  });

  await Promise.all([
    notify({
      userId: user.id,
      type: "REGISTRATION",
      title: "Registration successful",
      body: "Your investor account has been created. Complete your 6-step investor profile to submit for verification.",
      href: "/investor/complete-profile",
    }),
    notifyAdmins({
      type: "REGISTRATION",
      title: "New investor registration",
      body: `${user.name} (${user.email}) registered as a new investor.`,
      href: `/admin/investor-application/${user.id}`,
    }),
  ]);

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your investor account has been created successfully. You can now sign in and complete your investor profile.",
  };
}

