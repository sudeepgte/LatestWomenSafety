import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/server/auth/session";
import { isAdmin } from "@/lib/rbac";

export async function requirePageUser(roles?: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role) && !(isAdmin(user.role) && roles.some((role) => isAdmin(role)))) {
    redirect("/");
  }
  return user;
}
