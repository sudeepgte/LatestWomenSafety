import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/server/auth/session";
import { portalForRole, portalLoginPath } from "@/lib/portal-auth";
import { isAdmin } from "@/lib/rbac";
import { prisma } from "@/server/database/prisma";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";

export async function requirePageUser(roles?: UserRole[]) {
  const user = await getCurrentUser(roles);
  if (!user) {
    const targetPortal = roles?.[0] ? portalForRole(roles[0]) : "MEMBER";
    redirect(portalLoginPath(targetPortal));
  }
  if (roles && !roles.includes(user.role) && !(isAdmin(user.role) && roles.some((role) => isAdmin(role)))) {
    redirect("/");
  }
  return user;
}

export async function requireCompletedDoctorProfile() {
  const user = await requirePageUser(["DOCTOR"]);
  const [profile, verification] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
  ]);
  if (!isDoctorProfileComplete(profile)) {
    redirect("/doctors/profile-completion");
  }
  if (verification?.status !== "APPROVED") {
    redirect("/doctors/verification-status");
  }
  return user;
}

export async function requireCompletedLawyerProfile() {
  const user = await requirePageUser(["LAWYER"]);
  if (user.status !== "ACTIVE") {
    redirect("/lawyer/verification-status");
  }
  const [profile, verification] = await Promise.all([
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "LAWYERS" } } }),
  ]);
  if (verification?.status === "APPROVED") {
    return user;
  }
  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  if (!check.complete && verification?.status !== "PENDING_REVIEW") {
    redirect("/lawyer/profile-completion");
  }
  redirect("/lawyer/verification-status");
}
