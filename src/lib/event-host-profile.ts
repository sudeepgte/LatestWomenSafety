import { z } from "zod";
import { getCountryPhoneMeta, validatePincodeForCountry } from "@/lib/locations";

export const EVENT_HOST_ORG_TYPES = [
  "NGO / Non-Profit",
  "Corporate Partner",
  "Self-Defense Academy",
  "Educational Institution",
  "Community Organization",
  "Event Management Agency",
  "Wellness & Fitness Studio",
  "Independent Organizer",
] as const;

export const EVENT_CATEGORIES_MASTER = [
  "Women Empowerment",
  "Self-Defence & Safety",
  "Professional Networking",
  "Entrepreneurship",
  "Career Development",
  "Leadership",
  "Health & Wellness",
  "Financial Literacy",
  "Legal Awareness",
  "Mental Health & Support",
  "Tech & Digital Safety",
  "Arts & Culture",
] as const;

export const TARGET_AUDIENCE_GROUPS = [
  "Working Women",
  "College Students",
  "School Girls & Teens",
  "Homemakers",
  "Women Entrepreneurs",
  "Senior Women",
  "Corporate Teams",
  "Rural & Grassroots Communities",
] as const;

export const SESSION_MODALITIES = [
  "Doorstep / On-Site",
  "Private Sessions",
  "Corporate Sessions",
  "Group Sessions",
  "Online / Virtual",
  "Hybrid",
] as const;

export const VENUE_AMENITIES = [
  "Women Security Staff",
  "CCTV Surveillance",
  "First Aid Kit & Medical Support",
  "Wheelchair Accessible",
  "Separate Women Restrooms",
  "Drinking Water & Refreshments",
  "Air Conditioning",
  "Parking Facility",
  "Projector & Audio-Visual Setup",
  "Wi-Fi Connectivity",
  "Emergency Exit & Fire Safety",
  "Childcare / Nursing Room",
] as const;

export const CAPACITY_OPTIONS = [
  { value: 15, label: "15 Seats" },
  { value: 30, label: "30 Seats" },
  { value: 50, label: "50 Seats" },
  { value: 100, label: "100 Seats" },
  { value: 250, label: "250 Seats" },
  { value: 500, label: "500+ Seats" },
] as const;

export const HOST_ID_DOC_TYPES = [
  "Government ID",
  "NGO Certificate",
  "GST Certificate",
  "CIN Proof",
] as const;

export const PROFILE_SECTION_META = [
  { id: "identity", number: 1, title: "Host Identity & Organization Details" },
  { id: "location", number: 2, title: "Venue Base & Operational Location" },
  { id: "categories", number: 3, title: "Event Categories Offered" },
  { id: "audience", number: 4, title: "Target Audience & Session Modality" },
  { id: "amenities", number: 5, title: "Venue Amenities & Facilities" },
  { id: "schedule", number: 6, title: "Operating Days & Schedule" },
  { id: "bio", number: 7, title: "About Organization & Mission Bio" },
  { id: "offering", number: 8, title: "Typical Event Offering & Pricing" },
  { id: "payout", number: 9, title: "Payout & Financial Settlement Details" },
  { id: "visuals", number: 10, title: "Visuals, Brand & Verification Documents" },
  { id: "social", number: 11, title: "Social Media & Web Presence" },
] as const;

