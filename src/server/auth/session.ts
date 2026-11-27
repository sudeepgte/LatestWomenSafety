import { cookies } from "next/headers";
import type { User, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { hashSecret, randomToken } from "@/lib/secrets";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";

const COOKIE = "fdf_session";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: User["status"];
  emailVerified: boolean;
  phone: string | null;
  timezone: string;
  isDemo: boolean;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    phone: user.phone,
    timezone: user.timezone,
    isDemo: user.isDemo,
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MS / 1000,
  };
}

export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomToken();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + SESSION_MS),
      userAgent: userAgent?.slice(0, 200),
    },
  });
  const jar = await cookies();
  jar.set(COOKIE, token, cookieOptions());
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSecret(token) } });
  }
  jar.set(COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSecret(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) {
    if (session) await prisma.session.delete({ where: { id: session.id } });
    return null;
  }
  if (session.user.status === "SUSPENDED" || session.user.status === "DEACTIVATED") return null;
  if (session.expiresAt.getTime() - Date.now() < 24 * 60 * 60 * 1000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { expiresAt: new Date(Date.now() + SESSION_MS) },
    });
  }
  return session.user;
}

export async function requireUser(roles?: UserRole[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Sign in to continue.", 401, "UNAUTHENTICATED");
  if (!user.emailVerified) throw new AppError("Verify your email before continuing.", 403, "EMAIL_UNVERIFIED");
  if (roles && !roles.includes(user.role) && !(isAdmin(user.role) && roles.some((role) => isAdmin(role)))) {
    throw new AppError("You do not have access to this action.", 403, "FORBIDDEN");
  }
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
  return user;
}
