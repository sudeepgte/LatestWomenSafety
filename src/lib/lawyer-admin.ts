import {
  isLawyerProfileComplete,
  LAWYER_MANDATORY_DOC_SLOTS,
  type LawyerProfileInput,
} from "@/lib/lawyer-profile";

export type LawyerVerificationStatusKey =
  | "DRAFT"
  | "INCOMPLETE"
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export const LAWYER_PROFILE_SECTIONS = [
  { id: "personal", label: "Identity & Contact Details" },
  { id: "enrollment", label: "Bar Council Enrollment & Licensure" },
  { id: "education", label: "Academic & Legal Qualifications" },
  { id: "practice", label: "Practice Areas & Experience" },
  { id: "courts", label: "Courts & Jurisdictions" },
  { id: "chamber", label: "Chambers Address & Facilities" },
  { id: "consultation", label: "Consultation Modes, Fees & Availability" },
  { id: "documents", label: "Verification Documents" },
  { id: "payout", label: "Bank / Payout Details" },
  { id: "declarations", label: "Statutory Legal Declarations" },
] as const;

export type LawyerStatusMeta = {
  label: string;
  tone: "success" | "warning" | "error" | "info" | "neutral";
};

export const LAWYER_VERIFICATION_STATUS_META: Record<string, LawyerStatusMeta> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  INCOMPLETE: { label: "Incomplete Profile", tone: "neutral" },
  PENDING_REVIEW: { label: "Pending Review", tone: "warning" },
  CHANGES_REQUESTED: { label: "Changes Requested", tone: "info" },
  APPROVED: { label: "Verified Advocate", tone: "success" },
  REJECTED: { label: "Rejected", tone: "error" },
  SUSPENDED: { label: "Suspended", tone: "error" },
};

