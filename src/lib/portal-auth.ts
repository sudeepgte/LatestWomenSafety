export type PortalKey =
  | "MEMBER"
  | "DOCTOR"
  | "LAWYER"
  | "FITNESS"
  | "MARTIAL_ARTS"
  | "EVENTS"
  | "SALON"
  | "ENTREPRENEUR"
  | "INVESTOR"
  | "ADMIN";

export const PORTAL_KEYS = [
  "MEMBER",
  "DOCTOR",
  "LAWYER",
  "FITNESS",
  "MARTIAL_ARTS",
  "EVENTS",
  "SALON",
  "ENTREPRENEUR",
  "INVESTOR",
  "ADMIN",
] as const;

export const PORTAL_ALLOWED_ROLES: Record<PortalKey, readonly string[]> = {
  MEMBER: ["MEMBER"],
  DOCTOR: ["DOCTOR"],
  LAWYER: ["LAWYER"],
  FITNESS: ["FITNESS_TRAINER"],
  MARTIAL_ARTS: ["MARTIAL_ARTS_CENTRE"],
  EVENTS: ["EVENT_HOST"],
  SALON: ["SALON_OWNER", "STYLIST"],
  ENTREPRENEUR: ["ENTREPRENEUR"],
  INVESTOR: ["INVESTOR"],
  ADMIN: ["ADMIN", "SUPER_ADMIN"],
};

export const LEGACY_SESSION_COOKIE = "fdf_session";

export const PORTAL_COOKIE_MAP: Record<PortalKey, string> = {
  MEMBER: "fdf_session_member",
  DOCTOR: "fdf_session_doctor",
  LAWYER: "fdf_session_lawyer",
  FITNESS: "fdf_session_fitness",
  MARTIAL_ARTS: "fdf_session_martial",
  EVENTS: "fdf_session_events",
  SALON: "fdf_session_salon",
  ENTREPRENEUR: "fdf_session_entrepreneur",
  INVESTOR: "fdf_session_investor",
  ADMIN: "fdf_session_admin",
};

export const ALL_SESSION_COOKIES = [
  ...Object.values(PORTAL_COOKIE_MAP),
  LEGACY_SESSION_COOKIE,
];

export function portalForRole(role: string): PortalKey {
  switch (role) {
    case "DOCTOR":
      return "DOCTOR";
    case "LAWYER":
      return "LAWYER";
    case "FITNESS_TRAINER":
      return "FITNESS";
    case "MARTIAL_ARTS_CENTRE":
      return "MARTIAL_ARTS";
    case "EVENT_HOST":
      return "EVENTS";
    case "SALON_OWNER":
    case "STYLIST":
      return "SALON";
    case "ENTREPRENEUR":
      return "ENTREPRENEUR";
    case "INVESTOR":
      return "INVESTOR";
    case "ADMIN":
    case "SUPER_ADMIN":
      return "ADMIN";
    default:
      return "MEMBER";
  }
}

export function portalLoginPath(portal: PortalKey | null): string {
  switch (portal) {
    case "DOCTOR":
      return "/doctors/login";
    case "LAWYER":
      return "/lawyer/login";
    case "FITNESS":
      return "/fitness/trainer/login";
    case "MARTIAL_ARTS":
      return "/centres/login";
    case "EVENTS":
      return "/women-events/host/login";
    case "SALON":
      return "/salons/login";
    case "ENTREPRENEUR":
      return "/entrepreneur/login";
    case "INVESTOR":
      return "/investor/login";
    case "ADMIN":
      return "/admin/login";
    default:
      return "/login";
  }
}

const MARTIAL_ARTS_CENTRE_PREFIXES = [
  "/martial-arts/centre",
  "/centres/centre",
  "/centres/login",
  "/centres/registerCentre",
  "/centres/dashboard",
  "/centres/profile-completion",
  "/centres/verification-status",
  "/centres/batches",
  "/centres/students",
  "/centres/attendance",
  "/centres/grading",
  "/centres/instructors",
  "/centres/past-sessions",
  "/centres/reviews",
  "/centres/finance",
  "/centres/settings",
  "/api/martial-arts/centre",
];

function matchesPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isSafeInternalPath(value?: string | null): value is string {
  return Boolean(value && value.startsWith("/") && !value.startsWith("//"));
}

export function resolveMartialCentreTargetHref(opts: {
  verificationStatus?: string | null;
  userStatus?: string | null;
  returnTo?: string | null;
}): string {
  const safeReturnTo = isSafeInternalPath(opts.returnTo) ? opts.returnTo : null;
  const verStatus = opts.verificationStatus || "DRAFT";

  if (opts.userStatus === "SUSPENDED" || verStatus === "SUSPENDED") {
    return "/centres/verification-status";
  }
  if (verStatus === "APPROVED") {
    if (
      safeReturnTo &&
      inferPortalFromPathname(safeReturnTo) === "MARTIAL_ARTS" &&
      !matchesPathPrefix(safeReturnTo, "/centres/login") &&
      !matchesPathPrefix(safeReturnTo, "/centres/registerCentre")
    ) {
      return safeReturnTo;
    }
    return "/centres/dashboard";
  }
  if (verStatus === "PENDING_REVIEW" || verStatus === "REJECTED") {
    return "/centres/verification-status";
  }
  if (
    safeReturnTo &&
    (matchesPathPrefix(safeReturnTo, "/centres/profile-completion") ||
      matchesPathPrefix(safeReturnTo, "/centres/settings") ||
      matchesPathPrefix(safeReturnTo, "/centres/verification-status"))
  ) {
    return safeReturnTo;
  }
  return "/centres/profile-completion";
}

