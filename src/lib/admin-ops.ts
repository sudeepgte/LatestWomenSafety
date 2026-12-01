export type AuditCategory =
  | "AUTHENTICATION"
  | "USERS"
  | "VERIFICATION"
  | "PAYMENTS"
  | "COMMISSIONS"
  | "FITNESS"
  | "BOOKINGS"
  | "PLATFORM";

export type AuditTone = "success" | "warning" | "error" | "info" | "neutral";

export interface AuditActionDisplay {
  label: string;
  category: AuditCategory;
  tone: AuditTone;
}

const KNOWN_AUDIT_ACTIONS: Record<string, AuditActionDisplay> = {
  LOGIN: { label: "User signed in", category: "AUTHENTICATION", tone: "info" },
  LOGOUT: { label: "User signed out", category: "AUTHENTICATION", tone: "neutral" },
  REGISTER: { label: "New account registered", category: "AUTHENTICATION", tone: "info" },
  OTP_REQUESTED: { label: "Verification OTP sent", category: "AUTHENTICATION", tone: "neutral" },
  OTP_VERIFIED: { label: "Email OTP verified", category: "AUTHENTICATION", tone: "success" },
  PASSWORD_RESET: { label: "Password reset completed", category: "AUTHENTICATION", tone: "warning" },
  USER_ACTIVE: { label: "Account reactivated", category: "USERS", tone: "success" },
  USER_SUSPENDED: { label: "Account suspended", category: "USERS", tone: "error" },
  USER_DEACTIVATED: { label: "Account deactivated", category: "USERS", tone: "error" },
  VERIFICATION_APPROVED: { label: "Partner application approved", category: "VERIFICATION", tone: "success" },
  VERIFICATION_REJECTED: { label: "Partner application rejected", category: "VERIFICATION", tone: "error" },
  VERIFICATION_CHANGES_REQUESTED: { label: "Partner changes requested", category: "VERIFICATION", tone: "warning" },
  VERIFICATION_SUSPENDED: { label: "Partner verification suspended", category: "VERIFICATION", tone: "error" },
  FITNESS_PROFILE_SUBMITTED: { label: "Trainer profile submitted", category: "FITNESS", tone: "info" },
  TRAINER_ACTIVE: { label: "Fitness trainer activated", category: "FITNESS", tone: "success" },
  FITNESS_REVIEW_REPLY: { label: "Trainer replied to review", category: "FITNESS", tone: "info" },
  PAYMENT_PAID: { label: "Payment settled", category: "PAYMENTS", tone: "success" },
  REFUND: { label: "Payment refund recorded", category: "PAYMENTS", tone: "warning" },
  COMMISSION_UPDATED: { label: "Commission rate updated", category: "COMMISSIONS", tone: "warning" },
  COMMISSION_RULE_CREATED: { label: "Commission rule created", category: "COMMISSIONS", tone: "warning" },
  UPDATE_SETTING: { label: "Platform setting updated", category: "PLATFORM", tone: "info" },
  FINANCIAL_EXPORT_CSV: { label: "Transactions exported (CSV)", category: "PAYMENTS", tone: "info" },
  AUDIT_LOG_EXPORT_CSV: { label: "Audit log exported (CSV)", category: "PLATFORM", tone: "info" },
  SEED_DEMO: { label: "Demo environment seeded", category: "PLATFORM", tone: "neutral" },
};

const CATEGORY_ACTION_PATTERNS: Array<{ category: AuditCategory; prefixes: string[] }> = [
  { category: "COMMISSIONS", prefixes: ["COMMISSION"] },
  { category: "PAYMENTS", prefixes: ["PAYMENT", "REFUND", "PAYOUT", "INVOICE", "FINANCIAL"] },
  { category: "VERIFICATION", prefixes: ["VERIFICATION"] },
  { category: "USERS", prefixes: ["USER_", "PROFILE", "STAFF"] },
  { category: "FITNESS", prefixes: ["FITNESS", "TRAINER", "COACHING"] },
  { category: "BOOKINGS", prefixes: ["BOOKING", "APPOINTMENT", "RESCHEDULE", "ATTENDANCE", "CHECKIN"] },
  { category: "AUTHENTICATION", prefixes: ["LOGIN", "LOGOUT", "REGISTER", "OTP", "PASSWORD", "AUTH"] },
];

