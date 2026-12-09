export const GLOW_POLICY_VERSION = "glow-partner-terms-2026-12";

export function normalizeImageIds(imageFileIds: unknown, imageFileId?: string | null): string[] {
  const fromArray = Array.isArray(imageFileIds)
    ? imageFileIds.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  const merged = [...fromArray, ...(imageFileId ? [imageFileId] : [])];
  return Array.from(new Set(merged));
}

export const GLOW_CATEGORIES = [
  "Hair Styling",
  "Haircuts",
  "Hair Colouring",
  "Hair Spa",
  "Makeup",
  "Bridal Makeup",
  "Skin Care",
  "Non-invasive Facials",
  "Nail Care",
  "Manicure",
  "Pedicure",
  "Threading",
  "Waxing",
  "Eyebrow Styling",
  "Beauty Grooming",
  "Non-medical Spa & Relaxation",
  "Other approved beauty services",
] as const;

export const GLOW_LANGUAGES = [
  "Assamese", "Bengali", "English", "Gujarati", "Hindi", "Kannada", "Kashmiri",
  "Konkani", "Malayalam", "Marathi", "Nepali", "Odia", "Punjabi", "Tamil",
  "Telugu", "Urdu",
];

export const GLOW_AMENITIES = [
  "Air conditioning",
  "Waiting area",
  "Parking",
  "Accessible entrance",
  "Private treatment rooms",
  "Washroom",
  "Hygiene and sanitation facilities",
] as const;

export const GLOW_PAYMENTS = ["Cash", "UPI", "Card", "Net banking"] as const;

export const GLOW_MODES = [
  { id: "IN_SALON", label: "In-salon service" },
  { id: "AT_HOME", label: "At-home service" },
] as const;

export type GlowProviderType = "SALON" | "INDEPENDENT";

export type GlowShift = { open: number; close: number };
export type GlowBreak = { start: number; end: number };
export type GlowDayHours = {
  day: number;
  enabled: boolean;
  shifts: GlowShift[];
  breaks: GlowBreak[];
};

export type GlowQualification = { title: string; institution: string; year: string };
export type GlowDocumentRef = { kind: string; fileId: string; fileName: string; sizeBytes?: number };

export type GlowProfileData = {
  identity: {
    providerType: GlowProviderType;
    businessName: string;
    ownerName: string;
    designation: string;
    whatsapp: string;
    website: string;
    yearEstablished: string;
    registrationDetails: string;
    instagram: string;
    facebook: string;
  };
  credentials: {
    primary: string;
    additional: string[];
    experienceYears: string;
    qualifications: GlowQualification[];
    certifications: GlowQualification[];
    training: string;
    languages: string[];
  };
  location: {
    studioName: string;
    premises: string;
    street: string;
    landmark: string;
    country: string;
    state: string;
    district: string;
    city: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    mapAddress: string;
    serviceLocations: string;
  };
  specializations: string[];
  customSpecialization: string;
  preferences: {
    womenOnly: boolean;
    clientGroups: string[];
    modes: string[];
    appointmentOnly: boolean;
    walkIn: boolean;
    bridal: boolean;
    amenities: string[];
    payments: string[];
  };
  hours: {
    days: GlowDayHours[];
    interval: number;
    buffer: number;
    noticeHours: number;
    autoConfirm: boolean;
  };
  about: {
    about: string;
    philosophy: string;
    approach: string;
    highlights: string;
    hygiene: string;
    achievements: string;
    extra: string;
  };
  payout: {
    holder: string;
    accountType: string;
    bank: string;
    branch: string;
    ifsc: string;
    accountMasked: string;
    upi: string;
  };
  documents: GlowDocumentRef[];
  declarations: {
    accuracy: boolean;
    authorization: boolean;
    terms: boolean;
    hygiene: boolean;
    privacy: boolean;
    policyVersion: string;
    acceptedAt: string | null;
  };
};

