import { cookies, headers } from "next/headers";
import type { User, UserRole } from "@prisma/client";
import { AppError } from "@/lib/errors";
import { hashSecret, randomToken } from "@/lib/secrets";
import { isAdmin } from "@/lib/rbac";
import {
  ALL_SESSION_COOKIES,
  inferPortalFromPathname,
  LEGACY_SESSION_COOKIE,
  parsePortalHeader,
  PORTAL_COOKIE_MAP,
  portalForRole,
  type PortalKey,
} from "@/lib/portal-auth";
import {
  isDatabaseConnectivityError,
  prisma,
  withDbRetry,
  DatabaseUnavailableError,
} from "@/server/database/prisma";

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

async function resolvePortalHint(): Promise<PortalKey | null> {
  try {
    const hdrs = await headers();
    const explicit = parsePortalHeader(hdrs.get("x-fdf-portal"));
    if (explicit) return explicit;
    const referer = hdrs.get("referer");
    if (referer) {
      try {
        const url = new URL(referer);
        const inferred = inferPortalFromPathname(url.pathname);
        if (inferred) return inferred;
      } catch {
        // ignore invalid referer URL
      }
    }
  } catch {
    // headers() may be unavailable outside request context
  }
  return null;
}

function candidateCookieNames(roles?: UserRole[], portalHint?: PortalKey | null): string[] {
  const names: string[] = [];
  const push = (name: string) => {
    if (!names.includes(name)) names.push(name);
  };

  if (roles && roles.length > 0) {
    for (const role of roles) {
      push(PORTAL_COOKIE_MAP[portalForRole(role)]);
    }
    if (roles.some((r) => isAdmin(r))) {
      push(PORTAL_COOKIE_MAP.ADMIN);
    }
    push(LEGACY_SESSION_COOKIE);
    return names;
  }

  if (portalHint) {
    push(PORTAL_COOKIE_MAP[portalHint]);
  }
  push(PORTAL_COOKIE_MAP.MEMBER);
  push(LEGACY_SESSION_COOKIE);
  for (const name of ALL_SESSION_COOKIES) {
    push(name);
  }
  return names;
}

async function validateSessionToken(token: string): Promise<User | null> {
  let session;
  try {
    session = await withDbRetry(
      () =>
        prisma.session.findUnique({
          where: { tokenHash: hashSecret(token) },
          include: { user: true },
        }),
      { maxRetries: 2, baseDelayMs: 120, timeoutMs: 4000, operationName: "session.validate" },
    );
  } catch (error) {
    if (isDatabaseConnectivityError(error)) {
      throw error instanceof DatabaseUnavailableError ? error : new DatabaseUnavailableError();
    }
    throw error;
  }
  if (!session || session.expiresAt.getTime() <= Date.now()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }
  if (session.user.status === "SUSPENDED" || session.user.status === "DEACTIVATED") {
    return null;
  }
  if (session.expiresAt.getTime() - Date.now() < 24 * 60 * 60 * 1000) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { expiresAt: new Date(Date.now() + SESSION_MS) },
      })
      .catch(() => {});
  }
  return session.user;
}

async function bearerFromHeaders(): Promise<string | null> {
  try {
    const hdrs = await headers();
    const value = hdrs.get("authorization");
    if (!value) return null;
    const match = /^Bearer\s+(\S+)/i.exec(value.trim());
    return match?.[1] || null;
  } catch {
    return null;
  }
}

function roleAllowed(user: User, roles?: UserRole[]) {
  if (!roles || roles.length === 0) return true;
  return roles.includes(user.role) || (isAdmin(user.role) && roles.some((role) => isAdmin(role)));
}

export async function createSession(userId: string, userAgent?: string | null) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  const portal = portalForRole(user?.role || "MEMBER");
  const cookieName = PORTAL_COOKIE_MAP[portal];

  const token = randomToken();
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashSecret(token),
      expiresAt: new Date(Date.now() + SESSION_MS),
      userAgent: userAgent?.slice(0, 200),
    },
  });
  try {
    const jar = await cookies();
    jar.set(cookieName, token, cookieOptions());
  } catch {
    // Bearer clients keep the token even when a cookie jar is unavailable.
  }
  return token;
}

export async function revokeBearerSession() {
  const bearer = await bearerFromHeaders();
  if (!bearer) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashSecret(bearer) } });
}

export async function clearSession(portalOverride?: PortalKey | null) {
  const jar = await cookies();
  const portal = portalOverride ?? (await resolvePortalHint()) ?? "MEMBER";
  const cookieName = PORTAL_COOKIE_MAP[portal];

  const token = jar.get(cookieName)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSecret(token) } });
  }
  jar.set(cookieName, "", { ...cookieOptions(), maxAge: 0 });

  // Also clear legacy cookie if it belongs to the same portal's role
  const legacyToken = jar.get(LEGACY_SESSION_COOKIE)?.value;
  if (legacyToken) {
    const legacySession = await prisma.session.findUnique({
      where: { tokenHash: hashSecret(legacyToken) },
      include: { user: { select: { role: true } } },
    });
    if (!legacySession || portalForRole(legacySession.user.role) === portal) {
      await prisma.session.deleteMany({ where: { tokenHash: hashSecret(legacyToken) } });
      jar.set(LEGACY_SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
    }
  }
}

export async function getCurrentUser(roles?: UserRole[]): Promise<User | null> {
  const bearer = await bearerFromHeaders();
  if (bearer) {
    const user = await validateSessionToken(bearer);
    if (!user || !roleAllowed(user, roles)) return null;
    return user;
  }

  const jar = await cookies();
  const portalHint = roles?.length ? null : await resolvePortalHint();
  const names = candidateCookieNames(roles, portalHint);

  for (const name of names) {
    const token = jar.get(name)?.value;
    if (!token) continue;
    const user = await validateSessionToken(token);
    if (!user) continue;
    if (
      roles &&
      !roles.includes(user.role) &&
      !(isAdmin(user.role) && roles.some((role) => isAdmin(role)))
    ) {
      continue;
    }
    return user;
  }
  return null;
}

export async function requireUser(roles?: UserRole[]): Promise<User> {
  const user = await getCurrentUser(roles);
  if (!user) {
    // Check if user is signed into a different portal so we can distinguish 401 vs 403
    if (roles && roles.length > 0) {
      const anyUser = await getCurrentUser();
      if (anyUser) {
        throw new AppError(
          `Please sign in with an authorized ${roles[0].toLowerCase().replaceAll("_", " ")} account to perform this action.`,
          401,
          "PORTAL_SESSION_REQUIRED",
        );
      }
    }
    throw new AppError("Sign in to continue.", 401, "UNAUTHENTICATED");
  }
  if (!user.emailVerified) throw new AppError("Verify your email before continuing.", 403, "EMAIL_UNVERIFIED");
  if (roles && !roles.includes(user.role) && !(isAdmin(user.role) && roles.some((role) => isAdmin(role)))) {
    throw new AppError("You do not have access to this action.", 403, "FORBIDDEN");
  }
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser(["ADMIN", "SUPER_ADMIN"]);
  if (!isAdmin(user.role)) throw new AppError("Administrator access is required.", 403, "FORBIDDEN");
  return user;
}