export type EventHostProfessionalData = {
  lastSavedStep?: number;
  identity?: {
    fullName?: string;
    organizationType?: string;
    officialPhone?: string;
    organizationName?: string;
    whatsappNumber?: string;
    credentialNumber?: string;
    yearsOfExperience?: number | string;
    previousEventsConducted?: number | string;
  };
  location?: {
    streetAddress?: string;
    country?: string;
    state?: string;
    city?: string;
    customCity?: string;
    pincode?: string;
    googleMapsLink?: string;
    latitude?: number | null;
    longitude?: number | null;
    mapAddress?: string;
  };
  categories?: {
    selected?: string[];
  };
  audience?: {
    targetGroups?: string[];
    sessionModalities?: string[];
  };
  amenities?: {
    selected?: string[];
  };
  schedule?: {
    openDays?: string[];
    openingTime?: string;
    closingTime?: string;
  };
  bio?: {
    missionBio?: string;
  };
  offering?: {
    typicalDurationMinutes?: number | string;
    expectedParticipants?: number | string;
    typicalTicketPriceInr?: number | string;
  };
  payout?: {
    upiId?: string;
    accountType?: string;
    accountHolderName?: string;
    bankName?: string;
    accountNumberEncrypted?: string;
    accountLast4?: string;
    accountMasked?: string;
    ifscCode?: string;
    branchName?: string;
  };
  visuals?: {
    profilePhotoFileId?: string;
    brandLogoFileId?: string;
    idProofFileId?: string;
    idProofType?: string;
    galleryFileIds?: string[];
  };
  social?: {
    website?: string;
    instagram?: string;
    facebook?: string;
    linkedin?: string;
  };
};

export type CompletionSummary = {
  percentage: number;
  completedSections: { id: string; number: number; title: string }[];
  pendingSections: { id: string; number: number; title: string }[];
  isComplete: boolean;
  missingFields: string[];
  nextIncompleteStepIndex: number;
};

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
const URL_RE = /^https?:\/\/.+/i;
const INSTAGRAM_RE = /^(https?:\/\/.+|@[a-zA-Z0-9._]{1,30})$/i;
const CREDENTIAL_RE = /^[A-Za-z0-9/\-.\s]{5,50}$/;

function nonEmpty(val: unknown): boolean {
  return typeof val === "string" ? val.trim().length > 0 : val !== null && val !== undefined && String(val).trim().length > 0;
}

function isValidUrlOptional(val?: string): boolean {
  if (!val || !val.trim()) return true;
  return URL_RE.test(val.trim());
}

function isValidInstagramOptional(val?: string): boolean {
  if (!val || !val.trim()) return true;
  return INSTAGRAM_RE.test(val.trim());
}

export function isValidHostPhone(phone: string, countryName = "India"): boolean {
  const digits = phone.trim();
  if (!/^\d+$/.test(digits)) return false;
  const meta = getCountryPhoneMeta(countryName);
  return digits.length >= meta.minDigits && digits.length <= meta.maxDigits;
}

