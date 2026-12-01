import { isDoctorProfileComplete, type DoctorProfessionalData } from "@/lib/doctor-profile";

export type VerificationStatusKey =
  | "DRAFT"
  | "INCOMPLETE"
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type DoctorDocumentSlotKey =
  | "GOVERNMENT_ID"
  | "MEDICAL_REGISTRATION_CERTIFICATE"
  | "MEDICAL_LICENSE";

export const DOCTOR_DOC_SLOTS: ReadonlyArray<{
  kind: DoctorDocumentSlotKey;
  label: string;
  description: string;
}> = [
  {
    kind: "GOVERNMENT_ID",
    label: "Government Identity Proof",
    description: "Valid national photo ID verifying practitioner identity.",
  },
  {
    kind: "MEDICAL_REGISTRATION_CERTIFICATE",
    label: "Medical Registration Certificate",
    description: "NMC / State Medical Council registration certificate.",
  },
  {
    kind: "MEDICAL_LICENSE",
    label: "Medical Practice License",
    description: "Current authorization to practice clinical medicine.",
  },
];

export const DOCTOR_PROFILE_SECTIONS = [
  { id: "personal", label: "Personal Information" },
  { id: "credentials", label: "Professional Credentials & Experience" },
  { id: "education", label: "Education & Qualifications" },
  { id: "registration", label: "Medical Registration Details" },
  { id: "clinic", label: "Clinic & Practice Details" },
  { id: "consultation", label: "Consultation Modes, Fees & Availability" },
  { id: "documents", label: "Verification Documents" },
  { id: "payout", label: "Bank / Payout Details" },
  { id: "declarations", label: "Signed Declarations" },
] as const;

export type DoctorStatusMeta = {
  label: string;
  tone: "success" | "warning" | "error" | "info" | "neutral";
};

export const DOCTOR_VERIFICATION_STATUS_META: Record<string, DoctorStatusMeta> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  INCOMPLETE: { label: "Incomplete Profile", tone: "neutral" },
  PENDING_REVIEW: { label: "Pending Review", tone: "warning" },
  CHANGES_REQUESTED: { label: "Changes Requested", tone: "info" },
  APPROVED: { label: "Verified Doctor", tone: "success" },
  REJECTED: { label: "Rejected", tone: "error" },
  SUSPENDED: { label: "Suspended", tone: "error" },
};

