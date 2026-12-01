import { ENTREPRENEUR_CATEGORIES } from "@/lib/entrepreneur-profile";

export const INVESTOR_TYPES = [
  "Individual Investor",
  "Angel Investor",
  "Business Owner",
  "Venture Capital Firm",
  "Investment Company",
  "Other",
] as const;

export const INVESTOR_BUSINESS_CATEGORIES = ENTREPRENEUR_CATEGORIES;

export const INVESTOR_BUSINESS_STAGES = [
  "Idea Stage",
  "Startup",
  "Early Growth",
  "Established Business",
] as const;

export const INVESTMENT_APPROACHES = [
  "Equity",
  "Debt",
  "Revenue Sharing",
  "Other / To Be Discussed",
] as const;

export const COMMUNICATION_METHODS = [
  "Email",
  "Phone",
  "WhatsApp",
  "Video Call",
] as const;

export const INVESTOR_COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "UAE",
  "Other",
] as const;

export interface InvestorPersonalSection {
  portraitFileId: string;
  fullName: string;
  dob: string;
  gender: string;
  designation: string;
}

export interface InvestorOrganizationSection {
  investorType: string;
  organizationName: string;
  registrationNumber: string;
  website: string;
  introduction: string;
}

export interface InvestorContactSection {
  officialEmail: string;
  primaryMobile: string;
  whatsappNumber: string;
  preferredCommunication: string;
}

export interface InvestorLocationSection {
  country: string;
  state: string;
  city: string;
  pincode: string;
  streetAddress: string;
  mapLat: string;
  mapLng: string;
}

export interface InvestorPreferencesSection {
  minInvestmentInr: number | null;
  maxInvestmentInr: number | null;
  preferredCategories: string[];
  preferredLocations: string[];
  preferredStages: string[];
  investmentExperienceYears: number | null;
  investmentApproach: string;
}

export interface InvestorDocumentsSection {
  taxIdNumber: string;
  taxIdEncrypted?: string;
  identityProofFileId: string;
  companyRegistrationFileId: string;
  supportingDocFileIds: string[];
}

export interface InvestorProfessionalData {
  version: number;
  currentStep: number;
  verificationRef: string;
  personal: InvestorPersonalSection;
  organization: InvestorOrganizationSection;
  contact: InvestorContactSection;
  location: InvestorLocationSection;
  preferences: InvestorPreferencesSection;
  documents: InvestorDocumentsSection;
  termsAcceptedAt?: string;
  privacyAcceptedAt?: string;
  policyVersion?: string;
}

export function createEmptyInvestorData(seed?: {
  fullName?: string;
  email?: string;
  phone?: string;
  termsAcceptedAt?: string;
  privacyAcceptedAt?: string;
}): InvestorProfessionalData {
  return {
    version: 1,
    currentStep: 1,
    verificationRef: "",
    personal: {
      portraitFileId: "",
      fullName: seed?.fullName || "",
      dob: "",
      gender: "",
      designation: "",
    },
    organization: {
      investorType: "",
      organizationName: "",
      registrationNumber: "",
      website: "",
      introduction: "",
    },
    contact: {
      officialEmail: seed?.email || "",
      primaryMobile: seed?.phone || "",
      whatsappNumber: "",
      preferredCommunication: "Email",
    },
    location: {
      country: "India",
      state: "",
      city: "",
      pincode: "",
      streetAddress: "",
      mapLat: "",
      mapLng: "",
    },
    preferences: {
      minInvestmentInr: null,
      maxInvestmentInr: null,
      preferredCategories: [],
      preferredLocations: [],
      preferredStages: [],
      investmentExperienceYears: null,
      investmentApproach: "Equity",
    },
    documents: {
      taxIdNumber: "",
      taxIdEncrypted: "",
      identityProofFileId: "",
      companyRegistrationFileId: "",
      supportingDocFileIds: [],
    },
    termsAcceptedAt: seed?.termsAcceptedAt,
    privacyAcceptedAt: seed?.privacyAcceptedAt,
    policyVersion: "2026-01",
  };
}

