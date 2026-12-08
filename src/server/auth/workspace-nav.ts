import type { ModuleKey, UserRole } from "@prisma/client";
import { prisma } from "@/server/database/prisma";
import type { PublicUser } from "@/server/auth/session";
import {
  dashboardHrefForRole,
  profileCompletionHrefForRole,
  verificationStatusHrefForRole,
} from "@/lib/portal-auth";

const ROLE_TO_MODULE: Partial<Record<UserRole, ModuleKey>> = {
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

/**
 * Resolves the authoritative workspace destination for an authenticated user
 * based on their verified session role and module verification status.
 */
export async function resolveUserWorkspaceHref(
  user: Pick<PublicUser, "id" | "role" | "status">,
): Promise<string> {
  const mod = ROLE_TO_MODULE[user.role];
  if (!mod) {
    return dashboardHrefForRole(user.role);
  }

  try {
    const verification = await prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: mod } },
      select: { status: true },
    });

    if (verification?.status === "APPROVED" && user.status === "ACTIVE") {
      return dashboardHrefForRole(user.role);
    }

    if (
      verification?.status === "PENDING_REVIEW" ||
      verification?.status === "CHANGES_REQUESTED" ||
      verification?.status === "REJECTED" ||
      verification?.status === "SUSPENDED"
    ) {
      return verificationStatusHrefForRole(user.role);
    }

    return profileCompletionHrefForRole(user.role);
  } catch {
    return dashboardHrefForRole(user.role);
  }
}