export function computeEventHostCompletion(
  rawData: EventHostProfessionalData | null | undefined,
  docs?: { kind: string; fileId: string }[],
): CompletionSummary {
  const data = rawData ?? {};
  const missingFields: string[] = [];
  const completedSections: { id: string; number: number; title: string }[] = [];
  const pendingSections: { id: string; number: number; title: string }[] = [];
  const countryName = data.location?.country || "India";

  // 1. Identity
  const id = data.identity ?? {};
  const phoneOk = isValidHostPhone(String(id.officialPhone || ""), countryName);
  const whatsappOk = !nonEmpty(id.whatsappNumber) || isValidHostPhone(String(id.whatsappNumber || ""), countryName);
  const credOk = CREDENTIAL_RE.test(String(id.credentialNumber || "").trim());
  const prevEventsOk = !nonEmpty(id.previousEventsConducted) || Number(id.previousEventsConducted) >= 0;
  const s1Ok =
    nonEmpty(id.fullName) &&
    String(id.fullName).trim().length >= 2 &&
    nonEmpty(id.organizationType) &&
    phoneOk &&
    whatsappOk &&
    nonEmpty(id.organizationName) &&
    credOk &&
    id.yearsOfExperience !== undefined &&
    id.yearsOfExperience !== "" &&
    Number(id.yearsOfExperience) >= 0 &&
    prevEventsOk;
  if (!nonEmpty(id.fullName)) missingFields.push("Full Name");
  if (!nonEmpty(id.organizationType)) missingFields.push("Organization Type");
  if (!phoneOk) missingFields.push("Valid Official Phone Number");
  if (!nonEmpty(id.organizationName)) missingFields.push("Organization Name");
  if (!credOk) missingFields.push("Valid Registration / GST / NGO Credential Number");
  if (id.yearsOfExperience === undefined || id.yearsOfExperience === "") missingFields.push("Years of Experience");

  // 2. Location
  const loc = data.location ?? {};
  const cityOk = nonEmpty(loc.city) && (loc.city !== "Other" || nonEmpty(loc.customCity));
  const pinOk = validatePincodeForCountry(countryName, String(loc.pincode || ""));
  const mapsOk = isValidUrlOptional(loc.googleMapsLink);
  const coordsOk =
    (loc.latitude == null || (Number.isFinite(loc.latitude) && loc.latitude >= -90 && loc.latitude <= 90)) &&
    (loc.longitude == null || (Number.isFinite(loc.longitude) && loc.longitude >= -180 && loc.longitude <= 180));
  const s2Ok = nonEmpty(loc.streetAddress) && nonEmpty(loc.country) && nonEmpty(loc.state) && cityOk && pinOk && mapsOk && coordsOk;
  if (!s2Ok) missingFields.push("Venue Base & Operational Location");

  // 3. Categories
  const cats = data.categories?.selected ?? [];
  const s3Ok = Array.isArray(cats) && cats.length >= 1;
  if (!s3Ok) missingFields.push("At least one Event Category");

  // 4. Audience & Modality
  const aud = data.audience ?? {};
  const s4Ok =
    Array.isArray(aud.targetGroups) &&
    aud.targetGroups.length >= 1 &&
    Array.isArray(aud.sessionModalities) &&
    aud.sessionModalities.length >= 1;
  if (!s4Ok) missingFields.push("Target Audience Groups & Session Modalities");

  // 5. Amenities
  const am = data.amenities?.selected ?? [];
  const s5Ok = Array.isArray(am) && am.length >= 1;
  if (!s5Ok) missingFields.push("Venue Amenities & Facilities");

  // 6. Schedule
  const sch = data.schedule ?? {};
  const s6Ok =
    Array.isArray(sch.openDays) &&
    sch.openDays.length >= 1 &&
    nonEmpty(sch.openingTime) &&
    nonEmpty(sch.closingTime) &&
    String(sch.closingTime) > String(sch.openingTime);
  if (!s6Ok) missingFields.push("Operating Days & Valid Schedule");

  // 7. Mission Bio
  const bioText = String(data.bio?.missionBio || "").trim();
  const s7Ok = bioText.length >= 50 && bioText.length <= 1000;
  if (!s7Ok) missingFields.push("Mission & Event Background Bio (50-1000 chars)");

  // 8. Typical Offering & Pricing
  const off = data.offering ?? {};
  const s8Ok =
    Number(off.typicalDurationMinutes) > 0 &&
    Number(off.expectedParticipants) > 0 &&
    off.typicalTicketPriceInr !== undefined &&
    off.typicalTicketPriceInr !== "" &&
    Number(off.typicalTicketPriceInr) >= 0;
  if (!s8Ok) missingFields.push("Typical Event Offering & Pricing");

  // 9. Payout
  const pay = data.payout ?? {};
  const hasUpi = nonEmpty(pay.upiId) && UPI_RE.test(String(pay.upiId || "").trim());
  const hasBank =
    nonEmpty(pay.accountType) &&
    nonEmpty(pay.accountHolderName) &&
    nonEmpty(pay.bankName) &&
    nonEmpty(pay.accountLast4) &&
    IFSC_RE.test(String(pay.ifscCode || "").trim().toUpperCase()) &&
    nonEmpty(pay.branchName);
  const s9Ok = hasUpi || hasBank;
  if (!s9Ok) missingFields.push("Payout Details (Valid UPI ID or Bank Account)");

  // 10. Visuals & Verification Documents
  const vis = data.visuals ?? {};
  const hasProfilePhoto = nonEmpty(vis.profilePhotoFileId) || Boolean(docs?.some((d) => d.kind === "PROFILE_PHOTO"));
  const hasBrandLogo = nonEmpty(vis.brandLogoFileId) || Boolean(docs?.some((d) => d.kind === "BRAND_LOGO"));
  const hasIdProof = nonEmpty(vis.idProofFileId) || Boolean(docs?.some((d) => d.kind === "ID_PROOF"));
  const s10Ok = hasProfilePhoto && hasBrandLogo && hasIdProof;
  if (!hasProfilePhoto) missingFields.push("Organizer Profile Photo");
  if (!hasBrandLogo) missingFields.push("Brand / Organization Logo");
  if (!hasIdProof) missingFields.push("Important Document / ID Proof");

  // 11. Social Media & Web Presence
  const soc = data.social ?? {};
  const urlsValid =
    isValidUrlOptional(soc.website) &&
    isValidInstagramOptional(soc.instagram) &&
    isValidUrlOptional(soc.facebook) &&
    isValidUrlOptional(soc.linkedin);
  const hasAnySocial = Boolean(
    nonEmpty(soc.website) || nonEmpty(soc.instagram) || nonEmpty(soc.facebook) || nonEmpty(soc.linkedin),
  );
  const s11Ok = urlsValid && (hasAnySocial || (data.lastSavedStep !== undefined && data.lastSavedStep >= 10));

  const checks = [s1Ok, s2Ok, s3Ok, s4Ok, s5Ok, s6Ok, s7Ok, s8Ok, s9Ok, s10Ok, s11Ok];

  PROFILE_SECTION_META.forEach((sec, idx) => {
    if (checks[idx]) {
      completedSections.push({ ...sec });
    } else {
      pendingSections.push({ ...sec });
    }
  });

  const percentage = Math.round((completedSections.length / PROFILE_SECTION_META.length) * 100);
  const firstPendingIdx = checks.findIndex((c) => !c);

  return {
    percentage,
    completedSections,
    pendingSections,
    isComplete: checks.slice(0, 10).every(Boolean) && urlsValid,
    missingFields,
    nextIncompleteStepIndex: firstPendingIdx === -1 ? 10 : firstPendingIdx,
  };
}