export const GLOW_SECTIONS = [
  { id: "identity", label: "Business / Personal Identity", description: "How members and administrators identify your studio." },
  { id: "credentials", label: "Credentials & Experience", description: "Qualifications, certifications, and languages." },
  { id: "location", label: "Salon / Service Location", description: "Where appointments take place." },
  { id: "specializations", label: "Specializations & Services", description: "Approved non-medical beauty categories." },
  { id: "preferences", label: "Client Preferences & Amenities", description: "Who you serve and what the studio offers." },
  { id: "hours", label: "Working Hours & Availability", description: "Weekly shifts, buffers, and booking rules." },
  { id: "about", label: "About & Portfolio", description: "The story members read on your public profile." },
  { id: "payout", label: "Payout Information", description: "Settlement details. Bank payout is not activated from this form." },
  { id: "documents", label: "Verification Documents & Gallery", description: "Private credentials stay private. Gallery images are public after approval." },
  { id: "declarations", label: "Declarations & Final Review", description: "Each acknowledgement is recorded separately." },
] as const;

export type GlowSectionId = (typeof GLOW_SECTIONS)[number]["id"];

const NAME_RE = /^[\p{L}\s.'-]+$/u;
const PHONE_RE = /^[6-9]\d{9}$/;
const PIN_RE = /^\d{6}$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/;

export function emptyGlowDays(): GlowDayHours[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    enabled: day >= 1 && day <= 6,
    shifts: day >= 1 && day <= 6 ? [{ open: 10 * 60, close: 19 * 60 }] : [],
    breaks: day >= 1 && day <= 6 ? [{ start: 14 * 60, end: 14 * 60 + 30 }] : [],
  }));
}