export function mergeInvestorProfile(
  raw: unknown,
  seed?: { fullName?: string; email?: string; phone?: string },
): InvestorProfessionalData {
  const base = createEmptyInvestorData(seed);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  const personal = (obj.personal && typeof obj.personal === "object" ? obj.personal : {}) as Record<string, unknown>;
  const organization = (obj.organization && typeof obj.organization === "object" ? obj.organization : {}) as Record<string, unknown>;
  const contact = (obj.contact && typeof obj.contact === "object" ? obj.contact : {}) as Record<string, unknown>;
  const location = (obj.location && typeof obj.location === "object" ? obj.location : {}) as Record<string, unknown>;
  const preferences = (obj.preferences && typeof obj.preferences === "object" ? obj.preferences : {}) as Record<string, unknown>;
  const documents = (obj.documents && typeof obj.documents === "object" ? obj.documents : {}) as Record<string, unknown>;

  return {
    version: Number(obj.version || 1),
    currentStep: Math.min(7, Math.max(1, Number(obj.currentStep || 1))),
    verificationRef: typeof obj.verificationRef === "string" ? obj.verificationRef : "",
    personal: {
      portraitFileId: String(personal.portraitFileId || ""),
      fullName: String(personal.fullName || base.personal.fullName),
      dob: String(personal.dob || ""),
      gender: String(personal.gender || ""),
      designation: String(personal.designation || ""),
    },
    organization: {
      investorType: String(organization.investorType || ""),
      organizationName: String(organization.organizationName || ""),
      registrationNumber: String(organization.registrationNumber || ""),
      website: String(organization.website || ""),
      introduction: String(organization.introduction || ""),
    },
    contact: {
      officialEmail: String(contact.officialEmail || base.contact.officialEmail),
      primaryMobile: String(contact.primaryMobile || base.contact.primaryMobile),
      whatsappNumber: String(contact.whatsappNumber || ""),
      preferredCommunication: String(contact.preferredCommunication || "Email"),
    },
    location: {
      country: String(location.country || "India"),
      state: String(location.state || ""),
      city: String(location.city || ""),
      pincode: String(location.pincode || ""),
      streetAddress: String(location.streetAddress || ""),
      mapLat: String(location.mapLat || ""),
      mapLng: String(location.mapLng || ""),
    },
    preferences: {
      minInvestmentInr:
        typeof preferences.minInvestmentInr === "number" ? preferences.minInvestmentInr : null,
      maxInvestmentInr:
        typeof preferences.maxInvestmentInr === "number" ? preferences.maxInvestmentInr : null,
      preferredCategories: Array.isArray(preferences.preferredCategories)
        ? preferences.preferredCategories.map(String).filter(Boolean)
        : [],
      preferredLocations: Array.isArray(preferences.preferredLocations)
        ? preferences.preferredLocations.map(String).filter(Boolean)
        : [],
      preferredStages: Array.isArray(preferences.preferredStages)
        ? preferences.preferredStages.map(String).filter(Boolean)
        : [],
      investmentExperienceYears:
        typeof preferences.investmentExperienceYears === "number"
          ? preferences.investmentExperienceYears
          : null,
      investmentApproach: String(preferences.investmentApproach || "Equity"),
    },
    documents: {
      taxIdNumber: String(documents.taxIdNumber || ""),
      taxIdEncrypted: typeof documents.taxIdEncrypted === "string" ? documents.taxIdEncrypted : "",
      identityProofFileId: String(documents.identityProofFileId || ""),
      companyRegistrationFileId: String(documents.companyRegistrationFileId || ""),
      supportingDocFileIds: Array.isArray(documents.supportingDocFileIds)
        ? documents.supportingDocFileIds.map(String).filter(Boolean).slice(0, 5)
        : [],
    },
    termsAcceptedAt: typeof obj.termsAcceptedAt === "string" ? obj.termsAcceptedAt : undefined,
    privacyAcceptedAt: typeof obj.privacyAcceptedAt === "string" ? obj.privacyAcceptedAt : undefined,
    policyVersion: typeof obj.policyVersion === "string" ? obj.policyVersion : "2026-01",
  };
}

export function maskTaxId(value: string): string {
  const clean = value.trim().toUpperCase();
  if (!clean) return "";
  if (clean.length <= 4) return "*".repeat(clean.length);
  return `${"*".repeat(clean.length - 4)}${clean.slice(-4)}`;
}

export function isOrganizationRequiredType(investorType: string) {
  return ["Venture Capital Firm", "Investment Company", "Business Owner"].includes(investorType);
}

export interface InvestorStepAssessment {
  step: number;
  label: string;
  complete: boolean;
  missing: string[];
}