export function hasSensitiveEventHostChanges(
  prev: EventHostProfessionalData | null | undefined,
  next: EventHostProfessionalData,
): boolean {
  if (!prev) return true;
  const prevId = prev.identity ?? {};
  const nextId = next.identity ?? {};
  if (
    (prevId.fullName || "") !== (nextId.fullName || "") ||
    (prevId.organizationType || "") !== (nextId.organizationType || "") ||
    (prevId.organizationName || "") !== (nextId.organizationName || "") ||
    (prevId.credentialNumber || "") !== (nextId.credentialNumber || "")
  ) {
    return true;
  }

  const prevLoc = prev.location ?? {};
  const nextLoc = next.location ?? {};
  if (
    (prevLoc.streetAddress || "") !== (nextLoc.streetAddress || "") ||
    (prevLoc.city || "") !== (nextLoc.city || "") ||
    (prevLoc.state || "") !== (nextLoc.state || "") ||
    (prevLoc.pincode || "") !== (nextLoc.pincode || "")
  ) {
    return true;
  }

  const prevVis = prev.visuals ?? {};
  const nextVis = next.visuals ?? {};
  if ((prevVis.idProofFileId || "") !== (nextVis.idProofFileId || "")) {
    return true;
  }

  return false;
}

export const eventHostOtpRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const eventHostOtpVerifySchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export const eventHostRegisterSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(80),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be exactly 10 digits."),
    password: z.string().min(6, "Password must be at least 6 characters.").max(72),
    confirmPassword: z.string().min(1, "Confirm password is required."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the Terms & Conditions and Privacy Policy." }) }),
    emailVerificationToken: z.string().trim().min(10, "Email OTP verification is required."),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Password and Confirm Password do not match.",
    path: ["confirmPassword"],
  });
