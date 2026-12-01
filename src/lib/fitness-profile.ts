import { validatePincodeForCountry } from "@/lib/locations";

export const DESIGNATIONS = [
  "Certified Fitness Coach",
  "Personal Trainer",
  "Yoga Instructor",
  "Pilates Instructor",
  "Strength and Conditioning Coach",
  "Group Fitness Instructor",
  "Zumba Instructor",
  "Wellness Coach",
  "Other",
] as const;

export const COACHING_CATEGORIES = [
  "Gym Training",
  "Yoga",
  "Pilates",
  "HIIT",
  "Strength Training",
  "Zumba / Dance Fitness",
  "Cardio",
  "CrossFit",
  "Weight Management",
  "Post-Natal Fitness",
  "Functional Training",
  "Flexibility and Mobility",
  "Personal Fitness Coaching",
  "General Fitness",
  "Other",
] as const;

const EXCLUDED_MARTIAL_ARTS_PATTERN = /\b(self[\s-]?defen[cs]e|kick[\s-]?boxing)\b/i;

export function isExcludedMartialArtsCategory(value?: string | null): boolean {
  if (!value) return false;
  return EXCLUDED_MARTIAL_ARTS_PATTERN.test(value.trim());
}

export const AUDIENCES = ["Women Only", "Unisex", "Kids / Teens", "Adults", "Other"] as const;

export const DELIVERY_MODES = [
  "Online 1-on-1",
  "Online Group Coaching",
  "In-Studio Personal Training",
  "In-Studio Group Classes",
  "Hybrid Coaching",
] as const;

export const AMENITIES = [
  "Air Conditioning",
  "Showers",
  "Changing Rooms",
  "Lockers",
  "Drinking Water",
  "Parking",
  "Workout Equipment",
  "Other",
] as const;

export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export const ONLINE_DELIVERY = new Set(["Online 1-on-1", "Online Group Coaching"]);
export const STUDIO_DELIVERY = new Set(["In-Studio Personal Training", "In-Studio Group Classes", "Hybrid Coaching"]);

export type ShiftWindow = { start: string; end: string };
export type DaySchedule = {
  enabled: boolean;
  shifts: ShiftWindow[];
  breakStart: string;
  breakEnd: string;
};
export type LeaveRange = { from: string; to: string; reason: string };
export type CertificationRecord = {
  id: string;
  name: string;
  organization: string;
  registrationId: string;
  issueDate: string;
  expiryDate: string;
  fileId: string;
};
export type GalleryImage = {
  fileId: string;
  caption: string;
  sort: number;
  cover: boolean;
  authorized: boolean;
};

export type TrainerProfessionalData = {
  schemaVersion: number;
  identity: {
    fullName: string;
    designation: string;
    customDesignation: string;
    phone: string;
    whatsapp: string;
    experienceYears: number;
    certificationRegistrationId: string;
    photoFileId: string;
  };
  location: {
    studioName: string;
    address: string;
    country: string;
    state: string;
    city: string;
    locality: string;
    pinCode: string;
    landmark: string;
    mapsUrl: string;
  };
  categories: {
    primary: string;
    customPrimary: string;
    additional: string[];
    expertise: string;
  };
  audience: {
    groups: string[];
    customAudience: string;
    delivery: string[];
    minorSafeguarding: boolean;
  };
  amenities: {
    notApplicable: boolean;
    selected: string[];
    other: string;
  };
  availability: {
    days: Record<string, DaySchedule>;
    sessionMinutes: number;
    bufferMinutes: number;
    advanceBookingDays: number;
    blockedDates: string[];
    leaves: LeaveRange[];
  };
  bio: {
    short: string;
    detailed: string;
    philosophy: string;
    quote: string;
  };
  payout: {
    deferred: boolean;
    bankName: string;
    accountHolder: string;
    accountLast4: string;
    ifsc: string;
    accountType: string;
    upiId: string;
  };
  documents: {
    governmentIdFileId: string;
    certifications: CertificationRecord[];
  };
  gallery: {
    images: GalleryImage[];
  };
  declarations: {
    accurateInfo: boolean;
    credentialOwnership: boolean;
    partnerTerms: boolean;
    verificationPolicy: boolean;
    noMedicalClaims: boolean;
  };
  credentialReviewPending?: boolean;
  publicSnapshot?: TrainerProfessionalData | null;
};