export function describeAuditAction(action: string): AuditActionDisplay {
  const known = KNOWN_AUDIT_ACTIONS[action];
  if (known) return known;

  const upper = action.toUpperCase();
  let category: AuditCategory = "PLATFORM";
  for (const item of CATEGORY_ACTION_PATTERNS) {
    if (item.prefixes.some((prefix) => upper.startsWith(prefix))) {
      category = item.category;
      break;
    }
  }

  let tone: AuditTone = "info";
  if (upper.includes("SUSPEND") || upper.includes("REJECT") || upper.includes("DEACTIVAT") || upper.includes("FAIL")) {
    tone = "error";
  } else if (upper.includes("APPROVED") || upper.includes("PAID") || upper.includes("ACTIVE") || upper.includes("CONFIRM")) {
    tone = "success";
  } else if (upper.includes("REFUND") || upper.includes("CHANGES") || upper.includes("COMMISSION") || upper.includes("RESET")) {
    tone = "warning";
  }

  const label = action
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word, idx) => (idx === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");

  return { label: label || action, category, tone };
}

export function actionsForCategory(category: string): string[] | null {
  if (!category || category === "ALL") return null;
  return Object.entries(KNOWN_AUDIT_ACTIONS)
    .filter(([, meta]) => meta.category === category)
    .map(([code]) => code);
}

/** Masks personal phone numbers while preserving country prefix and last 4 digits. */
export function maskPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return "••••";
  const prefix = trimmed.startsWith("+") ? `${trimmed.slice(0, 3)} ` : "";
  const last4 = trimmed.slice(-4);
  return `${prefix}•••••• ${last4}`;
}

const SENSITIVE_KEY_RE =
  /password|secret|token|otp|pin|salt|hash|authorization|cookie|signature|apiKey|api_key|privateKey|aadhaar|panNumber|creditCard/i;
const PHONE_KEY_RE = /^(phone|mobile|emergencyPhone|contactPhone)$/i;

/** Recursively redacts sensitive tokens, credentials, OTPs, and phone numbers from audit JSON payloads. */
export function redactSensitiveMetadata(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSensitiveMetadata(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = "[REDACTED]";
      } else if (PHONE_KEY_RE.test(key) && typeof entry === "string") {
        out[key] = maskPhone(entry);
      } else {
        out[key] = redactSensitiveMetadata(entry, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === "string" && value.length > 500) {
    return `${value.slice(0, 497)}...`;
  }
  return value;
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  CREATED: "Initiated",
  PENDING: "Awaiting Checkout",
  AUTHORIZED: "Authorized",
  PAID: "Settled",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially Refunded",
};

export const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  DEACTIVATED: "Disabled / Deactivated",
  PENDING_VERIFICATION: "Pending Verification",
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

function hasValidPagination(val: unknown): boolean {
  if (!isPlainObject(val)) return false;
  return (
    typeof val.page === "number" &&
    typeof val.pageSize === "number" &&
    typeof val.total === "number" &&
    typeof val.pageCount === "number"
  );
}

/** Runtime contract validators for Admin Platform Operations client hydration. */
export function assertMembersPayload<T>(val: T): T {
  if (
    !isPlainObject(val) ||
    !isPlainObject(val.summary) ||
    typeof val.summary.totalMembers !== "number" ||
    !Array.isArray(val.items) ||
    !hasValidPagination(val.pagination)
  ) {
    throw new Error("Unexpected response format received from Members API.");
  }
  return val;
}

export function assertTransactionsPayload<T>(val: T): T {
  if (
    !isPlainObject(val) ||
    !isPlainObject(val.summary) ||
    typeof val.summary.settledGrossMinor !== "number" ||
    typeof val.summary.platformCommissionMinor !== "number" ||
    !Array.isArray(val.items) ||
    !hasValidPagination(val.pagination)
  ) {
    throw new Error("Unexpected response format received from Transactions API.");
  }
  return val;
}

export function assertCommissionWorkspace<T>(val: T): T {
  if (
    !isPlainObject(val) ||
    !isPlainObject(val.summary) ||
    typeof val.summary.activeModulesCount !== "number" ||
    !Array.isArray(val.modules)
  ) {
    throw new Error("Unexpected response format received from Commission Management API.");
  }
  return val;
}

export function assertAuditPayload<T>(val: T): T {
  if (
    !isPlainObject(val) ||
    !isPlainObject(val.summary) ||
    typeof val.summary.totalAll !== "number" ||
    !Array.isArray(val.items) ||
    !isPlainObject(val.facets) ||
    !hasValidPagination(val.pagination)
  ) {
    throw new Error("Unexpected response format received from Audit Log API.");
  }
  return val;
}