export const DOCTOR_APPOINTMENT_STATUS_META: Record<string, DoctorStatusMeta> = {
  PENDING: { label: "Pending Confirmation", tone: "warning" },
  PENDING_PAYMENT: { label: "Awaiting Payment", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  REJECTED: { label: "Declined", tone: "error" },
  RESCHEDULED: { label: "Rescheduled", tone: "warning" },
  NO_SHOW: { label: "No Show", tone: "error" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

export const CONSULTATION_MODE_LABELS: Record<string, string> = {
  ONLINE: "Online Video",
  IN_PERSON: "In-Person Clinic",
  BOTH: "Online & In-Person",
  VIDEO: "Video Consultation",
  AUDIO: "Audio Consultation",
  CHAT: "Chat Consultation",
};

export function describeDoctorVerificationStatus(status: string): DoctorStatusMeta {
  return (
    DOCTOR_VERIFICATION_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeAppointmentStatus(status: string): DoctorStatusMeta {
  return (
    DOCTOR_APPOINTMENT_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeConsultationMode(mode?: string | null): string {
  if (!mode) return "Not Specified";
  return CONSULTATION_MODE_LABELS[mode] ?? mode.replaceAll("_", " ");
}

export interface DoctorReadinessAssessment {
  percent: number;
  profileComplete: boolean;
  missingFields: string[];
  uploadedDocCount: number;
  requiredDocCount: number;
  missingDocKinds: DoctorDocumentSlotKey[];
  hasUploadedDocuments: boolean;
  hasAllRequiredDocs: boolean;
  canApprove: boolean;
  approvalBlockedReason: string | null;
  canReactivate: boolean;
  reactivateBlockedReason: string | null;
}

export function assessDoctorVerificationReadiness(
  profile: {
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    clinicAddress: string;
    city: string;
    bio: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    modes: string;
    professionalData?: unknown;
  } | null,
  documents: ReadonlyArray<{ kind: string }>,
  verificationStatus?: string,
): DoctorReadinessAssessment {
  const missingFields: string[] = [];
  if (!profile) {
    missingFields.push(
      "Medical specialization",
      "Qualifications",
      "Medical registration number",
      "Clinic name and address",
      "City",
      "Professional biography",
      "Consultation modes and fees",
    );
  } else {
    if (profile.specialization.trim().length < 2) missingFields.push("Medical specialization");
    if (profile.qualifications.trim().length < 2) missingFields.push("Qualifications");
    if (profile.registrationNumber.trim().length < 3) missingFields.push("Medical registration number");
    if (!Number.isInteger(profile.experienceYears) || profile.experienceYears < 0) missingFields.push("Years of experience");
    if (profile.clinicName.trim().length < 2) missingFields.push("Clinic name");
    if (profile.clinicAddress.trim().length < 5) missingFields.push("Clinic address");
    if (profile.city.trim().length < 2) missingFields.push("Practice city");
    if (profile.bio.trim().length < 20) missingFields.push("Professional biography");
    if (!["ONLINE", "IN_PERSON", "BOTH"].includes(profile.modes)) missingFields.push("Consultation mode");

    const pData =
      profile.professionalData && typeof profile.professionalData === "object"
        ? (profile.professionalData as DoctorProfessionalData)
        : null;
    if (pData?.isDraft === true) missingFields.push("Final profile submission (currently saved as draft)");
    if (pData?.schemaVersion === 2) {
      if (profile.bio.trim().length < 50) missingFields.push("Detailed professional bio (min 50 characters)");
      if (!pData.personal?.languages?.length) missingFields.push("Spoken languages");
      if (!pData.specialization?.services?.length) missingFields.push("Clinical services offered");
      if (!pData.consultation?.selectedModes?.length) missingFields.push("Consultation channels");
      if (!pData.payout?.upiId || !pData.payout?.accountHolderName || !pData.payout?.accountNumberMasked) {
        missingFields.push("Bank / payout verification details");
      }
    }
    if (
      pData?.declarations &&
      (pData.declarations.accurateInfo !== true ||
        pData.declarations.agreeToPartnerTerms !== true ||
        pData.declarations.understandVerificationPolicy !== true)
    ) {
      missingFields.push("Signed compliance declarations");
    }
  }

  const uploadedKinds = new Set(documents.map((d) => d.kind));
  const missingDocKinds = DOCTOR_DOC_SLOTS.filter((slot) => !uploadedKinds.has(slot.kind)).map((slot) => slot.kind);
  const uploadedDocCount = documents.length;
  const requiredDocCount = DOCTOR_DOC_SLOTS.length;
  const hasUploadedDocuments = uploadedDocCount > 0;
  const hasAllRequiredDocs = missingDocKinds.length === 0;
  const profileComplete = isDoctorProfileComplete(profile);

  const totalWeight = 8 + requiredDocCount;
  const missingWeight = Math.min(8, missingFields.length) + missingDocKinds.length;
  const percent = Math.max(0, Math.min(100, Math.round(((totalWeight - missingWeight) / totalWeight) * 100)));

  let approvalBlockedReason: string | null = null;
  if (verificationStatus === "APPROVED") {
    approvalBlockedReason = "This doctor profile is already verified and approved.";
  } else if (verificationStatus === "CHANGES_REQUESTED") {
    approvalBlockedReason = "Requested corrections remain pending. Approval opens after the doctor resubmits.";
  } else if (verificationStatus === "REJECTED") {
    approvalBlockedReason = "Rejected applications must be reopened for resubmission before approval.";
  } else if (!profileComplete) {
    approvalBlockedReason = `Incomplete mandatory credentials: ${missingFields.slice(0, 3).join(", ")}${missingFields.length > 3 ? ` (+${missingFields.length - 3} more)` : ""}.`;
  } else if (!hasUploadedDocuments) {
    approvalBlockedReason = "No verification documents uploaded (0 documents). Approval requires uploaded credential proof.";
  } else if (!hasAllRequiredDocs) {
    approvalBlockedReason = `Missing required verification documents: ${missingDocKinds.join(", ").replaceAll("_", " ")}.`;
  }

  let reactivateBlockedReason: string | null = null;
  if (verificationStatus === "SUSPENDED") {
    if (!profileComplete) {
      reactivateBlockedReason = "Cannot reactivate: mandatory professional profile credentials are incomplete.";
    } else if (!hasUploadedDocuments || !hasAllRequiredDocs) {
      reactivateBlockedReason = "Cannot reactivate: required medical credential documents are missing.";
    }
  }

  return {
    percent,
    profileComplete,
    missingFields,
    uploadedDocCount,
    requiredDocCount,
    missingDocKinds,
    hasUploadedDocuments,
    hasAllRequiredDocs,
    canApprove: approvalBlockedReason === null && verificationStatus !== "SUSPENDED",
    approvalBlockedReason,
    canReactivate: verificationStatus === "SUSPENDED" && reactivateBlockedReason === null,
    reactivateBlockedReason,
  };
}

export interface DoctorPaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
}

export interface DoctorOverviewPayload {
  generatedAt: string;
  range: string;
  rangeLabel: string;
  verificationCounts: {
    registeredTotal: number;
    verified: number;
    pending: number;
    changesRequested: number;
    rejected: number;
    suspended: number;
    draftOrIncomplete: number;
  };
  verificationDistribution: Array<{
    status: string;
    label: string;
    count: number;
    percent: number;
    color: string;
    href: string;
  }>;
  consultationStats: {
    totalInRange: number;
    upcomingTotal: number;
    pendingCount: number;
    confirmedCount: number;
    inProgressCount: number;
    completedCount: number;
    cancelledCount: number;
  };
  modeDistribution: Array<{
    mode: string;
    label: string;
    count: number;
    percent: number;
  }>;
  statusDistribution: Array<{
    status: string;
    label: string;
    count: number;
  }>;
  activitySeries: Array<{
    date: string;
    label: string;
    total: number;
    completed: number;
  }>;
  financialSummary: {
    grossPaidMinor: number;
    platformCommissionMinor: number;
    doctorShareMinor: number;
    refundedMinor: number;
    sandboxGrossMinor: number;
    liveGrossMinor: number;
    paidOrdersCount: number;
    settledPayoutsMinor: number;
  };
  activeCommissionRule: {
    rateBps: number;
    percentLabel: string;
    version: number;
    effectiveFrom: string;
  };
  recentPending: Array<{
    requestId: string;
    userId: string;
    name: string;
    email: string;
    isDemo: boolean;
    specialization: string;
    city: string;
    docCount: number;
    submittedAt: string;
    canApprove: boolean;
  }>;
  upcomingAppointments: Array<{
    id: string;
    doctorName: string;
    specialization: string;
    memberName: string;
    startsAt: string;
    mode: string;
    status: string;
    amountMinor: number;
  }>;
  recentDecisions: Array<{
    id: string;
    requestId: string;
    doctorUserId: string;
    doctorName: string;
    fromStatus: string | null;
    toStatus: string;
    actorName: string;
    note: string | null;
    createdAt: string;
  }>;
  recentTransactions: Array<{
    id: string;
    doctorName: string;
    amountMinor: number;
    commissionMinor: number;
    status: string;
    provider: string;
    createdAt: string;
  }>;
  recentReviews: Array<{
    id: string;
    doctorName: string;
    authorName: string;
    rating: number;
    comment: string;
    isDemo: boolean;
    createdAt: string;
  }>;
}

export interface DoctorQueueRow {
  requestId: string;
  userId: string;
  status: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  updatedAt: string;
  reviewNote: string | null;
  reviewer: { id: string; name: string; email: string } | null;
  user: {
    id: string;
    name: string;
    email: string;
    status: string;
    isDemo: boolean;
    createdAt: string;
  };
  profile: {
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    city: string;
    modes: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    avatarFileId: string | null;
  } | null;
  docCount: number;
  readiness: DoctorReadinessAssessment;
  metrics: {
    consultationCount: number;
    upcomingCount: number;
    averageRating: number | null;
    reviewCount: number;
  };
  lastTransition: {
    fromStatus: string | null;
    toStatus: string;
    actorName: string;
    note: string | null;
    createdAt: string;
  } | null;
}

export interface DoctorQueuePayload {
  generatedAt: string;
  statusFilter: string;
  summaryCounts: {
    pending: number;
    approved: number;
    changesRequested: number;
    rejected: number;
    suspended: number;
    total: number;
  };
  facets: {
    specializations: string[];
    cities: string[];
  };
  items: DoctorQueueRow[];
  pagination: DoctorPaginationMeta;
}

export interface DoctorApplicationDetailPayload {
  generatedAt: string;
  requestId: string;
  status: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  updatedAt: string;
  createdAt: string;
  reviewNote: string | null;
  reviewer: { id: string; name: string; email: string } | null;
  user: {
    id: string;
    name: string;
    email: string;
    maskedPhone: string | null;
    status: string;
    emailVerified: boolean;
    isDemo: boolean;
    createdAt: string;
  };
  profile: {
    id: string;
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    clinicAddress: string;
    city: string;
    bio: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    modes: string;
    isDemo: boolean;
    professionalData: DoctorProfessionalData | null;
  } | null;
  documents: Array<{
    id: string;
    kind: string;
    createdAt: string;
    fileId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    isPdf: boolean;
    isImage: boolean;
  }>;
  history: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    actorId: string;
    actorName: string;
    actorRole: string;
    note: string | null;
    createdAt: string;
  }>;
  readiness: DoctorReadinessAssessment;
  practiceMetrics: {
    totalAppointments: number;
    upcomingAppointments: number;
    completedAppointments: number;
    reviewCount: number;
    averageRating: number | null;
  };
}

export interface DoctorAppointmentRow {
  id: string;
  referenceCode: string;
  doctorId: string;
  doctorName: string;
  doctorEmail: string;
  specialization: string;
  doctorCity: string;
  doctorIsDemo: boolean;
  memberId: string;
  memberName: string;
  memberIsDemo: boolean;
  startsAt: string;
  endsAt: string;
  mode: string;
  status: string;
  amountMinor: number;
  cancelReason: string | null;
  createdAt: string;
  paymentOrder: {
    id: string;
    status: string;
    provider: string;
    amountMinor: number;
    paidAt: string | null;
  } | null;
}

export interface DoctorAppointmentsPayload {
  generatedAt: string;
  stats: {
    total: number;
    upcoming: number;
    pending: number;
    confirmed: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  };
  facets: {
    specializations: string[];
  };
  items: DoctorAppointmentRow[];
  pagination: DoctorPaginationMeta;
}

export interface DoctorAppointmentDetailPayload {
  id: string;
  referenceCode: string;
  status: string;
  mode: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  cancelReason: string | null;
  proposedStartsAt: string | null;
  proposedEndsAt: string | null;
  doctor: {
    id: string;
    name: string;
    email: string;
    specialization: string;
    registrationNumber: string;
    clinicName: string;
    city: string;
    isDemo: boolean;
  };
  member: {
    id: string;
    name: string;
    isDemo: boolean;
  };
  payment: {
    id: string;
    status: string;
    provider: string;
    providerOrderId: string | null;
    providerPaymentId: string | null;
    amountMinor: number;
    rateBps: number;
    commissionMinor: number;
    providerShareMinor: number;
    refundedMinor: number;
    paidAt: string | null;
    commissionSnapshotAt: string | null;
  } | null;
  privacyNotice: string;
}

export interface DoctorCommissionRow {
  orderId: string;
  referenceCode: string;
  bookingId: string | null;
  bookingRef: string | null;
  doctorId: string;
  doctorName: string;
  doctorSpecialization: string;
  memberName: string;
  createdAt: string;
  paidAt: string | null;
  grossMinor: number;
  appliedRateBps: number;
  appliedPercentLabel: string;
  commissionMinor: number;
  doctorShareMinor: number;
  refundedMinor: number;
  paymentStatus: string;
  provider: string;
  snapshotVersion: number | null;
  commissionSnapshotAt: string | null;
}

export interface DoctorCommissionsPayload {
  generatedAt: string;
  isFiltered: boolean;
  summary: {
    grossRecordedMinor: number;
    platformCommissionMinor: number;
    doctorShareMinor: number;
    refundedMinor: number;
    paidCount: number;
    settledPayoutsMinor: number;
    sandboxGrossMinor: number;
    sandboxCommissionMinor: number;
    liveGrossMinor: number;
    liveCommissionMinor: number;
  };
  activeRule: {
    rateBps: number;
    percentLabel: string;
    version: number;
    effectiveFrom: string;
  };
  items: DoctorCommissionRow[];
  pagination: DoctorPaginationMeta;
}

export interface DoctorReviewRow {
  id: string;
  doctorId: string;
  doctorName: string;
  specialization: string;
  authorId: string;
  authorName: string;
  rating: number;
  communicationRating: number | null;
  professionalismRating: number | null;
  listeningRating: number | null;
  experienceRating: number | null;
  title: string | null;
  comment: string;
  wouldRecommend: boolean | null;
  doctorReply: string | null;
  doctorRepliedAt: string | null;
  isDemo: boolean;
  createdAt: string;
  booking: {
    id: string;
    referenceCode: string;
    startsAt: string;
    mode: string | null;
    status: string;
  } | null;
}

export interface DoctorReviewsPayload {
  generatedAt: string;
  summary: {
    totalReviews: number;
    averageRating: number | null;
    fiveStarCount: number;
    lowRatedCount: number;
    demoCount: number;
    realCount: number;
  };
  distribution: Array<{
    stars: number;
    count: number;
    percent: number;
  }>;
  items: DoctorReviewRow[];
  pagination: DoctorPaginationMeta;
}

function isObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === "object" && !Array.isArray(val));
}

function hasPagination(val: unknown): boolean {
  if (!isObject(val)) return false;
  return (
    typeof val.page === "number" &&
    typeof val.pageSize === "number" &&
    typeof val.total === "number" &&
    typeof val.pageCount === "number"
  );
}

export function assertDoctorOverviewPayload(val: unknown): DoctorOverviewPayload {
  if (
    !isObject(val) ||
    !isObject(val.verificationCounts) ||
    !Array.isArray(val.verificationDistribution) ||
    !isObject(val.consultationStats) ||
    !isObject(val.financialSummary)
  ) {
    throw new Error("Doctor Overview response did not match the expected structure.");
  }
  return val as unknown as DoctorOverviewPayload;
}

export function assertDoctorQueuePayload(val: unknown): DoctorQueuePayload {
  if (
    !isObject(val) ||
    !isObject(val.summaryCounts) ||
    !Array.isArray(val.items) ||
    !hasPagination(val.pagination)
  ) {
    throw new Error("Doctor Verification Queue response did not match the expected structure.");
  }
  return val as unknown as DoctorQueuePayload;
}

export function assertDoctorAppointmentsPayload(val: unknown): DoctorAppointmentsPayload {
  if (
    !isObject(val) ||
    !isObject(val.stats) ||
    !Array.isArray(val.items) ||
    !hasPagination(val.pagination)
  ) {
    throw new Error("Doctor Appointments response did not match the expected structure.");
  }
  return val as unknown as DoctorAppointmentsPayload;
}

export function assertDoctorCommissionsPayload(val: unknown): DoctorCommissionsPayload {
  if (
    !isObject(val) ||
    !isObject(val.summary) ||
    !isObject(val.activeRule) ||
    !Array.isArray(val.items) ||
    !hasPagination(val.pagination)
  ) {
    throw new Error("Doctor Commissions response did not match the expected structure.");
  }
  return val as unknown as DoctorCommissionsPayload;
}

export function assertDoctorReviewsPayload(val: unknown): DoctorReviewsPayload {
  if (
    !isObject(val) ||
    !isObject(val.summary) ||
    !Array.isArray(val.distribution) ||
    !Array.isArray(val.items) ||
    !hasPagination(val.pagination)
  ) {
    throw new Error("Doctor Reviews response did not match the expected structure.");
  }
  return val as unknown as DoctorReviewsPayload;
}
