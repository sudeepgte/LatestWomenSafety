export const MARTIAL_DISCIPLINES = [
  "Karate",
  "Taekwondo",
  "Krav Maga",
  "Self-Defence",
  "Boxing",
  "Kickboxing",
  "Jiu-Jitsu",
  "Muay Thai",
  "Kung Fu",
  "MMA",
  "Judo",
  "Kalari / Indian Martial Arts",
  "Women-Only Self-Defence",
  "Other",
] as const;

export const CENTRE_TYPES = [
  "Independent Dojo",
  "Martial Arts Academy",
  "Self-Defence Centre",
  "Training Institute",
  "Other",
] as const;

export const AGE_GROUPS = [
  { id: "WOMEN_ALL", label: "Women Only — All Ages", minor: true },
  { id: "GIRLS_5_12", label: "Girls — 5 to 12 years", minor: true },
  { id: "TEEN_13_18", label: "Teen Girls — 13 to 18 years", minor: true },
  { id: "ADULT_WOMEN", label: "Adult Women — 18 years and above", minor: false },
] as const;

export const AMENITIES = [
  "Training Mats",
  "Safety Equipment",
  "Changing Rooms",
  "Washrooms",
  "Drinking Water",
  "First Aid Equipment",
  "Separate Women Training Area",
  "Air Conditioning",
  "Parking",
  "CCTV in common areas",
  "Lockers",
  "Other",
] as const;

export const OFFERINGS = [
  "Beginner Martial Arts",
  "Advanced Training",
  "Women-Only Self-Defence",
  "Fitness Conditioning",
  "Technique Development",
  "Competition Preparation",
  "Belt Grading",
  "Group Training",
  "Personal Coaching",
] as const;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export const SKILL_LEVELS = [
  { id: "ALL_LEVELS", label: "All Levels" },
  { id: "BEGINNER", label: "Beginner" },
  { id: "INTERMEDIATE", label: "Intermediate" },
  { id: "ADVANCED", label: "Advanced / Black Belt" },
] as const;

export const TRAINING_MODES = [
  { id: "OFFLINE", label: "Offline — At Centre" },
  { id: "ONLINE", label: "Online — Live Virtual" },
] as const;

export const BATCH_STATUSES = ["ACTIVE", "UPCOMING", "FULL", "CLOSED"] as const;

export const DEFAULT_RANKS = ["White", "Yellow", "Orange", "Green", "Blue", "Purple", "Brown", "Red", "Black Belt 1st Dan"] as const;

export const RANK_BY_DISCIPLINE: Record<string, readonly string[]> = {
  Boxing: ["Novice", "Intermediate", "Advanced", "Competitive"],
  MMA: ["Novice", "Intermediate", "Advanced", "Competitive"],
  "Krav Maga": ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"],
  "Self-Defence": ["Foundation", "Practical", "Advanced"],
  "Women-Only Self-Defence": ["Foundation", "Practical", "Advanced"],
};

export const GRADING_CRITERIA = [
  "Technique",
  "Balance",
  "Coordination",
  "Movement",
  "Discipline",
  "Knowledge",
  "Control",
  "Fitness readiness",
  "Safe execution",
] as const;

export const PROMOTION_THRESHOLD = 60;
export const MIN_SESSION_MINUTES = 20;
export const MAX_CAPACITY = 200;

export type CentreProfileData = {
  disciplines: string[];
  customDiscipline: string;
  audience: string[];
  ageGroups: string[];
  amenities: string[];
  customAmenity: string;
  openDays: string[];
  openTime: string;
  closeTime: string;
  offerings: string[];
  galleryFileIds: string[];
  mapAddress: string;
  documents: { registrationProofFileId?: string; qualificationFileId?: string };
  declarations: { accuracy: boolean; credentials: boolean; terms: boolean; safety: boolean };
  payout: { status: "DEFERRED" | "CONFIGURED"; note: string };
};

export const emptyProfileData = (): CentreProfileData => ({
  disciplines: [],
  customDiscipline: "",
  audience: [],
  ageGroups: [],
  amenities: [],
  customAmenity: "",
  openDays: [],
  openTime: "06:00",
  closeTime: "21:00",
  offerings: [],
  galleryFileIds: [],
  mapAddress: "",
  documents: {},
  declarations: { accuracy: false, credentials: false, terms: false, safety: false },
  payout: { status: "DEFERRED", note: "Live bank payouts are not enabled. Payout configuration is deferred." },
});