export function emptyDay(): DaySchedule {
  return { enabled: false, shifts: [{ start: "06:00", end: "10:00" }], breakStart: "", breakEnd: "" };
}

export function emptyTrainerProfile(seed?: { name?: string; phone?: string }): TrainerProfessionalData {
  const days: Record<string, DaySchedule> = {};
  for (const day of WEEK_DAYS) days[day] = emptyDay();
  return {
    schemaVersion: 1,
    identity: {
      fullName: seed?.name?.trim() || "",
      designation: "",
      customDesignation: "",
      phone: seed?.phone || "",
      whatsapp: "",
      experienceYears: 0,
      certificationRegistrationId: "",
      photoFileId: "",
    },
    location: {
      studioName: "",
      address: "",
      country: "India",
      state: "",
      city: "",
      locality: "",
      pinCode: "",
      landmark: "",
      mapsUrl: "",
    },
    categories: { primary: "", customPrimary: "", additional: [], expertise: "" },
    audience: { groups: [], customAudience: "", delivery: [], minorSafeguarding: false },
    amenities: { notApplicable: false, selected: [], other: "" },
    availability: {
      days,
      sessionMinutes: 60,
      bufferMinutes: 10,
      advanceBookingDays: 14,
      blockedDates: [],
      leaves: [],
    },
    bio: { short: "", detailed: "", philosophy: "", quote: "" },
    payout: {
      deferred: true,
      bankName: "",
      accountHolder: "",
      accountLast4: "",
      ifsc: "",
      accountType: "",
      upiId: "",
    },
    documents: { governmentIdFileId: "", certifications: [] },
    gallery: { images: [] },
    declarations: {
      accurateInfo: false,
      credentialOwnership: false,
      partnerTerms: false,
      verificationPolicy: false,
      noMedicalClaims: false,
    },
  };
}

export function needsStudio(data: TrainerProfessionalData) {
  return data.audience.delivery.some((mode) => STUDIO_DELIVERY.has(mode));
}

export function onlineOnly(data: TrainerProfessionalData) {
  return data.audience.delivery.length > 0 && data.audience.delivery.every((mode) => ONLINE_DELIVERY.has(mode));
}

export function derivedModes(data: TrainerProfessionalData) {
  const online = data.audience.delivery.some((mode) => ONLINE_DELIVERY.has(mode) || mode === "Hybrid Coaching");
  const studio = needsStudio(data);
  if (online && studio) return "BOTH";
  if (studio) return "IN_PERSON";
  if (online) return "ONLINE";
  return "BOTH";
}

export function designationLabel(data: TrainerProfessionalData) {
  if (data.identity.designation === "Other") return data.identity.customDesignation.trim();
  return data.identity.designation;
}

export function primaryCategory(data: TrainerProfessionalData) {
  if (data.categories.primary === "Other") return data.categories.customPrimary.trim();
  return data.categories.primary;
}

export function sanitizeText(value: string, max: number) {
  return value.replace(/<[^>]*>/g, "").replace(/\u0000/g, "").trim().slice(0, max);
}

export function isPersonName(value: string) {
  return /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,79}$/u.test(value.trim());
}

export function isPhone(value: string) {
  const compact = value.replace(/[\s()-]/g, "");
  if (!/^\+?[0-9]{8,15}$/.test(compact)) return false;
  if (compact.startsWith("+91")) return /^[6-9][0-9]{9}$/.test(compact.slice(3));
  if (compact.startsWith("91") && compact.length > 10) return /^[6-9][0-9]{9}$/.test(compact.slice(2));
  if (/^[0-9]{10}$/.test(compact)) return /^[6-9][0-9]{9}$/.test(compact);
  return true;
}

