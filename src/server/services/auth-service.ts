import type { ModuleKey, User, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { canAssignRole } from "@/lib/rbac";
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
import { createEmptyEntrepreneurData } from "@/lib/entrepreneur-profile";
import { createEmptyInvestorData } from "@/lib/investor-profile";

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

function devExtras(value: Record<string, string>) {
  return process.env.APP_ENV === "development" ? value : {};
}

async function issueOtp(user: User, purpose: string) {
  const code = randomOtp();
  await prisma.otpCode.create({
    data: {
      userId: user.id,
      target: user.email,
      purpose,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  const emailContent = renderOtpEmail({
    recipientName: user.name,
    greeting: user.name ? `Hello ${user.name},` : "Hello,",
    moduleName: "Account Verification",
    subject: "Your Fight D Fear verification code",
    otp: code,
    validityMinutes: 10,
  });
  await enqueue("EMAIL", {
    to: user.email,
    subject: emailContent.subject,
    body: emailContent.text,
    html: emailContent.html,
    attachments: [emailContent.attachment],
  });
  return code;
}

const DOCTOR_OTP_PURPOSE = "doctor-register";
const USER_OTP_PURPOSE = "user-register";
const LAWYER_OTP_PURPOSE = "lawyer-register";
const TRAINER_OTP_PURPOSE = "trainer-register";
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
    if (!result.delivered && process.env.APP_ENV === "production") {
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
  await rateLimit(`user-otp-ip:${clientIp}`, 20, 15 * 60 * 1000);
  await rateLimit(`user-otp:${email}`, 8, 15 * 60 * 1000);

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
    moduleName: "Fight D Fear Community",
    subject: "Your Fight D Fear Email Verification OTP",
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
    if (!result.delivered && process.env.APP_ENV === "production") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
  gender: "Female" | "Other";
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

  const dobDate = input.dateOfBirth ? new Date(input.dateOfBirth) : null;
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
            gender: input.gender,
            dateOfBirth: dobDate && !Number.isNaN(dobDate.getTime()) ? dobDate : null,
            profileCompleted: false,
          },
        },
      },
    });
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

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
    if (!result.delivered && process.env.APP_ENV === "production") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
  const existingPhone = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (existingPhone) {
    throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
  }

  const cleanBarId = input.barCouncilId.trim().toUpperCase();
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

  const loginUrl = `${process.env.APP_ORIGIN || "http://localhost:3000"}/lawyer/login`;
  await sendEmail(
    user.email,
    "Welcome to Fight D Fear — Lawyer Account Created",
    [
      `Dear Advocate ${user.name},`,
      "",
      "Your Fight D Fear lawyer account has been created successfully.",
      `Bar Council Enrollment ID: ${cleanBarId}`,
      "",
      `Please sign in at ${loginUrl} to complete your professional profile and submit it for verification.`,
      "",
      "Best Regards,",
      "Fight D Fear Team",
    ].join("\n"),
  ).catch((err) => {
    console.error("Failed to send lawyer registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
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
    if (!result.delivered && process.env.APP_ENV === "production") {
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
    cooldownSeconds: 30,
    expiresInSeconds: 600,
    message: "OTP has been sent to your email address. Valid for 10 minutes.",
    ...(!delivered && process.env.NODE_ENV !== "production" ? { devOtp: code } : {}),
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
    if (!result.delivered && process.env.APP_ENV === "production") {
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
    cooldownSeconds: 30,
    expiresInSeconds: 600,
    message: "OTP has been sent to your email address. Valid for 10 minutes.",
    ...(!delivered && process.env.NODE_ENV !== "production" ? { devOtp: code } : {}),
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
            professionalData: initialData as any,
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
    if (!result.delivered && process.env.APP_ENV === "production") {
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
    cooldownSeconds: 30,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address. Valid for 5 minutes.",
    ...(!delivered && process.env.NODE_ENV !== "production" ? { devOtp: code } : {}),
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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
            professionalData: initialData as any,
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
    if (!result.delivered && process.env.APP_ENV === "production") {
      await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
      throw new AppError("Email service is not configured. Please contact support.", 503, "SMTP_NOT_CONFIGURED");
    }
  } catch (error) {
    await prisma.otpCode.update({ where: { id: otpRow.id }, data: { expiresAt: new Date() } }).catch(() => { });
    if (error instanceof AppError) throw error;
    throw new AppError("Failed to send OTP email. Please try again later.", 502, "EMAIL_DELIVERY_FAILED");
  }

  return {
    sent: true,
    email,
    cooldownSeconds: 60,
    expiresInSeconds: 300,
    message: "OTP has been sent to your email address.",
    ...devExtras({ devOtp: code }),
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

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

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

  const loginUrl = `${process.env.APP_ORIGIN || "http://localhost:3000"}/fitness/trainer/login`;
  await sendEmail(
    user.email,
    "Welcome to Fight D Fear — Fitness Trainer Account Created",
    [
      `Hello Coach ${user.name},`,
      "",
      "Your Fight D Fear fitness trainer account has been created successfully.",
      "",
      `Please sign in at ${loginUrl} to complete your trainer profile and setup your schedule.`,
      "",
      "Best Regards,",
      "Fight D Fear Team",
    ].join("\n"),
  ).catch((err) => {
    console.error("Failed to send trainer registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    email: user.email,
    message: "Your trainer account has been created successfully. You can now log in using your registered email address and password.",
  };
}

export async function registerAccount(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword?: string;
  emailVerificationToken?: string;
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
  if (existing) {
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
    if (existingPhone) {
      throw new AppError("An account with this phone number already exists.", 409, "PHONE_IN_USE");
    }
  }
  const passwordHash = await hashPassword(input.password);
  const moduleKey = ROLE_MODULE[input.role];
  const code = isDoctor ? "" : randomOtp();

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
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

    if (moduleKey) {
      await tx.verificationRequest.create({
        data: { userId: newUser.id, module: moduleKey, status: "DRAFT" },
      });
    }

    if (!isDoctor) {
      await tx.otpCode.create({
        data: {
          userId: newUser.id,
          target: newUser.email,
          purpose: "verify-email",
          codeHash: hashSecret(code),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });
    }

    return newUser;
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

  await enqueue("EMAIL", {
    to: user.email,
    subject: "Your Fight D Fear verification code",
    body: `Your verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
  }).catch((err) => {
    console.error("Failed to enqueue registration email:", err);
  });

  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });

  return {
    userId: user.id,
    needsVerification: true,
    message: "Registration successful. Please enter your verification code.",
    ...devExtras({ devOtp: code }),
  };
}

export async function requestOtp(email: string, purpose: string) {
  await rateLimit(`otp:${email.toLowerCase()}`, 5, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return { sent: true };
  const code = await issueOtp(user, purpose);
  return { sent: true, ...devExtras(user ? { devOtp: code } : {}) };
}

export async function verifyOtp(email: string, code: string, purpose: string) {
  await rateLimit(`otp-verify:${email.toLowerCase()}`, 10, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) throw new AppError("The code is invalid or expired.", 400, "INVALID_OTP");
  const otp = await prisma.otpCode.findFirst({
    where: { userId: user.id, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.attempts >= 5) throw new AppError("The code is invalid or expired.", 400, "INVALID_OTP");
  if (otp.codeHash !== hashSecret(code)) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw new AppError("The code is invalid or expired.", 400, "INVALID_OTP");
  }
  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  const status = user.role === "MEMBER" ? "ACTIVE" : user.status;
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, status },
  });
  await createSession(updated.id);
  await notify({
    userId: updated.id,
    type: "REGISTRATION",
    title: "Welcome to Fight D Fear",
    body: "Your email is verified. You can continue in your dashboard.",
    href: updated.role === "MEMBER" ? "/dashboard" : "/partner",
  });
  return { user: toPublicUser(updated) };
}

export async function loginAccount(identifier: string, password: string, ip: string) {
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
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit({ actorId: user.id, action: "LOGIN", resourceType: "User", resourceId: user.id });
  if (user.role === "ENTREPRENEUR") {
    const ver = await prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "ENTREPRENEURS" } },
      select: { status: true },
    });
    await notify({
      userId: user.id,
      type: "GENERAL",
      title: "Login successful",
      body: "You signed in to your Fight D Fear Entrepreneur account.",
      href: "/entrepreneur/dashboard",
    }).catch(() => { });
    if (!ver || ver.status === "INCOMPLETE" || ver.status === "DRAFT") {
      await notify({
        userId: user.id,
        type: "REMINDER",
        title: "Profile completion reminder",
        body: "Complete all 6 sections of your entrepreneur profile and submit for admin verification.",
        href: "/entrepreneur/profile-completion",
      }).catch(() => { });
    }
  }
  if (user.role === "INVESTOR") {
    const ver = await prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "INVESTORS" } },
      select: { status: true },
    });
    if (!ver || ver.status === "INCOMPLETE" || ver.status === "DRAFT") {
      await notify({
        userId: user.id,
        type: "REMINDER",
        title: "Profile completion reminder",
        body: "Complete all 6 sections of your investor profile and submit for admin verification.",
        href: "/investor/complete-profile",
      }).catch(() => {});
    }
  }
  return { user: toPublicUser(user) };
}

export async function forgotPassword(email: string) {
  await rateLimit(`forgot:${email.toLowerCase()}`, 5, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return { sent: true };
  const token = randomToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });
  const link = `${process.env.APP_ORIGIN || "http://localhost:3000"}/reset-password?token=${token}`;
  await enqueue("EMAIL", {
    to: user.email,
    subject: "Reset your Fight D Fear password",
    body: `Reset your password using this link. It expires in 30 minutes: ${link}`,
  });
  return { sent: true, ...devExtras({ devResetUrl: link }) };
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
