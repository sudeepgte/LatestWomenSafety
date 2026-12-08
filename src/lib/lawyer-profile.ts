export interface LawyerDocumentSlot {
  kind: string;
  label: string;
  description: string;
  requirement: "MANDATORY" | "CONDITIONAL" | "OPTIONAL";
  conditionHint?: string;
}

export const LAWYER_MANDATORY_DOC_SLOTS: LawyerDocumentSlot[] = [
  {
    kind: "government_id",
    label: "Government-issued Identity Proof",
    description: "Appropriate government-issued photo identification used to verify the applicant's identity.",
    requirement: "MANDATORY",
  },
  {
    kind: "bar_enrollment_cert",
    label: "Bar Council Enrollment Certificate",
    description: "Certificate showing the advocate's enrollment and professional registration details.",
    requirement: "MANDATORY",
  },
  {
    kind: "law_degree_cert",
    label: "Law Degree Certificate",
    description: "LLB or equivalent recognized law qualification certificate.",
    requirement: "MANDATORY",
  },
];

export const LAWYER_CONDITIONAL_DOC_SLOTS: LawyerDocumentSlot[] = [
  {
    kind: "cop_cert",
    label: "Certificate of Practice (COP)",
    description: "Required where applicable to the advocate.",
    requirement: "CONDITIONAL",
    conditionHint: "Applicable if you hold a Certificate of Practice (COP) or COP number is entered.",
  },
  {
    kind: "chamber_address_proof",
    label: "Chamber / Office Address Proof",
    description: "Applicable when offering offline chamber consultations, subject to platform verification policy.",
    requirement: "CONDITIONAL",
    conditionHint: "Required when Offline Chamber Visit consultation mode is enabled.",
  },
];

export const LAWYER_OPTIONAL_DOC_SLOTS: LawyerDocumentSlot[] = [
  {
    kind: "bar_id_card",
    label: "Bar Council Advocate Identity Card",
    description: "Official Bar Council issued advocate identity card.",
    requirement: "OPTIONAL",
  },
  {
    kind: "llm_cert",
    label: "LLM / Additional Law Qualification",
    description: "Postgraduate law degree or additional academic qualification certificates.",
    requirement: "OPTIONAL",
  },
  {
    kind: "experience_cert",
    label: "Professional Experience Certificate",
    description: "Letters of standing, chamber experience, or prior practice certificates.",
    requirement: "OPTIONAL",
  },
  {
    kind: "specialization_cert",
    label: "Legal Specialization / Training Certificate",
    description: "Additional legal specialization, mediation, or POSH training certificates.",
    requirement: "OPTIONAL",
  },
  {
    kind: "other",
    label: "Other Professional Credentials",
    description: "Any other relevant professional credential supporting your application.",
    requirement: "OPTIONAL",
  },
];

export const ALL_LAWYER_DOC_SLOTS: LawyerDocumentSlot[] = [
  ...LAWYER_MANDATORY_DOC_SLOTS,
  ...LAWYER_CONDITIONAL_DOC_SLOTS,
  ...LAWYER_OPTIONAL_DOC_SLOTS,
];

export const MAX_LAWYER_FEE_INR = 100_000;

export function validateLawyerFeeInput(raw: string | undefined | null, { required }: { required: boolean }): string | null {
  const val = (raw ?? "").trim();
  if (!val) {
    return required ? "Consultation fee is required." : null;
  }
  if (/[eE]/.test(val)) {
    return "Scientific notation is not allowed. Enter a valid numeric amount.";
  }
  if (val.startsWith("-")) {
    return "Consultation fee cannot be negative.";
  }
  if (!/^\d+(\.\d{1,2})?$/.test(val)) {
    return "Enter a valid numeric amount with up to 2 decimal places.";
  }
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    return "Enter a valid non-negative consultation fee.";
  }
  if (num > MAX_LAWYER_FEE_INR) {
    return `Consultation fee cannot exceed ₹${MAX_LAWYER_FEE_INR.toLocaleString("en-IN")}.`;
  }
  return null;
}

export function validateCustomLanguageInput(raw: string, existingLanguages: string[]): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return { valid: false, error: "Please enter a language name." };
  }
  if (trimmed.length < 2) {
    return { valid: false, error: "Language name must be at least 2 characters." };
  }
  if (trimmed.length > 50) {
    return { valid: false, error: "Language name cannot exceed 50 characters." };
  }
  if (/\d/.test(trimmed)) {
    return { valid: false, error: "Language name cannot contain numbers." };
  }
  // Support Unicode letters & combining marks, spaces, hyphens, apostrophes, and parentheses
  if (!/^[\p{L}\p{M}\s'\-()]+$/u.test(trimmed)) {
    return { valid: false, error: "Use letters only (no numbers or special symbols)." };
  }
  const lower = trimmed.toLowerCase();
  if (existingLanguages.some((l) => l.trim().toLowerCase() === lower)) {
    return { valid: false, error: `"${trimmed}" is already selected.` };
  }
  return { valid: true, normalized: trimmed };
}