export function isUpi(value: string) {
  return /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(value.trim());
}

export function isIfsc(value: string) {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.trim().toUpperCase());
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function minutes(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function parseClock(value: string) {
  return minutes(value);
}

function shiftsOverlap(shifts: ShiftWindow[]) {
  const ranges = shifts
    .map((shift) => ({ start: minutes(shift.start), end: minutes(shift.end) }))
    .filter((range): range is { start: number; end: number } => range.start !== null && range.end !== null)
    .sort((a, b) => a.start - b.start);
  for (let i = 1; i < ranges.length; i += 1) {
    if (ranges[i].start < ranges[i - 1].end) return true;
  }
  return false;
}

export type ProfileAssessment = {
  percent: number;
  missing: string[];
  sectionStatus: Record<string, "complete" | "incomplete" | "not_applicable">;
  readyToSubmit: boolean;
};

export function assessTrainerProfile(input: unknown): ProfileAssessment {
  const data = mergeTrainerProfile(input);
  const missing: string[] = [];
  const sectionStatus: ProfileAssessment["sectionStatus"] = {};

  if (!isPersonName(data.identity.fullName)) missing.push("Full name");
  if (!data.identity.designation) missing.push("Primary designation");
  if (data.identity.designation === "Other" && data.identity.customDesignation.trim().length < 2) missing.push("Custom designation");
  if (!isPhone(data.identity.phone)) missing.push("Official phone number");
  if (data.identity.whatsapp && !isPhone(data.identity.whatsapp)) missing.push("WhatsApp number");
  if (!Number.isInteger(data.identity.experienceYears) || data.identity.experienceYears < 0 || data.identity.experienceYears > 60) {
    missing.push("Years of experience");
  }
  if (!data.identity.photoFileId) missing.push("Profile photograph");
  sectionStatus.identity = ["Full name", "Primary designation", "Custom designation", "Official phone number", "WhatsApp number", "Years of experience", "Profile photograph"].some((item) => missing.includes(item))
    ? "incomplete"
    : "complete";

  const studio = needsStudio(data);
  if (!data.audience.delivery.length) {
    missing.push("Coaching delivery mode");
  }
  if (studio) {
    if (data.location.studioName.trim().length < 2) missing.push("Studio or gym name");
    if (data.location.address.trim().length < 8) missing.push("Studio address");
    if (!data.location.country) missing.push("Country");
    if (!data.location.state) missing.push("State");
    if (!data.location.city) missing.push("City");
    if (!validatePincodeForCountry(data.location.country || "India", data.location.pinCode)) missing.push("PIN code");
    if (data.location.mapsUrl && !isHttpUrl(data.location.mapsUrl)) missing.push("Maps link");
  }
  sectionStatus.location = !studio
    ? "not_applicable"
    : ["Studio or gym name", "Studio address", "Country", "State", "City", "PIN code", "Maps link"].some((item) => missing.includes(item))
      ? "incomplete"
      : "complete";

  if (!primaryCategory(data)) missing.push("Primary specialization");
  const allCategories = [primaryCategory(data), ...data.categories.additional].filter(Boolean);
  if (new Set(allCategories).size !== allCategories.length) missing.push("Duplicate specializations");
  sectionStatus.categories = missing.includes("Primary specialization") || missing.includes("Duplicate specializations") ? "incomplete" : "complete";

  if (!data.audience.groups.length) missing.push("Target audience");
  if (data.audience.groups.includes("Kids / Teens") && !data.audience.minorSafeguarding) missing.push("Minor safeguarding acknowledgement");
  if (data.audience.groups.includes("Other") && data.audience.customAudience.trim().length < 2) missing.push("Custom audience");
  sectionStatus.audience = ["Coaching delivery mode", "Target audience", "Minor safeguarding acknowledgement", "Custom audience"].some((item) => missing.includes(item))
    ? "incomplete"
    : "complete";

  if (onlineOnly(data)) {
    sectionStatus.amenities = data.amenities.notApplicable || data.amenities.selected.length > 0 ? "complete" : "incomplete";
    if (sectionStatus.amenities === "incomplete") missing.push("Amenities acknowledgement");
  } else if (!studio && !data.audience.delivery.length) {
    sectionStatus.amenities = "incomplete";
  } else {
    sectionStatus.amenities = "complete";
  }

  const enabledDays = WEEK_DAYS.filter((day) => data.availability.days[day]?.enabled);
  if (!enabledDays.length) missing.push("At least one working day");
  if (data.availability.sessionMinutes < 15 || data.availability.sessionMinutes > 180) missing.push("Session duration");
  if (data.availability.bufferMinutes < 0 || data.availability.bufferMinutes > 60) missing.push("Buffer time");
  if (data.availability.advanceBookingDays < 1 || data.availability.advanceBookingDays > 180) missing.push("Advance booking window");
  for (const day of enabledDays) {
    const schedule = data.availability.days[day];
    if (!schedule.shifts.length) missing.push(`${day} shift`);
    for (const shift of schedule.shifts) {
      const start = minutes(shift.start);
      const end = minutes(shift.end);
      if (start === null || end === null || end <= start) missing.push(`${day} working hours`);
    }
    if (shiftsOverlap(schedule.shifts)) missing.push(`${day} overlapping shifts`);
    if (schedule.breakStart || schedule.breakEnd) {
      const breakStart = minutes(schedule.breakStart);
      const breakEnd = minutes(schedule.breakEnd);
      const windows = schedule.shifts
        .map((shift) => ({ start: minutes(shift.start), end: minutes(shift.end) }))
        .filter((range): range is { start: number; end: number } => range.start !== null && range.end !== null);
      const inside = windows.some((window) => breakStart !== null && breakEnd !== null && breakEnd > breakStart && breakStart >= window.start && breakEnd <= window.end);
      if (!inside) missing.push(`${day} break`);
    }
  }
  for (const leave of data.availability.leaves) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(leave.from) || !/^\d{4}-\d{2}-\d{2}$/.test(leave.to) || leave.to < leave.from) {
      missing.push("Leave dates");
    }
  }
  for (const blocked of data.availability.blockedDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(blocked)) missing.push("Blocked dates");
  }
  sectionStatus.availability = missing.some((item) => /working|shift|Session duration|Buffer|Advance|Leave|Blocked|break/i.test(item))
    ? "incomplete"
    : "complete";

  if (data.bio.short.trim().length < 40 || data.bio.short.trim().length > 280) missing.push("Short professional bio");
  if (data.bio.detailed.trim().length < 80 || data.bio.detailed.trim().length > 4000) missing.push("Detailed biography");
  if (data.bio.philosophy.trim().length < 20 || data.bio.philosophy.trim().length > 2000) missing.push("Training philosophy");
  if (data.bio.quote.trim().length > 180) missing.push("Motivational quote");
  sectionStatus.bio = ["Short professional bio", "Detailed biography", "Training philosophy", "Motivational quote"].some((item) => missing.includes(item))
    ? "incomplete"
    : "complete";

  if (!data.payout.deferred) {
    if (data.payout.bankName.trim().length < 2) missing.push("Bank name");
    if (data.payout.accountHolder.trim().length < 2) missing.push("Account holder");
    if (!/^\d{4}$/.test(data.payout.accountLast4)) missing.push("Account last four digits");
    if (!isIfsc(data.payout.ifsc)) missing.push("IFSC code");
    if (!["SAVINGS", "CURRENT"].includes(data.payout.accountType)) missing.push("Account type");
  }
  if (data.payout.upiId && !isUpi(data.payout.upiId)) missing.push("UPI ID");
  sectionStatus.payout = ["Bank name", "Account holder", "Account last four digits", "IFSC code", "Account type", "UPI ID"].some((item) => missing.includes(item))
    ? "incomplete"
    : "complete";

  if (!data.documents.governmentIdFileId) missing.push("Government identity document");
  if (!data.documents.certifications.length) missing.push("At least one certification");
  for (const cert of data.documents.certifications) {
    if (cert.name.trim().length < 2 || cert.organization.trim().length < 2 || !cert.fileId) missing.push("Certification details");
    if (cert.expiryDate && cert.issueDate && cert.expiryDate < cert.issueDate) missing.push("Certification dates");
  }
  sectionStatus.documents = ["Government identity document", "At least one certification", "Certification details", "Certification dates"].some((item) => missing.includes(item))
    ? "incomplete"
    : "complete";

  if (studio) {
    const published = data.gallery.images.filter((image) => image.authorized && image.fileId);
    if (!published.length) missing.push("Authorized studio image");
    sectionStatus.gallery = missing.includes("Authorized studio image") ? "incomplete" : "complete";
  } else {
    sectionStatus.gallery = "not_applicable";
  }

  const declarationsOk =
    data.declarations.accurateInfo &&
    data.declarations.credentialOwnership &&
    data.declarations.partnerTerms &&
    data.declarations.verificationPolicy &&
    data.declarations.noMedicalClaims;
  if (!declarationsOk) missing.push("Required declarations");

  const uniqueMissing = [...new Set(missing)];
  const sectionEntries = Object.values(sectionStatus);
  const applicable = sectionEntries.filter((status) => status !== "not_applicable").length + 1;
  const failed = sectionEntries.filter((status) => status === "incomplete").length + (declarationsOk ? 0 : 1);
  const passed = Math.max(0, applicable - failed);
  return {
    percent: Math.round((passed / applicable) * 100),
    missing: uniqueMissing,
    sectionStatus,
    readyToSubmit: uniqueMissing.length === 0,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function mergeTrainerProfile(input: unknown, seed?: { name?: string; phone?: string }): TrainerProfessionalData {
  const base = emptyTrainerProfile(seed);
  const raw = asRecord(input);
  const identity = asRecord(raw.identity);
  const location = asRecord(raw.location);
  const categories = asRecord(raw.categories);
  const audience = asRecord(raw.audience);
  const amenities = asRecord(raw.amenities);
  const availability = asRecord(raw.availability);
  const bio = asRecord(raw.bio);
  const payout = asRecord(raw.payout);
  const documents = asRecord(raw.documents);
  const gallery = asRecord(raw.gallery);
  const declarations = asRecord(raw.declarations);
  const days = asRecord(availability.days);

  base.identity = {
    fullName: sanitizeText(String(identity.fullName ?? base.identity.fullName), 80),
    designation: String(identity.designation ?? ""),
    customDesignation: sanitizeText(String(identity.customDesignation ?? ""), 80),
    phone: sanitizeText(String(identity.phone ?? base.identity.phone), 20),
    whatsapp: sanitizeText(String(identity.whatsapp ?? ""), 20),
    experienceYears: Number(identity.experienceYears ?? 0),
    certificationRegistrationId: sanitizeText(String(identity.certificationRegistrationId ?? ""), 80),
    photoFileId: sanitizeText(String(identity.photoFileId ?? ""), 80),
  };
  base.location = {
    studioName: sanitizeText(String(location.studioName ?? ""), 120),
    address: sanitizeText(String(location.address ?? ""), 300),
    country: sanitizeText(String(location.country ?? "India"), 80),
    state: sanitizeText(String(location.state ?? ""), 80),
    city: sanitizeText(String(location.city ?? ""), 80),
    locality: sanitizeText(String(location.locality ?? ""), 80),
    pinCode: sanitizeText(String(location.pinCode ?? ""), 12),
    landmark: sanitizeText(String(location.landmark ?? ""), 120),
    mapsUrl: sanitizeText(String(location.mapsUrl ?? ""), 300),
  };
  const additional = Array.isArray(categories.additional) ? categories.additional.map((item) => sanitizeText(String(item), 80)).filter(Boolean) : [];
  base.categories = {
    primary: sanitizeText(String(categories.primary ?? ""), 80),
    customPrimary: sanitizeText(String(categories.customPrimary ?? ""), 80),
    additional: [...new Set(additional)],
    expertise: sanitizeText(String(categories.expertise ?? ""), 500),
  };
  base.audience = {
    groups: Array.isArray(audience.groups) ? [...new Set(audience.groups.map((item) => sanitizeText(String(item), 40)))] : [],
    customAudience: sanitizeText(String(audience.customAudience ?? ""), 80),
    delivery: Array.isArray(audience.delivery) ? [...new Set(audience.delivery.map((item) => sanitizeText(String(item), 40)))] : [],
    minorSafeguarding: Boolean(audience.minorSafeguarding),
  };
  base.amenities = {
    notApplicable: Boolean(amenities.notApplicable),
    selected: Array.isArray(amenities.selected) ? [...new Set(amenities.selected.map((item) => sanitizeText(String(item), 40)))] : [],
    other: sanitizeText(String(amenities.other ?? ""), 120),
  };
  for (const day of WEEK_DAYS) {
    const rawDay = asRecord(days[day]);
    const shifts = Array.isArray(rawDay.shifts)
      ? rawDay.shifts.slice(0, 3).map((shift) => {
          const row = asRecord(shift);
          return { start: sanitizeText(String(row.start ?? "06:00"), 5), end: sanitizeText(String(row.end ?? "10:00"), 5) };
        })
      : base.availability.days[day].shifts;
    base.availability.days[day] = {
      enabled: Boolean(rawDay.enabled),
      shifts: shifts.length ? shifts : [{ start: "06:00", end: "10:00" }],
      breakStart: sanitizeText(String(rawDay.breakStart ?? ""), 5),
      breakEnd: sanitizeText(String(rawDay.breakEnd ?? ""), 5),
    };
  }
  base.availability.sessionMinutes = Number(availability.sessionMinutes ?? 60);
  base.availability.bufferMinutes = Number(availability.bufferMinutes ?? 10);
  base.availability.advanceBookingDays = Number(availability.advanceBookingDays ?? 14);
  base.availability.blockedDates = Array.isArray(availability.blockedDates)
    ? [...new Set(availability.blockedDates.map((item) => sanitizeText(String(item), 10)))]
    : [];
  base.availability.leaves = Array.isArray(availability.leaves)
    ? availability.leaves.slice(0, 30).map((leave) => {
        const row = asRecord(leave);
        return {
          from: sanitizeText(String(row.from ?? ""), 10),
          to: sanitizeText(String(row.to ?? ""), 10),
          reason: sanitizeText(String(row.reason ?? ""), 160),
        };
      })
    : [];
  base.bio = {
    short: sanitizeText(String(bio.short ?? ""), 280),
    detailed: sanitizeText(String(bio.detailed ?? ""), 4000),
    philosophy: sanitizeText(String(bio.philosophy ?? ""), 2000),
    quote: sanitizeText(String(bio.quote ?? ""), 180),
  };
  base.payout = {
    deferred: payout.deferred !== false,
    bankName: sanitizeText(String(payout.bankName ?? ""), 80),
    accountHolder: sanitizeText(String(payout.accountHolder ?? ""), 80),
    accountLast4: sanitizeText(String(payout.accountLast4 ?? ""), 4),
    ifsc: sanitizeText(String(payout.ifsc ?? ""), 11).toUpperCase(),
    accountType: sanitizeText(String(payout.accountType ?? ""), 20),
    upiId: sanitizeText(String(payout.upiId ?? ""), 80),
  };
  const certs = Array.isArray(documents.certifications) ? documents.certifications.slice(0, 10) : [];
  base.documents = {
    governmentIdFileId: sanitizeText(String(documents.governmentIdFileId ?? ""), 80),
    certifications: certs.map((cert, index) => {
      const row = asRecord(cert);
      return {
        id: sanitizeText(String(row.id ?? `cert-${index + 1}`), 40),
        name: sanitizeText(String(row.name ?? ""), 120),
        organization: sanitizeText(String(row.organization ?? ""), 120),
        registrationId: sanitizeText(String(row.registrationId ?? ""), 80),
        issueDate: sanitizeText(String(row.issueDate ?? ""), 10),
        expiryDate: sanitizeText(String(row.expiryDate ?? ""), 10),
        fileId: sanitizeText(String(row.fileId ?? ""), 80),
      };
    }),
  };
  const images = Array.isArray(gallery.images) ? gallery.images.slice(0, 12) : [];
  base.gallery = {
    images: images.map((image, index) => {
      const row = asRecord(image);
      return {
        fileId: sanitizeText(String(row.fileId ?? ""), 80),
        caption: sanitizeText(String(row.caption ?? ""), 120),
        sort: index,
        cover: Boolean(row.cover),
        authorized: Boolean(row.authorized),
      };
    }),
  };
  base.declarations = {
    accurateInfo: Boolean(declarations.accurateInfo),
    credentialOwnership: Boolean(declarations.credentialOwnership),
    partnerTerms: Boolean(declarations.partnerTerms),
    verificationPolicy: Boolean(declarations.verificationPolicy),
    noMedicalClaims: Boolean(declarations.noMedicalClaims),
  };
  base.credentialReviewPending = Boolean(raw.credentialReviewPending);
  if (raw.publicSnapshot && typeof raw.publicSnapshot === "object") {
    base.publicSnapshot = raw.publicSnapshot as TrainerProfessionalData;
  }
  return base;
}

export function scrubIncomingPayout(raw: unknown, current: TrainerProfessionalData["payout"]) {
  const row = asRecord(asRecord(raw).payout);
  const accountNumber = String(row.accountNumber ?? "");
  const confirm = String(row.confirmAccountNumber ?? "");
  const next = { ...current };
  if (accountNumber || confirm) {
    if (!/^\d{9,18}$/.test(accountNumber) || accountNumber !== confirm) {
      return { payout: next, error: "Account number and confirmation must match and contain 9 to 18 digits. The full number is not stored." };
    }
    next.accountLast4 = accountNumber.slice(-4);
  }
  return { payout: next, error: null as string | null };
}

export function publicTrainerView(data: TrainerProfessionalData) {
  const source = data.publicSnapshot ? mergeTrainerProfile(data.publicSnapshot) : data;
  const authorizedGallery = source.gallery.images.filter((image) => image.authorized);
  const coverImage = authorizedGallery.find((image) => image.cover);
  return {
    fullName: source.identity.fullName,
    designation: designationLabel(source),
    experienceYears: source.identity.experienceYears,
    photoFileId: source.identity.photoFileId,
    coverFileId: coverImage?.fileId ?? null,
    location: needsStudio(source)
      ? {
          studioName: source.location.studioName,
          address: source.location.address,
          city: source.location.city,
          state: source.location.state,
          locality: source.location.locality,
          landmark: source.location.landmark,
          mapsUrl: source.location.mapsUrl,
        }
      : null,
    categories: [primaryCategory(source), ...source.categories.additional].filter(Boolean),
    expertise: source.categories.expertise,
    audience: source.audience.groups,
    delivery: source.audience.delivery,
    amenities: source.amenities.notApplicable ? [] : source.amenities.selected,
    availability: source.availability,
    bio: source.bio,
    certifications: source.documents.certifications.map((cert) => ({
      name: cert.name,
      organization: cert.organization,
      registrationId: cert.registrationId,
    })),
    gallery: authorizedGallery,
  };
}

export function istDateTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:30`);
}

export function isBlockedDate(data: TrainerProfessionalData, isoDate: string) {
  if (data.availability.blockedDates.includes(isoDate)) return true;
  return data.availability.leaves.some((leave) => leave.from && leave.to && isoDate >= leave.from && isoDate <= leave.to);
}

export function weekdayName(date: Date) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Asia/Kolkata" }).format(date);
}

export function istDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function istMinutes(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value || 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value || 0);
  return hour * 60 + minute;
}