export function inferPortalFromPathname(pathname: string): PortalKey | null {
  if (!pathname) return null;
  if (
    pathname.startsWith("/doctors/dashboard") ||
    pathname.startsWith("/doctors/profile-completion") ||
    pathname.startsWith("/doctors/verification-status") ||
    pathname.startsWith("/doctors/prescriptions") ||
    pathname.startsWith("/doctors/login") ||
    pathname.startsWith("/doctors/register") ||
    pathname.startsWith("/doctors/forgot-password") ||
    pathname.startsWith("/doctors/reset-password")
  ) {
    return "DOCTOR";
  }
  if (pathname.startsWith("/lawyer/") || pathname === "/lawyer") return "LAWYER";
  if (pathname.startsWith("/fitness/trainer")) return "FITNESS";
  if (MARTIAL_ARTS_CENTRE_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))) {
    return "MARTIAL_ARTS";
  }
  if (pathname.startsWith("/women-events/organizer") || pathname.startsWith("/women-events/host")) {
    return "EVENTS";
  }
  if (pathname.startsWith("/salons")) return "SALON";
  if (pathname.startsWith("/entrepreneur")) return "ENTREPRENEUR";
  if (pathname.startsWith("/investor")) return "INVESTOR";
  if (pathname.startsWith("/admin")) return "ADMIN";
  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/messages") ||
    pathname.startsWith("/notifications") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/reviews") ||
    pathname.startsWith("/payments") ||
    pathname.startsWith("/user") ||
    pathname.startsWith("/member") ||
    pathname.startsWith("/doctors") ||
    pathname.startsWith("/lawyers") ||
    pathname.startsWith("/fitness") ||
    pathname.startsWith("/centres") ||
    pathname.startsWith("/women-events") ||
    pathname === "/login" ||
    pathname === "/register"
  ) {
    return "MEMBER";
  }
  return null;
}

export function parsePortalHeader(value?: string | null): PortalKey | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase() as PortalKey;
  if (upper in PORTAL_COOKIE_MAP) return upper;
  return null;
}

export function dashboardHrefForRole(role: string): string {
  switch (role) {
    case "MEMBER":
      return "/dashboard";
    case "DOCTOR":
      return "/doctors/dashboard";
    case "LAWYER":
      return "/lawyer/dashboard";
    case "FITNESS_TRAINER":
      return "/fitness/trainer/dashboard";
    case "SALON_OWNER":
    case "STYLIST":
      return "/salons/dashboard";
    case "MARTIAL_ARTS_CENTRE":
      return "/centres/dashboard";
    case "EVENT_HOST":
      return "/women-events/organizer/dashboard";
    case "ENTREPRENEUR":
      return "/entrepreneur/dashboard";
    case "INVESTOR":
      return "/investor/dashboard";
    case "ADMIN":
    case "SUPER_ADMIN":
      return "/admin/dashboard";
    default:
      return "/dashboard";
  }
}

export function profileCompletionHrefForRole(role: string): string {
  switch (role) {
    case "DOCTOR":
      return "/doctors/profile-completion";
    case "LAWYER":
      return "/lawyer/profile-completion";
    case "FITNESS_TRAINER":
      return "/fitness/trainer/profile-completion";
    case "SALON_OWNER":
    case "STYLIST":
      return "/salons/profile-completion";
    case "MARTIAL_ARTS_CENTRE":
      return "/centres/profile-completion";
    case "EVENT_HOST":
      return "/women-events/organizer/profile-completion";
    case "ENTREPRENEUR":
      return "/entrepreneur/profile-completion";
    case "INVESTOR":
      return "/investor/complete-profile";
    default:
      return dashboardHrefForRole(role);
  }
}

export function verificationStatusHrefForRole(role: string): string {
  switch (role) {
    case "DOCTOR":
      return "/doctors/verification-status";
    case "LAWYER":
      return "/lawyer/verification-status";
    case "FITNESS_TRAINER":
      return "/fitness/trainer/verification-status";
    case "SALON_OWNER":
    case "STYLIST":
      return "/salons/verification-status";
    case "MARTIAL_ARTS_CENTRE":
      return "/centres/verification-status";
    case "EVENT_HOST":
      return "/women-events/organizer/profile-completion";
    case "ENTREPRENEUR":
    case "INVESTOR":
      return dashboardHrefForRole(role);
    default:
      return dashboardHrefForRole(role);
  }
}