export interface LawyerProfileInput {
  practiceAreas?: string;
  barCouncilId?: string;
  qualifications?: string;
  experienceYears?: number;
  officeAddress?: string;
  city?: string;
  bio?: string;
  modes?: string;
  feeOnlineMinor?: number;
  feeInPersonMinor?: number;
  professionalData?: {
    personal?: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      city?: string;
      email?: string;
      languages?: string[];
      customLanguages?: string[];
      chamberPhotoIds?: string[];
      galleryImages?: Array<{ fileId: string; fileName?: string; caption?: string; cover?: boolean }>;
    };
    enrollment?: {
      stateBarCouncil?: string;
      enrollmentNumber?: string;
      enrollmentYear?: number;
      copNumber?: string;
      aibeStatus?: string;
    };
    education?: { qualificationsList?: Array<{ degreeName?: string; university?: string; completionYear?: number }> };
    practice?: { primary?: string; bio?: string; servicesOffered?: string };
    experience?: { totalYears?: number; currentDesignation?: string; currentChambers?: string };
    courts?: { primaryCourts?: string[]; jurisdictionStates?: string[] };
    office?: { name?: string; address?: string; city?: string; pinCode?: string };
    consultation?: {
      modes?: string;
      selectedModes?: string[];
      feeOnline?: string;
      feeInPerson?: string;
    };
    documents?: {
      slots?: Record<string, { fileId: string; fileName?: string; sizeBytes?: number; status?: string }>;
      additional?: Array<{ id?: string; title: string; fileId: string; fileName?: string; sizeBytes?: number; status?: string }>;
    };
    declarations?: {
      accurateInfo?: boolean;
      ownershipOfCredentials?: boolean;
      agreeToPartnerTerms?: boolean;
      advocateConductAgreement?: boolean;
      clientConfidentialityAgreement?: boolean;
    };
  } | null;
}

export function isLawyerProfileComplete(profile: LawyerProfileInput | null | undefined): { complete: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!profile) return { complete: false, missing: ["Profile not created"] };

  const pData = profile.professionalData && typeof profile.professionalData === "object" ? profile.professionalData : null;
  const personal = pData?.personal;
  const enrollment = pData?.enrollment;
  const education = pData?.education;
  const practice = pData?.practice;
  const office = pData?.office;
  const consultation = pData?.consultation;
  const declarations = pData?.declarations;

  // Personal validation
  if (!personal?.firstName?.trim()) missing.push("First Name");
  if (!personal?.lastName?.trim()) missing.push("Last Name");
  if (!personal?.phone?.trim() || personal.phone.replace(/\D/g, "").length < 10) missing.push("Valid 10-digit Mobile Phone");

  // Enrollment validation (State Bar Council removed from mandatory checks; preserved if stored)
  const barCouncilId = enrollment?.enrollmentNumber?.trim() || profile.barCouncilId?.trim();
  if (!barCouncilId || barCouncilId === "PENDING-BAR") missing.push("Bar Council Enrollment Number");

  // Legal Education validation
  if (!education?.qualificationsList || education.qualificationsList.length === 0) {
    if (!profile.qualifications?.trim()) missing.push("At least one Legal Qualification (e.g. LLB)");
  }

  // Practice & Scope validation
  const primaryPractice = practice?.primary?.trim() || profile.practiceAreas?.trim();
  if (!primaryPractice) missing.push("Primary Practice Area");
  const bio = practice?.bio?.trim() || profile.bio?.trim();
  if (!bio || bio.length < 20) missing.push("Professional Biography (min 20 characters)");

  // Consultation mode & conditional fees
  const mode = consultation?.modes || profile.modes || "BOTH";
  if (mode === "IN_PERSON" || mode === "BOTH") {
    const address = office?.address?.trim() || profile.officeAddress?.trim();
    if (!address || address === "Chamber Address Pending") missing.push("Chamber / Office Street Address (Required for In-Person Consultation)");
    if (!office?.city?.trim() && !profile.city?.trim()) missing.push("Office City");
    const inPersonFeeStr = consultation?.feeInPerson ?? (profile.feeInPersonMinor !== undefined ? String(profile.feeInPersonMinor / 100) : "");
    if (validateLawyerFeeInput(inPersonFeeStr, { required: true })) {
      missing.push("Offline Chamber Consultation Fee");
    }
  }
  if (mode === "ONLINE" || mode === "BOTH") {
    const onlineFeeStr = consultation?.feeOnline ?? (profile.feeOnlineMinor !== undefined ? String(profile.feeOnlineMinor / 100) : "");
    if (validateLawyerFeeInput(onlineFeeStr, { required: true })) {
      missing.push("Video / Online Consultation Fee");
    }
  }

  // Mandatory Declarations
  if (!declarations?.accurateInfo) {
    missing.push("Statutory Declaration 1: Accuracy of Bar Council Credentials");
  }
  if (!declarations?.ownershipOfCredentials) {
    missing.push("Statutory Declaration 2: Sole Ownership & Authenticity of Certificates");
  }
  if (!declarations?.agreeToPartnerTerms) {
    missing.push("Statutory Declaration 3: Agreement to Legal Partner Terms");
  }
  if (!declarations?.advocateConductAgreement) {
    missing.push("Statutory Declaration 4: Compliance with Bar Council Professional Conduct & Etiquette");
  }
  if (!declarations?.clientConfidentialityAgreement) {
    missing.push("Statutory Declaration 5: Adherence to Client Privilege & Confidentiality");
  }

  return {
    complete: missing.length === 0,
    missing,
  };
}

export function isLawyerWorkspaceUnlocked(input: {
  profile: LawyerProfileInput | null | undefined;
  verificationStatus?: string | null;
  userStatus?: string | null;
}): boolean {
  const check = isLawyerProfileComplete(input.profile);
  return (
    check.complete &&
    input.verificationStatus === "APPROVED" &&
    (input.userStatus === undefined || input.userStatus === "ACTIVE")
  );
}