export function asProfileData(value: unknown): CentreProfileData {
  const base = emptyProfileData();
  if (!value || typeof value !== "object") return base;
  const raw = value as Partial<CentreProfileData>;
  return {
    ...base,
    ...raw,
    disciplines: Array.isArray(raw.disciplines) ? raw.disciplines.filter((item) => typeof item === "string") : [],
    audience: Array.isArray(raw.audience) ? raw.audience.filter((item) => typeof item === "string") : [],
    ageGroups: Array.isArray(raw.ageGroups) ? raw.ageGroups.filter((item) => typeof item === "string") : [],
    amenities: Array.isArray(raw.amenities) ? raw.amenities.filter((item) => typeof item === "string") : [],
    openDays: Array.isArray(raw.openDays) ? raw.openDays.filter((item) => typeof item === "string") : [],
    offerings: Array.isArray(raw.offerings) ? raw.offerings.filter((item) => typeof item === "string") : [],
    galleryFileIds: Array.isArray(raw.galleryFileIds) ? raw.galleryFileIds.filter((item) => typeof item === "string") : [],
    documents: { ...base.documents, ...(raw.documents || {}) },
    declarations: { ...base.declarations, ...(raw.declarations || {}) },
    payout: { ...base.payout, ...(raw.payout || {}) },
    customDiscipline: raw.customDiscipline || "",
    customAmenity: raw.customAmenity || "",
    mapAddress: raw.mapAddress || "",
    openTime: raw.openTime || base.openTime,
    closeTime: raw.closeTime || base.closeTime,
  };
}

export function indianMobile(value: string): boolean {
  const digits = value.replace(/[\s-]/g, "");
  return /^(?:\+91)?[6-9]\d{9}$/.test(digits);
}

export function normalizeIndianMobile(value: string): string {
  const digits = value.replace(/[^\d+]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(digits)) return digits;
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  return digits;
}

