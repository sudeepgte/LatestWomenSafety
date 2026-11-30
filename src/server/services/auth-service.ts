import type { ModuleKey, User, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { canAssignRole } from "@/lib/rbac";
import { hashSecret, randomOtp, randomToken } from "@/lib/secrets";
import { assertPasswordStrength, hashPassword, verifyPassword } from "@/server/auth/password";
import { createSession, toPublicUser } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import { rateLimit } from "@/server/security/rate-limit";
import { audit } from "@/server/services/audit-service";
import { notify } from "@/server/services/notification-service";
import { enqueue } from "@/server/services/job-service";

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
  await enqueue("EMAIL", {
    to: user.email,
    subject: "Your Fight D Fear verification code",
    body: `Your verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
  });
  return code;
}

export async function registerAccount(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
}) {
  if (!canAssignRole(null, input.role)) {
    throw new AppError("That account type cannot be created here.", 403, "FORBIDDEN");
  }
  try {
    assertPasswordStrength(input.password);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "Password is too weak.", 400, "WEAK_PASSWORD");
  }
  const email = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError("An account with this email already exists.", 409, "EMAIL_IN_USE");
  if (input.phone) {
    const existingPhone = await prisma.user.findFirst({ where: { phone: input.phone.trim() } });
    if (existingPhone) throw new AppError("An account with this mobile number already exists.", 409, "PHONE_IN_USE");
  }
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      phone: input.phone ? input.phone.trim() : null,
      passwordHash,
      role: input.role,
      status: "PENDING_VERIFICATION",
      emailVerified: false,
      ...(input.role === "MEMBER" ? { memberProfile: { create: {} } } : {}),
    },
  });
  const moduleKey = ROLE_MODULE[input.role];
  if (moduleKey) {
    await prisma.verificationRequest.create({
      data: { userId: user.id, module: moduleKey, status: "DRAFT" },
    });
  }
  const code = await issueOtp(user, "verify-email");
  await audit({ actorId: user.id, action: "REGISTER", resourceType: "User", resourceId: user.id });
  return {
    userId: user.id,
    needsVerification: true,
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
  return { user: toPublicUser(user) };
}

export async function forgotPassword(email: string) {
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