export function emptyGlowProfile(seed?: { name?: string; phone?: string; providerType?: GlowProviderType }): GlowProfileData {
  return {
    identity: {
      providerType: seed?.providerType || "SALON",
      businessName: "",
      ownerName: seed?.name || "",
      designation: seed?.providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner",
      whatsapp: "",
      website: "",
      yearEstablished: "",
      registrationDetails: "",
      instagram: "",
      facebook: "",
    },
    credentials: {
      primary: "",
      additional: [],
      experienceYears: "",
      qualifications: [{ title: "", institution: "", year: "" }],
      certifications: [{ title: "", institution: "", year: "" }],
      training: "",
      languages: ["English"],
    },
    location: {
      studioName: "",
      premises: "",
      street: "",
      landmark: "",
      country: "India",
      state: "",
      district: "",
      city: "",
      pincode: "",
      latitude: null,
      longitude: null,
      mapAddress: "",
      serviceLocations: "",
    },
    specializations: [],
    customSpecialization: "",
    preferences: {
      womenOnly: true,
      clientGroups: ["Adult women"],
      modes: ["IN_SALON"],
      appointmentOnly: true,
      walkIn: false,
      bridal: false,
      amenities: [],
      payments: ["UPI"],
    },
    hours: {
      days: emptyGlowDays(),
      interval: 15,
      buffer: 10,
      noticeHours: 2,
      autoConfirm: false,
    },
    about: {
      about: "",
      philosophy: "",
      approach: "",
      highlights: "",
      hygiene: "",
      achievements: "",
      extra: "",
    },
    payout: {
      holder: "",
      accountType: "Savings",
      bank: "",
      branch: "",
      ifsc: "",
      accountMasked: "",
      upi: "",
    },
    documents: [],
    declarations: {
      accuracy: false,
      authorization: false,
      terms: false,
      hygiene: false,
      privacy: false,
      policyVersion: GLOW_POLICY_VERSION,
      acceptedAt: null,
    },
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function str(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function bool(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export function mergeGlowProfile(raw: unknown, seed?: { name?: string; phone?: string }): GlowProfileData {
  const base = emptyGlowProfile(seed);
  const data = asRecord(raw);
  const identity = asRecord(data.identity);
  const credentials = asRecord(data.credentials);
  const location = asRecord(data.location);
  const preferences = asRecord(data.preferences);
  const hours = asRecord(data.hours);
  const about = asRecord(data.about);
  const payout = asRecord(data.payout);
  const declarations = asRecord(data.declarations);
  const providerType: GlowProviderType = identity.providerType === "INDEPENDENT" ? "INDEPENDENT" : "SALON";
  return {
    ...base,
    identity: {
      ...base.identity,
      providerType,
      businessName: str(identity.businessName, base.identity.businessName),
      ownerName: str(identity.ownerName, seed?.name || ""),
      designation: str(identity.designation, providerType === "INDEPENDENT" ? "Independent Stylist" : "Salon Owner"),
      whatsapp: str(identity.whatsapp),
      website: str(identity.website),
      yearEstablished: str(identity.yearEstablished),
      registrationDetails: str(identity.registrationDetails),
      instagram: str(identity.instagram),
      facebook: str(identity.facebook),
    },
    credentials: {
      primary: str(credentials.primary),
      additional: Array.isArray(credentials.additional) ? credentials.additional.filter((item): item is string => typeof item === "string") : [],
      experienceYears: str(credentials.experienceYears),
      qualifications: Array.isArray(credentials.qualifications) && credentials.qualifications.length
        ? credentials.qualifications.map((item) => {
            const row = asRecord(item);
            return { title: str(row.title), institution: str(row.institution), year: str(row.year) };
          })
        : base.credentials.qualifications,
      certifications: Array.isArray(credentials.certifications) && credentials.certifications.length
        ? credentials.certifications.map((item) => {
            const row = asRecord(item);
            return { title: str(row.title), institution: str(row.institution), year: str(row.year) };
          })
        : base.credentials.certifications,
      training: str(credentials.training),
      languages: Array.isArray(credentials.languages) ? credentials.languages.filter((item): item is string => typeof item === "string") : base.credentials.languages,
    },
    location: {
      ...base.location,
      studioName: str(location.studioName),
      premises: str(location.premises),
      street: str(location.street),
      landmark: str(location.landmark),
      country: str(location.country, "India"),
      state: str(location.state),
      district: str(location.district),
      city: str(location.city),
      pincode: str(location.pincode),
      latitude: typeof location.latitude === "number" ? location.latitude : null,
      longitude: typeof location.longitude === "number" ? location.longitude : null,
      mapAddress: str(location.mapAddress),
      serviceLocations: str(location.serviceLocations),
    },
    specializations: Array.isArray(data.specializations) ? data.specializations.filter((item): item is string => typeof item === "string") : [],
    customSpecialization: str(data.customSpecialization),
    preferences: {
      womenOnly: bool(preferences.womenOnly, true),
      clientGroups: Array.isArray(preferences.clientGroups) ? preferences.clientGroups.filter((item): item is string => typeof item === "string") : base.preferences.clientGroups,
      modes: Array.isArray(preferences.modes) ? preferences.modes.filter((item): item is string => typeof item === "string") : base.preferences.modes,
      appointmentOnly: bool(preferences.appointmentOnly, true),
      walkIn: bool(preferences.walkIn, false),
      bridal: bool(preferences.bridal, false),
      amenities: Array.isArray(preferences.amenities) ? preferences.amenities.filter((item): item is string => typeof item === "string") : [],
      payments: Array.isArray(preferences.payments) ? preferences.payments.filter((item): item is string => typeof item === "string") : [],
    },
    hours: {
      days: Array.isArray(hours.days) && hours.days.length === 7
        ? hours.days.map((item, index) => {
            const row = asRecord(item);
            const shifts = Array.isArray(row.shifts)
              ? row.shifts.map((shift) => {
                  const s = asRecord(shift);
                  return { open: Number(s.open) || 0, close: Number(s.close) || 0 };
                })
              : emptyGlowDays()[index].shifts;
            const breaks = Array.isArray(row.breaks)
              ? row.breaks.map((brk) => {
                  const b = asRecord(brk);
                  return { start: Number(b.start) || 0, end: Number(b.end) || 0 };
                })
              : [];
            return { day: index, enabled: bool(row.enabled, index >= 1 && index <= 6), shifts, breaks };
          })
        : base.hours.days,
      interval: Number(hours.interval) || 15,
      buffer: Number.isFinite(Number(hours.buffer)) ? Number(hours.buffer) : 10,
      noticeHours: Number.isFinite(Number(hours.noticeHours)) ? Number(hours.noticeHours) : 2,
      autoConfirm: bool(hours.autoConfirm, false),
    },
    about: {
      about: str(about.about),
      philosophy: str(about.philosophy),
      approach: str(about.approach),
      highlights: str(about.highlights),
      hygiene: str(about.hygiene),
      achievements: str(about.achievements),
      extra: str(about.extra),
    },
    payout: {
      holder: str(payout.holder),
      accountType: str(payout.accountType, "Savings"),
      bank: str(payout.bank),
      branch: str(payout.branch),
      ifsc: str(payout.ifsc),
      accountMasked: str(payout.accountMasked),
      upi: str(payout.upi),
    },
    documents: Array.isArray(data.documents)
      ? data.documents.map((item) => {
          const row = asRecord(item);
          return { kind: str(row.kind), fileId: str(row.fileId), fileName: str(row.fileName), sizeBytes: typeof row.sizeBytes === "number" ? row.sizeBytes : undefined };
        }).filter((item) => item.fileId)
      : [],
    declarations: {
      accuracy: bool(declarations.accuracy),
      authorization: bool(declarations.authorization),
      terms: bool(declarations.terms),
      hygiene: bool(declarations.hygiene),
      privacy: bool(declarations.privacy),
      policyVersion: str(declarations.policyVersion, GLOW_POLICY_VERSION),
      acceptedAt: typeof declarations.acceptedAt === "string" ? declarations.acceptedAt : null,
    },
  };
}

export function maskAccountNumber(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `•••• ${digits.slice(-4)}`;
}

function yearOk(value: string, { allowEmpty = true } = {}) {
  if (!value.trim()) return allowEmpty;
  if (!/^\d{4}$/.test(value)) return false;
  const year = Number(value);
  const current = new Date().getFullYear();
  return year >= 1950 && year <= current;
}

export function validateGlowSection(profile: GlowProfileData, section: GlowSectionId): Record<string, string> {
  const errors: Record<string, string> = {};
  const independent = profile.identity.providerType === "INDEPENDENT";
  if (section === "identity") {
    if (!independent) {
      const name = profile.identity.businessName.trim();
      if (name.length < 2 || name.length > 120) errors.businessName = "Enter a salon or business name between 2 and 120 characters.";
    }
    const owner = profile.identity.ownerName.trim();
    if (!owner || !NAME_RE.test(owner) || owner.length > 80) errors.ownerName = "Enter a valid professional name using letters, spaces, apostrophes, or hyphens.";
    if (!profile.identity.designation.trim()) errors.designation = "Enter a professional designation.";
    if (profile.identity.whatsapp && !PHONE_RE.test(profile.identity.whatsapp)) errors.whatsapp = "WhatsApp number must be a 10-digit Indian mobile number.";
    if (profile.identity.website && !/^https?:\/\/.+/i.test(profile.identity.website)) errors.website = "Website must start with http:// or https://.";
    if (!independent && !yearOk(profile.identity.yearEstablished)) errors.yearEstablished = "Year established cannot be in the future.";
  }
  if (section === "credentials") {
    if (!profile.credentials.primary.trim()) errors.primary = "Choose a primary specialization.";
    const years = profile.credentials.experienceYears.trim();
    if (!/^\d{1,2}$/.test(years) || Number(years) > 60) errors.experienceYears = "Enter whole years of experience from 0 to 60.";
    const quals = profile.credentials.qualifications.filter((item) => item.title.trim());
    if (quals.length === 0) errors.qualifications = "Add at least one qualification.";
    if (quals.some((item) => !yearOk(item.year, { allowEmpty: false }))) errors.qualifications = "Qualification years must be a valid past or current year.";
    const certs = profile.credentials.certifications.filter((item) => item.title.trim());
    if (certs.some((item) => item.year && !yearOk(item.year, { allowEmpty: false }))) errors.certifications = "Certification years must be a valid past or current year.";
    if (profile.credentials.languages.length === 0) errors.languages = "Select at least one language.";
  }
  if (section === "location") {
    if (profile.location.street.trim().length < 5) errors.street = "Enter the street address.";
    if (!profile.location.city.trim()) errors.city = "City is required.";
    if (!profile.location.state.trim()) errors.state = "State is required.";
    if (!PIN_RE.test(profile.location.pincode)) errors.pincode = "PIN code must be exactly 6 digits.";
    if (profile.location.latitude == null || profile.location.longitude == null) errors.map = "Confirm a map location.";
  }
  if (section === "specializations") {
    const custom = profile.customSpecialization.trim();
    const selected = [...profile.specializations, ...(custom ? [custom] : [])];
    if (selected.length === 0) errors.specializations = "Select at least one beauty specialization.";
    if (custom && (custom.length < 2 || custom.length > 60)) errors.customSpecialization = "Custom specialization must be 2 to 60 characters.";
  }
  if (section === "preferences") {
    if (profile.preferences.modes.length === 0) errors.modes = "Select at least one service delivery mode.";
    if (profile.preferences.payments.length === 0) errors.payments = "Select at least one accepted payment method.";
  }
  if (section === "hours") {
    const enabled = profile.hours.days.filter((day) => day.enabled);
    if (enabled.length === 0) errors.hours = "Enable at least one working day.";
    for (const day of enabled) {
      if (day.shifts.length === 0) errors.hours = "Each open day needs at least one shift.";
      const sorted = [...day.shifts].sort((a, b) => a.open - b.open);
      for (let i = 0; i < sorted.length; i += 1) {
        if (sorted[i].close <= sorted[i].open) errors.hours = "Closing time must be later than opening time.";
        if (i > 0 && sorted[i].open < sorted[i - 1].close) errors.hours = "Working shifts cannot overlap.";
      }
      for (const brk of day.breaks) {
        if (brk.end <= brk.start) errors.hours = "Break end must be later than break start.";
        const inside = day.shifts.some((shift) => brk.start >= shift.open && brk.end <= shift.close);
        if (!inside) errors.hours = "Breaks must sit inside a working shift.";
      }
    }
    if (![5, 10, 15, 20, 30, 45, 60].includes(profile.hours.interval)) errors.interval = "Choose a supported scheduling interval.";
    if (profile.hours.buffer < 0 || profile.hours.buffer > 120) errors.buffer = "Booking buffer must be between 0 and 120 minutes.";
  }
  if (section === "about") {
    if (profile.about.about.trim().length < 40) errors.about = "About must be at least 40 characters.";
    if (profile.about.hygiene.trim().length < 20) errors.hygiene = "Describe hygiene and safety practices (at least 20 characters).";
  }
  if (section === "payout") {
    if (profile.payout.holder && !NAME_RE.test(profile.payout.holder.trim())) errors.holder = "Account holder name looks invalid.";
    if (profile.payout.ifsc && !IFSC_RE.test(profile.payout.ifsc.toUpperCase())) errors.ifsc = "Enter a valid IFSC code.";
    if (profile.payout.upi && !UPI_RE.test(profile.payout.upi)) errors.upi = "Enter a valid UPI ID.";
    if (!profile.payout.accountMasked && !profile.payout.upi) errors.accountMasked = "Add a masked account reference or a UPI ID. Full account numbers are not stored.";
  }
  if (section === "documents") {
    const kinds = new Set(profile.documents.map((item) => item.kind));
    if (!kinds.has("GOVERNMENT_ID")) errors.documents = "Upload a government identity proof.";
    if (!independent && !kinds.has("BUSINESS_REGISTRATION")) errors.documents = "Upload a business registration document for a salon.";
  }
  if (section === "declarations") {
    if (!profile.declarations.accuracy) errors.accuracy = "Confirm that the information is accurate.";
    if (!profile.declarations.authorization) errors.authorization = "Confirm you are authorized to share these credentials and images.";
    if (!profile.declarations.terms) errors.terms = "Accept the Glow Space partner terms.";
    if (!profile.declarations.hygiene) errors.hygieneAck = "Acknowledge hygiene and safety responsibilities.";
    if (!profile.declarations.privacy) errors.privacy = "Acknowledge customer privacy and confidentiality.";
  }
  return errors;
}

export function assessGlowProfile(profile: GlowProfileData) {
  const sections = GLOW_SECTIONS.map((section) => {
    const errors = validateGlowSection(profile, section.id);
    return { id: section.id, label: section.label, complete: Object.keys(errors).length === 0, missing: Object.values(errors) };
  });
  const complete = sections.filter((section) => section.complete).length;
  const missing = sections.flatMap((section) => section.missing);
  return {
    sections,
    complete,
    total: sections.length,
    percent: Math.round((complete / sections.length) * 100),
    readyToSubmit: missing.length === 0,
    missing,
  };
}

export function projectBookableHours(profile: GlowProfileData) {
  return profile.hours.days
    .filter((day) => day.enabled && day.shifts.length)
    .flatMap((day) => day.shifts.map((shift) => ({
      day: day.day,
      open: shift.open,
      close: shift.close,
      breaks: day.breaks,
      enabled: true,
    })));
}

export function publicSpecializations(profile: GlowProfileData) {
  const custom = profile.customSpecialization.trim();
  return [...new Set([...profile.specializations, ...(custom ? [custom] : []), profile.credentials.primary].filter(Boolean))];
}