export function parseClock(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatClock(minute: number): string {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function zonedToday(timeZone = "Asia/Kolkata", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function zonedMinutes(timeZone = "Asia/Kolkata", now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const hours = Number(parts.find((part) => part.type === "hour")?.value || "0");
  const minutes = Number(parts.find((part) => part.type === "minute")?.value || "0");
  return hours * 60 + minutes;
}

export function weekdayOf(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function ageOn(dateOfBirth: Date, today = zonedToday()): number {
  const dob = dateOfBirth.toISOString().slice(0, 10);
  let age = Number(today.slice(0, 4)) - Number(dob.slice(0, 4));
  if (today.slice(5) < dob.slice(5)) age -= 1;
  return age;
}

export function ranksFor(discipline: string): readonly string[] {
  return RANK_BY_DISCIPLINE[discipline] || DEFAULT_RANKS;
}

export function overallScore(scores: Record<string, number>): number {
  const values = Object.values(scores);
  if (values.length === 0) return 0;
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round((average / 10) * 100);
}

export function isMinorAgeGroup(ageGroup: string): boolean {
  return ageGroup === "GIRLS_5_12" || ageGroup === "TEEN_13_18";
}

export type CentreCompletionInput = {
  name: string;
  centreType: string;
  customCentreType?: string;
  ownerName: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  philosophy: string;
  methodology: string;
  yearStarted?: number | null;
  profile: CentreProfileData;
  hasDocument: boolean;
};

export function centreFieldErrors(input: CentreCompletionInput, year = new Date().getFullYear()): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2) errors.name = "Please enter the Centre name.";
  if (!input.centreType.trim()) errors.centreType = "Please select a centre type.";
  if (input.centreType === "Other" && (input.customCentreType || "").trim().length < 2) {
    errors.customCentreType = "Please specify the centre type.";
  }
  if (!input.ownerName.trim()) errors.ownerName = "Please enter the owner or head coach name.";
  if (!indianMobile(input.phone || "")) errors.phone = "Please enter a valid 10-digit mobile number.";
  if (input.address.trim().length < 5) errors.address = "Please enter the training venue address.";
  if (input.city.trim().length < 2) errors.city = "Please enter the city.";
  if (!/^\d{6}$/.test(input.pincode.trim())) errors.pincode = "Please enter a valid 6-digit pincode.";
  if (input.profile.disciplines.length === 0) errors.disciplines = "Please select at least one martial arts discipline.";
  if (input.profile.disciplines.includes("Other") && input.profile.customDiscipline.trim().length < 2) {
    errors.customDiscipline = "Please specify your custom martial arts discipline.";
  }
  if (input.profile.ageGroups.length === 0) errors.ageGroups = "Please select at least one target age group.";
  if (input.profile.openDays.length === 0) errors.openDays = "Please select at least one operating day.";
  const open = parseClock(input.profile.openTime);
  const close = parseClock(input.profile.closeTime);
  if (open === null) errors.openTime = "Please enter a valid opening time.";
  if (close === null) errors.closeTime = "Please enter a valid closing time.";
  if (open !== null && close !== null && close <= open) errors.closeTime = "Closing time must be later than opening time.";
  if (input.philosophy.trim().length < 20) errors.philosophy = "Please describe the centre in at least 20 characters.";
  if (input.methodology.trim().length < 10) errors.methodology = "Please describe the teaching methodology.";
  if (input.profile.offerings.length === 0) errors.offerings = "Please select at least one offering.";
  if (input.yearStarted && (input.yearStarted < 1950 || input.yearStarted > year)) {
    errors.yearStarted = `Year started must be between 1950 and ${year}.`;
  }
  if (!input.hasDocument) errors.registrationProof = "Please upload the required verification document.";
  const declarations = input.profile.declarations;
  if (!declarations.accuracy || !declarations.credentials || !declarations.terms || !declarations.safety) {
    errors.declarations = "Please confirm each declaration before submitting.";
  }
  return errors;
}

export function assessCentre(input: {
  name: string;
  centreType?: string | null;
  phone?: string | null;
  address: string;
  city: string;
  pincode?: string | null;
  philosophy: string;
  methodology: string;
  bio: string;
  profile: CentreProfileData;
  hasDocument: boolean;
  yearStarted?: number | null;
}): { percent: number; missing: string[]; ready: boolean } {
  const checks: Array<[string, boolean]> = [
    ["Centre name", input.name.trim().length >= 2],
    ["Centre type", Boolean(input.centreType)],
    ["Official phone", Boolean(input.phone && indianMobile(input.phone))],
    ["Address", input.address.trim().length >= 5],
    ["City", input.city.trim().length >= 2],
    ["Pincode", Boolean(input.pincode && /^\d{6}$/.test(input.pincode))],
    ["Disciplines", input.profile.disciplines.length > 0 && (!input.profile.disciplines.includes("Other") || input.profile.customDiscipline.trim().length >= 2)],
    ["Age groups", input.profile.ageGroups.length > 0],
    ["Operating days", input.profile.openDays.length > 0],
    ["Operating hours", (() => {
      const open = parseClock(input.profile.openTime);
      const close = parseClock(input.profile.closeTime);
      return open !== null && close !== null && close > open;
    })()],
    ["About the centre", input.philosophy.trim().length >= 20 || input.bio.trim().length >= 20],
    ["Teaching methodology", input.methodology.trim().length >= 10],
    ["Offerings", input.profile.offerings.length > 0],
    ["Verification document", input.hasDocument],
    ["Declarations", Boolean(input.profile.declarations.accuracy && input.profile.declarations.credentials && input.profile.declarations.terms && input.profile.declarations.safety)],
  ];
  if (input.yearStarted && (input.yearStarted < 1950 || input.yearStarted > new Date().getFullYear())) {
    checks.push(["Year started", false]);
  }
  const done = checks.filter(([, ok]) => ok).length;
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  return { percent: Math.round((done / checks.length) * 100), missing, ready: missing.length === 0 };
}

export function heldEnrollmentWhere() {
  return {
    OR: [
      { status: { in: ["CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
      { applicationStatus: "APPROVED", status: "PENDING_PAYMENT" as const },
    ],
  };
}

export function labelAgeGroup(id: string): string {
  return AGE_GROUPS.find((item) => item.id === id)?.label || id;
}

export function labelSkill(id: string): string {
  return SKILL_LEVELS.find((item) => item.id === id)?.label || id;
}

export function labelMode(id: string): string {
  return TRAINING_MODES.find((item) => item.id === id)?.label || id;
}

export function validateSchedule(input: {
  days: string[];
  centreDays: string[];
  start: string;
  end: string;
  centreOpen: string;
  centreClose: string;
  capacity: number;
  monthlyFeeMinor: number;
  admissionFeeMinor: number;
  startDate?: string | null;
  today: string;
  nowMinutes?: number;
  blocked?: string[];
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.days.length === 0) errors.days = "Please select at least one operating day.";
  if (input.centreDays.length > 0 && input.days.some((day) => !input.centreDays.includes(day))) {
    errors.days = "Batch days must be within the centre operating days.";
  }
  const start = parseClock(input.start);
  const end = parseClock(input.end);
  const open = parseClock(input.centreOpen);
  const close = parseClock(input.centreClose);
  if (start === null) errors.startTime = "Please enter a valid start time.";
  if (end === null) errors.endTime = "Please enter a valid end time.";
  if (start !== null && end !== null) {
    if (end <= start) errors.endTime = "End time must be later than start time.";
    else if (end - start < MIN_SESSION_MINUTES) errors.endTime = "Each session must be at least 20 minutes.";
    if (open !== null && start !== null && start < open) errors.startTime = "Start time must be within centre operating hours.";
    if (close !== null && end !== null && end > close) errors.endTime = "End time must be within centre operating hours.";
  }
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > MAX_CAPACITY) {
    errors.capacity = "Maximum student capacity must be an integer between 1 and 200.";
  }
  if (!Number.isInteger(input.monthlyFeeMinor) || input.monthlyFeeMinor < 0) errors.monthlyFee = "Please enter a valid monthly fee.";
  if (!Number.isInteger(input.admissionFeeMinor) || input.admissionFeeMinor < 0) errors.admissionFee = "Please enter a valid admission fee.";
  if (input.startDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) errors.startDate = "Please choose a start date from the calendar.";
    else if (input.startDate < input.today) errors.startDate = "Start date cannot be in the past.";
    else if (input.startDate === input.today && start !== null && input.nowMinutes !== undefined && start <= input.nowMinutes) {
      errors.startTime = "Today can be selected only for a future start time.";
    }
    if (input.blocked?.includes(input.startDate)) errors.startDate = "This date is blocked on the centre calendar.";
  }
  return errors;
}

export type BatchUpcomingSlot = {
  date: string;
  weekday: string;
  shortWeekday: string;
  displayDate: string;
  startTime: string;
  endTime: string;
  label: string;
  isToday: boolean;
};

/** Generate upcoming bookable date/time slots for a Martial Arts batch. */
export function computeBatchUpcomingSlots(input: {
  days: string[];
  startTime: string;
  endTime: string;
  startDate?: string | null;
  blockedDates?: string[];
  timeZone?: string;
  maxDays?: number;
  maxSlots?: number;
  now?: Date;
}): BatchUpcomingSlot[] {
  const timeZone = input.timeZone || "Asia/Kolkata";
  const now = input.now || new Date();
  const today = zonedToday(timeZone, now);
  const nowMinutes = zonedMinutes(timeZone, now);
  const endMinute = parseClock(input.endTime);
  const blocked = new Set(input.blockedDates || []);
  const activeDays = new Set(input.days.filter(Boolean));
  if (activeDays.size === 0) return [];

  const minDate = input.startDate && input.startDate > today ? input.startDate : today;
  const maxDays = Math.max(1, input.maxDays ?? 14);
  const maxSlots = Math.max(1, input.maxSlots ?? 10);
  const [year, month, day] = today.split("-").map(Number);
  const slots: BatchUpcomingSlot[] = [];

  for (let offset = 0; offset <= maxDays && slots.length < maxSlots; offset += 1) {
    const utcMidday = new Date(Date.UTC(year, month - 1, day + offset, 12));
    const date = utcMidday.toISOString().slice(0, 10);
    if (date < minDate || blocked.has(date)) continue;
    const weekday = weekdayOf(date);
    if (!activeDays.has(weekday)) continue;
    if (date === today && endMinute !== null && endMinute <= nowMinutes) continue;

    const shortWeekday = weekday.slice(0, 3);
    const displayDate = new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(utcMidday);
    slots.push({
      date,
      weekday,
      shortWeekday,
      displayDate,
      startTime: input.startTime,
      endTime: input.endTime,
      label: `${date === today ? "Today" : shortWeekday}, ${displayDate} · ${input.startTime}–${input.endTime}`,
      isToday: date === today,
    });
  }

  return slots;
}
