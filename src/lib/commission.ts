import type { ModuleKey } from "@prisma/client";
import { commissionPaise } from "@/lib/money";

export type CommissionModuleReadiness = "ACTIVE" | "INTEGRATION_PENDING" | "NON_COMMISSIONABLE";

export interface CommissionModuleDefinition {
  module: ModuleKey;
  label: string;
  shortLabel: string;
  readiness: CommissionModuleReadiness;
  isCommissionable: boolean;
  defaultRateBps: number;
  allowedServiceTypes: readonly string[];
  description: string;
  nonCommissionableReason?: string;
}

export const SERVICE_TYPE_LABELS: Record<string, string> = {
  ALL: "All Service Types (Module Default)",
  DOCTOR_CONSULTATION: "Doctor Consultation",
  LAWYER_CONSULTATION: "Legal Consultation",
  COACHING_SESSION: "1-on-1 Coaching Session",
  FITNESS_CLASS: "Group Fitness Class",
  FITNESS_PACKAGE: "Membership Package",
  EVENT_TICKET: "Event Ticket",
  SALON_SERVICE: "Salon Service",
  SALON_PACKAGE: "Salon Package",
  ENROLLMENT: "Academy Enrollment",
};

export const COMMISSION_MODULE_CATALOG: readonly CommissionModuleDefinition[] = [
  {
    module: "DOCTORS",
    label: "Women Doctors",
    shortLabel: "Doctors",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "DOCTOR_CONSULTATION"],
    description: "Online & in-clinic medical consultations on Fight D Fear.",
  },
  {
    module: "LAWYERS",
    label: "Women Lawyers",
    shortLabel: "Lawyers",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "LAWYER_CONSULTATION"],
    description: "Confidential legal consultations & case advisory sessions.",
  },
  {
    module: "FITNESS",
    label: "Fitness & Wellness",
    shortLabel: "Fitness",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "COACHING_SESSION", "FITNESS_CLASS", "FITNESS_PACKAGE"],
    description: "1-on-1 coaching sessions, group classes, and training membership packages.",
  },
  {
    module: "EVENTS",
    label: "Women Events",
    shortLabel: "Events",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "EVENT_TICKET"],
    description: "Paid workshops, safety bootcamps, and community event tickets.",
  },
  {
    module: "GLOW_SPACE",
    label: "Glow Space",
    shortLabel: "Glow Space",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "SALON_SERVICE", "SALON_PACKAGE"],
    description: "Salon services, stylist appointments, and beauty packages. The rate comes from the admin commission rule in effect at purchase.",
  },
  {
    module: "MARTIAL_ARTS",
    label: "Martial Arts",
    shortLabel: "Martial Arts",
    readiness: "ACTIVE",
    isCommissionable: true,
    defaultRateBps: 1000,
    allowedServiceTypes: ["ALL", "ENROLLMENT"],
    description: "Approved martial arts enrollment payments. Commission applies to the verified initial payment total using the admin-configured rate.",
  },
  {
    module: "ENTREPRENEURS",
    label: "Entrepreneurs",
    shortLabel: "Entrepreneurs",
    readiness: "NON_COMMISSIONABLE",
    isCommissionable: false,
    defaultRateBps: 0,
    allowedServiceTypes: ["ALL"],
    description: "Women-led venture listings and founder showcase workflows.",
    nonCommissionableReason: "Non-Commissionable / Enterprise Flow — platform commissions are not applied to founder pledges or showcase listings.",
  },
  {
    module: "INVESTORS",
    label: "Investors",
    shortLabel: "Investors",
    readiness: "NON_COMMISSIONABLE",
    isCommissionable: false,
    defaultRateBps: 0,
    allowedServiceTypes: ["ALL"],
    description: "Investor discovery and non-binding sandbox pledge workflows.",
    nonCommissionableReason: "Non-Commissionable / Enterprise Flow — capital pledges and investor flows do not incur transactional commissions.",
  },
] as const;

export const COMMISSION_MODULE_META: Record<ModuleKey, CommissionModuleDefinition> = Object.fromEntries(
  COMMISSION_MODULE_CATALOG.map((item) => [item.module, item]),
) as Record<ModuleKey, CommissionModuleDefinition>;