export const LAWYER_CONSULTATION_STATUS_META: Record<string, LawyerStatusMeta> = {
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

export const LEGAL_MATTER_STATUS_META: Record<string, LawyerStatusMeta> = {
  INTAKE: { label: "Intake Screening", tone: "warning" },
  CONFLICT_REVIEW: { label: "Conflict Check Pending", tone: "warning" },
  ACTIVE: { label: "Active Representation", tone: "info" },
  AWAITING_CLIENT: { label: "Awaiting Client Input", tone: "warning" },
  ON_HOLD: { label: "On Hold", tone: "neutral" },
  COMPLETED: { label: "Concluded", tone: "success" },
  CLOSED: { label: "Closed Archive", tone: "neutral" },
  WITHDRAWN: { label: "Withdrawn", tone: "error" },
};

export const CONFLICT_STATUS_META: Record<string, LawyerStatusMeta> = {
  CLEARED: { label: "Conflict Cleared", tone: "success" },
  POTENTIAL_CONFLICT: { label: "Potential Conflict", tone: "warning" },
  FLAGGED: { label: "Conflict Flagged", tone: "error" },
};

export const LAWYER_MODE_LABELS: Record<string, string> = {
  ONLINE: "Online Video",
  IN_PERSON: "In-Person Chamber",
  BOTH: "Online & Chamber",
  VIDEO: "Video Consultation",
  AUDIO: "Audio Consultation",
  CHAT: "Chat Consultation",
};

export const LAWYER_PAYMENT_STATUS_LABELS: Record<string, LawyerStatusMeta> = {
  CREATED: { label: "Order Initiated", tone: "neutral" },
  PENDING: { label: "Payment Pending", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  FAILED: { label: "Payment Failed", tone: "error" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  REFUND_PENDING: { label: "Refund Pending", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "info" },
};

export const STATUTORY_DECLARATION_LABELS = [
  { key: "accurateInfo", label: "Accuracy of Bar Council credentials confirmed" },
  { key: "ownershipOfCredentials", label: "Sole ownership & authenticity of certificates affirmed" },
  { key: "agreeToPartnerTerms", label: "Fight D Fear Legal Partner Terms accepted" },
  { key: "advocateConductAgreement", label: "Bar Council Professional Conduct & Etiquette complied" },
  { key: "clientConfidentialityAgreement", label: "Client privilege & strict confidentiality affirmed" },
] as const;

export function describeLawyerVerificationStatus(status: string): LawyerStatusMeta {
  return (
    LAWYER_VERIFICATION_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeLawyerConsultationStatus(status: string): LawyerStatusMeta {
  return (
    LAWYER_CONSULTATION_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeLegalMatterStatus(status: string): LawyerStatusMeta {
  return (
    LEGAL_MATTER_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeConflictStatus(status: string): LawyerStatusMeta {
  return (
    CONFLICT_STATUS_META[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export function describeLawyerMode(mode: string | null | undefined): string {
  if (!mode) return "Not Specified";
  return LAWYER_MODE_LABELS[mode] ?? mode.replaceAll("_", " ");
}

export function describeLawyerPaymentStatus(status: string | null | undefined): LawyerStatusMeta {
  if (!status) return { label: "Unpaid", tone: "neutral" };
  return (
    LAWYER_PAYMENT_STATUS_LABELS[status] ?? {
      label: status.replaceAll("_", " ").toLowerCase(),
      tone: "neutral",
    }
  );
}

export type LawyerProfessionalData = {
  personal?: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
    designation?: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    city?: string;
    languages?: string[];
    avatarFileId?: string;
    chamberPhotoIds?: string[];
  };
  enrollment?: {
    stateBarCouncil?: string;
    enrollmentNumber?: string;
    enrollmentYear?: number;
    copNumber?: string;
    aibeStatus?: string;
    placeOfEnrollment?: string;
  };
  education?: {
    qualificationsList?: Array<{
      degreeName?: string;
      stream?: string;
      university?: string;
      college?: string;
      completionYear?: number;
    }>;
  };
  practice?: {
    primary?: string;
    areas?: string[];
    additional?: string[];
    clientFocus?: string[];
    professionalExpertise?: string[];
    servicesOffered?: string;
    bio?: string;
  };
  experience?: {
    totalYears?: number;
    currentDesignation?: string;
    currentChambers?: string;
  };
  courts?: {
    primaryCourts?: string[];
    jurisdictionStates?: string[];
    barAssociations?: string[];
  };
  office?: {
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    pinCode?: string;
    facilities?: string[];
    latitude?: number | null;
    longitude?: number | null;
  };
  consultation?: {
    modes?: string;
    feeOnline?: string;
    feeInPerson?: string;
    durationMinutes?: number;
    bufferMinutes?: number;
    breakStart?: string;
    breakEnd?: string;
    weeklySchedule?: Array<{ day: string; enabled: boolean; slots?: Array<{ startTime: string; endTime: string }> }>;
    blockedDates?: string[];
  };
  payout?: {
    upiId?: string;
    accountType?: string;
    accountHolderName?: string;
    bankName?: string;
    branchName?: string;
    ifscCode?: string;
    accountNumberMasked?: string;
    accountLast4?: string;
  };
  declarations?: Partial<Record<(typeof STATUTORY_DECLARATION_LABELS)[number]["key"], boolean>>;
  approvalPopupSeen?: boolean;
};

export type LawyerChecklistItem = {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
  advisoryOnly?: boolean;
};

export type LawyerVerificationReadiness = {
  complete: boolean;
  missing: string[];
  completenessPercent: number;
  hasUploadedDocuments: boolean;
  documentsCount: number;
  declarationSummary: {
    affirmedCount: number;
    totalCount: number;
    items: Array<{ key: string; label: string; affirmed: boolean }>;
  };
  unresolvedChangeRequest: boolean;
  requiresReopen: boolean;
  canApprove: boolean;
  approvalBlockedReason: string | null;
  advisoryNotice: string | null;
  checklist: LawyerChecklistItem[];
};

export function assessLawyerVerificationReadiness(
  profile: (LawyerProfileInput & { bio?: string; city?: string; modes?: string; officeAddress?: string; feeOnlineMinor?: number; feeInPersonMinor?: number; feeMinor?: number }) | null | undefined,
  documents: ReadonlyArray<{ kind: string }>,
  verificationStatus?: string,
  userPhone?: string | null,
): LawyerVerificationReadiness {
  // Normalize phone fallback cleanly when seeded/legacy accounts store phone on User instead of professionalData.personal
  const pData =
    profile?.professionalData && typeof profile.professionalData === "object"
      ? (profile.professionalData as LawyerProfessionalData)
      : null;
  const effectivePhone = pData?.personal?.phone?.trim() || userPhone?.trim() || "";
  const normalizedProfile: LawyerProfileInput | null | undefined = profile
    ? {
        ...profile,
        professionalData: pData
          ? {
              ...pData,
              personal: {
                ...pData.personal,
                phone: effectivePhone,
              },
            }
          : profile.professionalData,
      }
    : profile;

  const baseCheck = isLawyerProfileComplete(normalizedProfile);
  const documentsCount = documents.length;
  const hasUploadedDocuments = documentsCount > 0;

  const decl = pData?.declarations ?? {};
  const declItems = STATUTORY_DECLARATION_LABELS.map((item) => ({
    key: item.key,
    label: item.label,
    affirmed: Boolean(decl[item.key]),
  }));
  const affirmedCount = declItems.filter((item) => item.affirmed).length;

  const hasPersonal =
    Boolean(pData?.personal?.firstName?.trim()) &&
    Boolean(pData?.personal?.lastName?.trim()) &&
    effectivePhone.replace(/\D/g, "").length >= 10;
  const hasBarEnrollment =
    Boolean(pData?.enrollment?.enrollmentNumber?.trim() || profile?.barCouncilId?.trim()) &&
    (pData?.enrollment?.enrollmentNumber?.trim() || profile?.barCouncilId?.trim()) !== "PENDING-BAR";
  const hasEducation =
    Boolean(pData?.education?.qualificationsList && pData.education.qualificationsList.length > 0) ||
    Boolean(profile?.qualifications?.trim());
  const hasPracticeAndBio =
    Boolean(pData?.practice?.primary?.trim() || profile?.practiceAreas?.trim()) &&
    Boolean((pData?.practice?.bio?.trim() || profile?.bio?.trim() || "").length >= 20);
  const mode = pData?.consultation?.modes || profile?.modes || "BOTH";
  const needsChamber = mode === "IN_PERSON" || mode === "BOTH";
  const hasChamber =
    !needsChamber ||
    (Boolean(pData?.office?.address?.trim() || profile?.officeAddress?.trim()) &&
      (pData?.office?.address?.trim() || profile?.officeAddress?.trim()) !== "Chamber Address Pending" &&
      Boolean(pData?.office?.city?.trim() || profile?.city?.trim()));
  const hasDeclarations = affirmedCount === STATUTORY_DECLARATION_LABELS.length;
  const hasPayout = Boolean(pData?.payout?.bankName || pData?.payout?.upiId);

  const checklist: LawyerChecklistItem[] = [
    {
      key: "personal",
      label: "Advocate Identity & Contact",
      passed: hasPersonal,
      detail: hasPersonal
        ? `${[pData?.personal?.firstName, pData?.personal?.lastName].filter(Boolean).join(" ")} · ${effectivePhone}`
        : "First name, last name, or 10-digit phone missing",
    },
    {
      key: "enrollment",
      label: "Bar Council Enrollment & Licensure",
      passed: hasBarEnrollment,
      detail: hasBarEnrollment
        ? `${pData?.enrollment?.enrollmentNumber || profile?.barCouncilId}${pData?.enrollment?.stateBarCouncil ? ` (${pData.enrollment.stateBarCouncil})` : ""}`
        : "Bar Council Enrollment ID missing",
    },
    {
      key: "education",
      label: "Legal Qualifications & LLB Record",
      passed: hasEducation,
      detail: hasEducation
        ? profile?.qualifications || `${pData?.education?.qualificationsList?.length ?? 0} degree record(s)`
        : "No law degree qualification listed",
    },
    {
      key: "practice",
      label: "Practice Areas & Biography",
      passed: hasPracticeAndBio,
      detail: hasPracticeAndBio
        ? pData?.practice?.primary || profile?.practiceAreas || "Verified"
        : "Primary practice area or biography (< 20 chars) incomplete",
    },
    {
      key: "chamber",
      label: needsChamber ? "Chamber Address & City" : "Consultation Venue (Online Only)",
      passed: hasChamber,
      detail: hasChamber
        ? needsChamber
          ? `${pData?.office?.address || profile?.officeAddress}, ${pData?.office?.city || profile?.city}`
          : "Online video consultations only"
        : "Chamber street address or city missing",
    },
    {
      key: "declarations",
      label: "Statutory Advocate Declarations",
      passed: hasDeclarations,
      detail: `${affirmedCount} of ${STATUTORY_DECLARATION_LABELS.length} statutory declarations affirmed`,
    },
    {
      key: "documents",
      label: "Uploaded Bar Council Document Files",
      passed: hasUploadedDocuments,
      advisoryOnly: true,
      detail: hasUploadedDocuments
        ? `${documentsCount} credential file(s) attached`
        : "0 credential files attached yet (manual Bar Council Registry verification recommended)",
    },
    {
      key: "payout",
      label: "Bank / UPI Payout Configuration",
      passed: hasPayout,
      advisoryOnly: true,
      detail: hasPayout ? pData?.payout?.bankName || pData?.payout?.upiId || "Configured" : "Not configured yet",
    },
  ];

  // Completeness percentage across the 6 mandatory profile checks + 1 advisory doc signal
  const mandatoryPassed = [hasPersonal, hasBarEnrollment, hasEducation, hasPracticeAndBio, hasChamber, hasDeclarations].filter(Boolean).length;
  const completenessPercent = Math.round(((mandatoryPassed + (hasUploadedDocuments ? 1 : 0)) / 7) * 100);

  const unresolvedChangeRequest = verificationStatus === "CHANGES_REQUESTED";
  const requiresReopen = verificationStatus === "REJECTED";

  let approvalBlockedReason: string | null = null;
  if (unresolvedChangeRequest) {
    approvalBlockedReason = "Changes requested are still pending advocate updates and resubmission.";
  } else if (requiresReopen) {
    approvalBlockedReason = "Rejected applications must be reopened for review before they can be approved.";
  } else if (!baseCheck.complete) {
    approvalBlockedReason = `Mandatory advocate profile items missing: ${baseCheck.missing.slice(0, 3).join(", ")}${baseCheck.missing.length > 3 ? ` (+${baseCheck.missing.length - 3} more)` : ""}.`;
  }

  const advisoryNotice = !hasUploadedDocuments
    ? "No Bar Council certificate or ID file is attached to this dossier. Verify Bar Council ID directly before approval or request document upload via Request Changes."
    : null;

  return {
    complete: baseCheck.complete,
    missing: baseCheck.missing,
    completenessPercent,
    hasUploadedDocuments,
    documentsCount,
    declarationSummary: {
      affirmedCount,
      totalCount: STATUTORY_DECLARATION_LABELS.length,
      items: declItems,
    },
    unresolvedChangeRequest,
    requiresReopen,
    canApprove:
      !unresolvedChangeRequest &&
      !requiresReopen &&
      baseCheck.complete &&
      verificationStatus !== "APPROVED",
    approvalBlockedReason,
    advisoryNotice,
    checklist,
  };
}

export type LawyerOverviewPayload = {
  range: string;
  statusCounts: {
    pendingReview: number;
    approved: number;
    changesRequested: number;
    rejected: number;
    suspended: number;
    incomplete: number;
    totalProfiles: number;
  };
  operations: {
    consultationsTotal: number;
    consultationsInRange: number;
    consultationsUpcoming: number;
    consultationsCompleted: number;
    consultationsCancelled: number;
    onlineCount: number;
    inPersonCount: number;
    mattersTotal: number;
    activeMatters: number;
    conflictFlaggedMatters: number;
    conflictPotentialMatters: number;
    reviewsTotal: number;
    averageRating: number;
  };
  finance: {
    commissionRateBps: number;
    grossPaidMinor: number;
    platformCommissionMinor: number;
    advocateNetMinor: number;
    paidCount: number;
    sandboxCount: number;
    liveCount: number;
  };
  pendingHighlight: Array<{
    requestId: string;
    userId: string;
    name: string;
    email: string;
    city: string;
    barCouncilId: string;
    stateBarCouncil: string;
    primaryPracticeArea: string;
    experienceYears: number;
    documentsCount: number;
    submittedAt: string | null;
    completenessPercent: number;
  }>;
  recentActivity: Array<{
    id: string;
    requestId: string;
    userId: string;
    lawyerName: string;
    fromStatus: string;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  recentMattersHighlight: Array<{
    id: string;
    matterNumber: string;
    title: string;
    category: string;
    status: string;
    conflictStatus: string;
    urgency: string;
    jurisdiction: string | null;
    lawyerName: string;
    clientInitials: string;
    updatedAt: string;
  }>;
  lastSyncedAt: string;
};

export type LawyerQueueRow = {
  requestId: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  accountStatus: string;
  verificationStatus: LawyerVerificationStatusKey | string;
  city: string;
  stateBarCouncil: string;
  barCouncilId: string;
  primaryPracticeArea: string;
  practiceAreasList: string[];
  primaryCourts: string[];
  experienceYears: number;
  modes: string;
  feeOnlineMinor: number;
  feeInPersonMinor: number;
  documentsCount: number;
  documentKinds: string[];
  submittedAt: string | null;
  reviewedAt: string | null;
  updatedAt: string;
  reviewNote: string | null;
  isDemo: boolean;
  readiness: LawyerVerificationReadiness;
  consultationCount: number;
  matterCount: number;
  averageRating: number;
  reviewCount: number;
};

export type LawyerQueuePayload = {
  status: string;
  summary: Record<string, number>;
  filterOptions: {
    practiceAreas: string[];
    cities: string[];
    stateBarCouncils: string[];
    courts: string[];
  };
  items: LawyerQueueRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
  lastSyncedAt: string;
};

export type LawyerConsultationRow = {
  id: string;
  bookingReference: string;
  lawyerUserId: string;
  lawyerName: string;
  lawyerEmail: string;
  barCouncilId: string;
  city: string;
  clientUserId: string;
  clientName: string;
  clientEmail: string;
  mode: string;
  status: string;
  startsAt: string;
  endsAt: string;
  amountMinor: number;
  paymentStatus: string;
  paymentProvider: string;
  isSandbox: boolean;
  commissionRateBps: number;
  platformCommissionMinor: number;
  advocateShareMinor: number;
  matterSummary: {
    id: string;
    matterNumber: string;
    title: string;
    category: string;
    status: string;
    conflictStatus: string;
  } | null;
  createdAt: string;
};

export type LawyerConsultationsPayload = {
  summary: {
    total: number;
    upcomingConfirmed: number;
    completed: number;
    cancelled: number;
    paidCount: number;
    sandboxCount: number;
    liveCount: number;
    grossPaidMinor: number;
    platformCommissionMinor: number;
  };
  items: LawyerConsultationRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
  lastSyncedAt: string;
};

export type LawyerMatterRow = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  status: string;
  urgency: string;
  jurisdiction: string | null;
  conflictStatus: string;
  hasConflictFlag: boolean;
  lawyerUserId: string;
  lawyerName: string;
  barCouncilId: string;
  clientUserId: string;
  clientName: string;
  bookingId: string | null;
  bookingStatus: string | null;
  bookingMode: string | null;
  documentCount: number;
  privacyNotice: string;
  createdAt: string;
  updatedAt: string;
};

export type LawyerMattersPayload = {
  summary: {
    total: number;
    active: number;
    conflictFlagged: number;
    potentialConflict: number;
    cleared: number;
    concluded: number;
  };
  filterOptions: {
    categories: string[];
    jurisdictions: string[];
  };
  items: LawyerMatterRow[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
  lastSyncedAt: string;
};

export type LawyerApplicationDetail = {
  requestId: string;
  userId: string;
  verificationStatus: string;
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    emailVerified: boolean;
    isDemo: boolean;
    createdAt: string;
  };
  profile: {
    id: string;
    practiceAreas: string;
    barCouncilId: string;
    qualifications: string;
    experienceYears: number;
    officeAddress: string;
    city: string;
    bio: string;
    feeMinor: number;
    feeOnlineMinor: number;
    feeInPersonMinor: number;
    modes: string;
    professionalData: LawyerProfessionalData | null;
  } | null;
  documents: Array<{
    id: string;
    fileId: string;
    kind: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
    previewUrl: string;
  }>;
  history: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    actorId: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
  metrics: {
    consultationsCount: number;
    mattersCount: number;
    conflictFlaggedCount: number;
    reviewsCount: number;
    averageRating: number;
  };
  readiness: LawyerVerificationReadiness;
  lastSyncedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function assertLawyerOverviewPayload(data: unknown): LawyerOverviewPayload {
  if (!isRecord(data) || !isRecord(data.statusCounts) || !isRecord(data.operations) || !isRecord(data.finance)) {
    throw new Error("Invalid lawyer overview response received from server.");
  }
  return data as unknown as LawyerOverviewPayload;
}

export function assertLawyerQueuePayload(data: unknown): LawyerQueuePayload {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.meta)) {
    throw new Error("Invalid lawyer verification queue response received from server.");
  }
  return data as unknown as LawyerQueuePayload;
}

export function assertLawyerConsultationsPayload(data: unknown): LawyerConsultationsPayload {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.meta) || !isRecord(data.summary)) {
    throw new Error("Invalid lawyer consultations response received from server.");
  }
  return data as unknown as LawyerConsultationsPayload;
}

export function assertLawyerMattersPayload(data: unknown): LawyerMattersPayload {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.meta) || !isRecord(data.summary)) {
    throw new Error("Invalid legal matters response received from server.");
  }
  return data as unknown as LawyerMattersPayload;
}

export function assertLawyerApplicationPayload(data: unknown): LawyerApplicationDetail {
  if (!isRecord(data) || typeof data.requestId !== "string" || !isRecord(data.user) || !isRecord(data.readiness)) {
    throw new Error("Invalid lawyer application detail response received from server.");
  }
  return data as unknown as LawyerApplicationDetail;
}

export type LawyerCommissionRow = {
  orderId: string;
  referenceCode: string;
  bookingId: string | null;
  bookingRef: string | null;
  lawyerId: string;
  lawyerName: string;
  practiceArea: string;
  memberName: string;
  createdAt: string;
  paidAt: string | null;
  grossMinor: number;
  appliedRateBps: number;
  appliedPercentLabel: string;
  commissionMinor: number;
  lawyerShareMinor: number;
  refundedMinor: number;
  paymentStatus: string;
  provider: string;
  snapshotVersion: number | null;
  commissionSnapshotAt: string | null;
};

export type LawyerCommissionsPayload = {
  generatedAt: string;
  isFiltered: boolean;
  summary: {
    grossRecordedMinor: number;
    platformCommissionMinor: number;
    lawyerShareMinor: number;
    refundedMinor: number;
    paidCount: number;
    settledPayoutsMinor: number;
    sandboxGrossMinor: number;
    sandboxCommissionMinor: number;
    liveGrossMinor: number;
    liveCommissionMinor: number;
  };
  currentRule: {
    rateBps: number;
    percentLabel: string;
    version: number | null;
  };
  items: LawyerCommissionRow[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
};

export type LawyerReviewRow = {
  id: string;
  lawyerId: string;
  lawyerName: string;
  practiceArea: string;
  authorId: string;
  authorName: string;
  bookingId: string;
  bookingStartsAt: string | null;
  consultationMode: string | null;
  rating: number;
  title: string | null;
  comment: string;
  providerReply: string | null;
  providerRepliedAt: string | null;
  isDemo: boolean;
  createdAt: string;
};

export type LawyerReviewsPayload = {
  generatedAt: string;
  summary: {
    totalReviews: number;
    averageRating: number | null;
    fiveStarCount: number;
    lowRatedCount: number;
    demoCount: number;
    realCount: number;
  };
  distribution: Array<{ stars: number; count: number; percent: number }>;
  items: LawyerReviewRow[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
};

export function assertLawyerCommissionsPayload(data: unknown): LawyerCommissionsPayload {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.summary) || !isRecord(data.pagination)) {
    throw new Error("Invalid lawyer commissions response received from server.");
  }
  return data as unknown as LawyerCommissionsPayload;
}

export function assertLawyerReviewsPayload(data: unknown): LawyerReviewsPayload {
  if (!isRecord(data) || !Array.isArray(data.items) || !isRecord(data.summary) || !isRecord(data.pagination)) {
    throw new Error("Invalid lawyer reviews response received from server.");
  }
  return data as unknown as LawyerReviewsPayload;
}