export function assessInvestorProfile(data: InvestorProfessionalData) {
  const steps: InvestorStepAssessment[] = [];

  // Step 1: Personal
  const m1: string[] = [];
  if (!data.personal.portraitFileId) m1.push("Profile photo");
  if (data.personal.fullName.trim().length < 2) m1.push("Full name");
  if (!data.personal.dob) m1.push("Date of birth");
  if (!data.personal.gender) m1.push("Gender");
  if (data.personal.designation.trim().length < 2) m1.push("Designation / role");
  steps.push({ step: 1, label: "Personal Information", complete: m1.length === 0, missing: m1 });

  // Step 2: Organization
  const m2: string[] = [];
  if (!data.organization.investorType) m2.push("Investor type");
  if (isOrganizationRequiredType(data.organization.investorType) && data.organization.organizationName.trim().length < 2) {
    m2.push("Organization / company name");
  }
  if (data.organization.introduction.trim().length < 10) m2.push("Investor introduction");
  steps.push({ step: 2, label: "Investor / Organization", complete: m2.length === 0, missing: m2 });

  // Step 3: Contact
  const m3: string[] = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact.officialEmail.trim())) m3.push("Official email");
  if (data.contact.primaryMobile.trim().replace(/\D/g, "").length < 10) m3.push("Primary mobile number");
  if (!data.contact.preferredCommunication) m3.push("Preferred communication method");
  steps.push({ step: 3, label: "Contact Information", complete: m3.length === 0, missing: m3 });

  // Step 4: Location
  const m4: string[] = [];
  if (!data.location.country) m4.push("Country");
  if (!data.location.state) m4.push("State / Province");
  if (!data.location.city) m4.push("City / District");
  if (!data.location.pincode.trim()) m4.push("Pincode / ZIP");
  if (data.location.streetAddress.trim().length < 3) m4.push("Street address");
  steps.push({ step: 4, label: "Location Information", complete: m4.length === 0, missing: m4 });

  // Step 5: Investment Preferences
  const m5: string[] = [];
  if (!data.preferences.minInvestmentInr || data.preferences.minInvestmentInr <= 0) m5.push("Minimum investment amount");
  if (
    !data.preferences.maxInvestmentInr ||
    data.preferences.maxInvestmentInr < (data.preferences.minInvestmentInr || 0)
  ) {
    m5.push("Maximum investment amount");
  }
  if (data.preferences.preferredCategories.length === 0) m5.push("Preferred business categories");
  if (data.preferences.preferredLocations.length === 0) m5.push("Preferred investment locations");
  if (data.preferences.preferredStages.length === 0) m5.push("Preferred business stage");
  if (
    data.preferences.investmentExperienceYears === null ||
    data.preferences.investmentExperienceYears < 0
  ) {
    m5.push("Investment experience");
  }
  if (!data.preferences.investmentApproach) m5.push("Investment approach");
  steps.push({ step: 5, label: "Investment Preferences", complete: m5.length === 0, missing: m5 });

  // Step 6: Verification Documents
  const m6: string[] = [];
  const hasTaxId = Boolean(data.documents.taxIdNumber?.trim() || data.documents.taxIdEncrypted?.trim());
  if (!hasTaxId) m6.push("PAN / Tax identification number");
  if (!data.documents.identityProofFileId) m6.push("Identity proof document");
  if (
    ["Venture Capital Firm", "Investment Company"].includes(data.organization.investorType) &&
    !data.documents.companyRegistrationFileId
  ) {
    m6.push("Company registration proof");
  }
  steps.push({ step: 6, label: "Verification Documents", complete: m6.length === 0, missing: m6 });

  const completedCount = steps.filter((s) => s.complete).length;
  const percentage = Math.round((completedCount / steps.length) * 100);
  const missingFields = steps.flatMap((s) => s.missing);

  return {
    steps,
    completedCount,
    totalSteps: steps.length,
    percentage,
    isComplete: completedCount === steps.length,
    missingFields,
  };
}

export function sanitizeInvestorProfileForClient(data: InvestorProfessionalData) {
  const taxPlain = data.documents.taxIdNumber || "";
  const taxMasked = taxPlain ? maskTaxId(taxPlain) : data.documents.taxIdEncrypted ? "******XXXX" : "";
  return {
    ...data,
    documents: {
      ...data.documents,
      taxIdNumber: "",
      taxIdEncrypted: undefined,
      hasTaxId: Boolean(taxPlain || data.documents.taxIdEncrypted),
      taxIdMasked: taxMasked,
    },
  };
}