const REFERENCE_TO_SERVICE_TYPE: Record<string, string> = {
  DOCTOR_CONSULTATION: "DOCTOR_CONSULTATION",
  CONSULTATION: "DOCTOR_CONSULTATION",
  LAWYER_CONSULTATION: "LAWYER_CONSULTATION",
  LEGAL_CONSULTATION: "LAWYER_CONSULTATION",
  COACHING_SESSION: "COACHING_SESSION",
  FITNESS_SESSION: "COACHING_SESSION",
  FITNESS_CLASS: "FITNESS_CLASS",
  FITNESS_PACKAGE: "FITNESS_PACKAGE",
  EVENT_TICKET: "EVENT_TICKET",
  SALON_SERVICE: "SALON_SERVICE",
  SALON_PACKAGE: "SALON_PACKAGE",
  ENROLLMENT: "ENROLLMENT",
};

/** Whether a platform module supports transactional commissions. */
export function isCommissionableModule(module: ModuleKey | string): boolean {
  const def = COMMISSION_MODULE_META[module as ModuleKey];
  return def ? def.isCommissionable : false;
}

/** Normalizes a payment order referenceType into a canonical commission serviceType override key. */
export function resolveServiceTypeKey(module: ModuleKey, referenceType?: string | null): string {
  const raw = referenceType?.trim().toUpperCase();
  if (!raw || raw === "ALL") return "ALL";
  if (raw === "CONSULTATION") {
    return module === "LAWYERS" ? "LAWYER_CONSULTATION" : "DOCTOR_CONSULTATION";
  }
  return REFERENCE_TO_SERVICE_TYPE[raw] ?? raw;
}

/** Validates an integer basis-point commission rate (0..10000). */
export function assertValidRateBps(rateBps: number): number {
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) {
    throw new Error("Commission rate must be between 0% and 100% (0 to 10000 bps).");
  }
  return rateBps;
}

/** Calculates integer-paise platform commission and provider net share from gross amount and bps rate. */
export function calculateCommissionBreakdown(amountMinor: number, rateBps: number, isCommissionable = true) {
  const safeAmount = Number.isInteger(amountMinor) && amountMinor >= 0 ? amountMinor : 0;
  if (!isCommissionable || rateBps <= 0 || safeAmount === 0) {
    return {
      grossMinor: safeAmount,
      rateBps: isCommissionable ? Math.max(0, Math.min(10000, rateBps)) : 0,
      ratePercentLabel: isCommissionable ? bpsToPercentLabel(Math.max(0, Math.min(10000, rateBps))) : "0%",
      commissionMinor: 0,
      providerShareMinor: safeAmount,
      isCommissionable,
    };
  }
  const boundedBps = Math.max(0, Math.min(10000, Math.round(rateBps)));
  const commissionMinor = commissionPaise(safeAmount, boundedBps);
  const providerShareMinor = safeAmount - commissionMinor;
  return {
    grossMinor: safeAmount,
    rateBps: boundedBps,
    ratePercentLabel: bpsToPercentLabel(boundedBps),
    commissionMinor,
    providerShareMinor,
    isCommissionable: true,
  };
}

/** Converts integer basis points (e.g. 1000) into percentage number (10). */
export function bpsToPercentNumber(rateBps: number): number {
  return Math.round(rateBps) / 100;
}

/** Formats integer basis points (e.g. 1000 -> "10%", 1250 -> "12.5%"). */
export function bpsToPercentLabel(rateBps: number): string {
  const pct = bpsToPercentNumber(rateBps);
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}%`;
}

/** Protects exported CSV cells against formula/macro injection (=, +, -, @, tab, CR) and escapes quotes. */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const normalized = raw.replace(/\r?\n/g, " ");
  const safe = /^\s*[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Builds a formula-safe RFC 4180 CSV document with UTF-8 BOM for Excel compatibility. */
export function buildCsvDocument(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [
    headers.map((header) => sanitizeCsvCell(header)).join(","),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}
