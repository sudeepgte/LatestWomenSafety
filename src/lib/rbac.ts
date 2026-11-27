export const ROLES = [
  "MEMBER",
  "DOCTOR",
  "LAWYER",
  "FITNESS_TRAINER",
  "SALON_OWNER",
  "STYLIST",
  "MARTIAL_ARTS_CENTRE",
  "EVENT_HOST",
  "ENTREPRENEUR",
  "INVESTOR",
  "ADMIN",
  "SUPER_ADMIN",
] as const;

export type AppRole = (typeof ROLES)[number];

export const PARTNER_ROLES = [
  "DOCTOR",
  "LAWYER",
  "FITNESS_TRAINER",
  "SALON_OWNER",
  "STYLIST",
  "MARTIAL_ARTS_CENTRE",
  "EVENT_HOST",
  "ENTREPRENEUR",
  "INVESTOR",
] as const satisfies readonly AppRole[];

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"] as const satisfies readonly AppRole[];

export const SELF_SERVE_ROLES = ["MEMBER", ...PARTNER_ROLES] as const satisfies readonly AppRole[];

export function canAssignRole(actor: AppRole | null, requested: AppRole): boolean {
  if (requested === "ADMIN" || requested === "SUPER_ADMIN") {
    return actor === "SUPER_ADMIN";
  }
  if (requested === "STYLIST") return actor === "SALON_OWNER" || actor === "ADMIN" || actor === "SUPER_ADMIN";
  return (SELF_SERVE_ROLES as readonly AppRole[]).includes(requested);
}

export function isAdmin(role: AppRole): boolean {
  return (ADMIN_ROLES as readonly AppRole[]).includes(role);
}

export function isPartner(role: AppRole): boolean {
  return (PARTNER_ROLES as readonly AppRole[]).includes(role);
}
