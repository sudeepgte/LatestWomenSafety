export const DOCTOR_EXPERIENCE_MIN = 0;
export const DOCTOR_EXPERIENCE_MAX = 60;
export const DOCTOR_QUALIFICATION_MIN_YEAR = 1900;

export type DoctorAvailabilitySlot = {
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
};

export type DoctorDaySchedule = {
  day: string; // MONDAY..SUNDAY
  enabled: boolean;
  slots: DoctorAvailabilitySlot[];
};

export type DoctorProfessionalData = {
  schemaVersion?: number;
  isDraft?: boolean;
  lastSavedAt?: string;
  approvalPopupSeen?: boolean;
  personal?: {
    doctorName?: string;
    firstName?: string;
    middleName?: string;
    lastName?: string;
    displayName?: string;
    phone?: string;
    alternatePhone?: string;
    gender?: string;
    avatarFileId?: string;
    languages?: string[];
  };
  registration?: {
    category?: string;
    authority?: string;
    councilState?: string;
    registrationNumber?: string;
    registrationYear?: number;
    registrationType?: string;
  };
  education?: {
    primaryDegree?: string;
    qualificationsList?: Array<{
      id?: string;
      degreeName: string;
      stream?: string;
      university?: string;
      college?: string;
      country?: string;
      completionYear?: number;
    }>;
  };
  specialization?: {
    primary?: string;
    additional?: string[];
    services?: string[];
    bio?: string;
  };
  experience?: {
    totalYears?: number;
    currentDesignation?: string;
    currentHospital?: string;
  };
  clinic?: {
    name?: string;
    address?: string;
    country?: string;
    state?: string;
    district?: string;
    city?: string;
    pinCode?: string;
    latitude?: number | null;
    longitude?: number | null;
    mapAddress?: string;
    googleMapsUrl?: string;
  };
  consultation?: {
    modes?: "ONLINE" | "IN_PERSON" | "BOTH";
    selectedModes?: string[]; // ["VIDEO", "CHAT", "IN_PERSON"]
    feeInPerson?: string;
    feeOnline?: string;
    feeChat?: string;
    durationMinutes?: number;
    bufferMinutes?: number;
    breakStart?: string;
    breakEnd?: string;
    autoConfirm?: boolean;
    emergencyAvailable?: boolean;
    schedule?: DoctorDaySchedule[];
    blockedDates?: string[];
  };
  documents?: {
    governmentIdFileId?: string;
    registrationCertFileId?: string;
    medicalLicenseFileId?: string;
    idProofFileId?: string;
    degreeCertFileId?: string;
    uploadedDocumentIds?: string[];
  };
  gallery?: {
    images?: Array<{
      fileId: string;
      cover?: boolean;
      caption?: string;
    }>;
  };
  payout?: {
    upiId?: string;
    accountType?: "SAVINGS" | "CURRENT";
    accountHolderName?: string;
    bankName?: string;
    branchName?: string;
    accountNumberEncrypted?: string;
    accountNumberMasked?: string;
    ifscCode?: string;
  };
  declarations?: {
    accurateInfo?: boolean;
    ownershipOfCredentials?: boolean;
    agreeToPartnerTerms?: boolean;
    understandVerificationPolicy?: boolean;
  };
  availabilityStatus?: {
    manualOnline?: boolean;
    updatedAt?: string;
  };
};

export function isDoctorProfileComplete(profile: {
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
} | null) {
  if (!profile) return false;
  const basicOk =
    profile.specialization.trim().length >= 2 &&
    profile.qualifications.trim().length >= 2 &&
    profile.registrationNumber.trim().length >= 3 &&
    profile.registrationNumber.trim().length <= 60 &&
    Number.isInteger(profile.experienceYears) &&
    profile.experienceYears >= 0 &&
    profile.experienceYears <= 60 &&
    profile.clinicName.trim().length >= 2 &&
    profile.clinicAddress.trim().length >= 5 &&
    profile.city.trim().length >= 2 &&
    profile.bio.trim().length >= 20 &&
    profile.feeInPersonMinor >= 0 &&
    profile.feeOnlineMinor >= 0 &&
    ["ONLINE", "IN_PERSON", "BOTH"].includes(profile.modes);

  if (!basicOk) return false;

  if (profile.professionalData && typeof profile.professionalData === "object") {
    const data = profile.professionalData as DoctorProfessionalData;
    if (data.isDraft === true) return false;

    if (data.schemaVersion === 2) {
      if (profile.bio.trim().length < 50) return false;
      if (!data.personal?.languages || data.personal.languages.length === 0) return false;
      if (!data.specialization?.services || data.specialization.services.length === 0) return false;
      if (!data.consultation?.selectedModes || data.consultation.selectedModes.length === 0) return false;
      if (!data.payout?.upiId || !data.payout?.accountHolderName || !data.payout?.accountNumberMasked) return false;
    }

    const declarations = data.declarations;
    if (declarations) {
      if (
        declarations.accurateInfo !== true ||
        declarations.agreeToPartnerTerms !== true ||
        declarations.understandVerificationPolicy !== true
      ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Resolves the appropriate Doctor Portal destination based on profile completeness,
 * verification status, and account status, bypassing the generic Partner Overview page.
 */
export function resolveDoctorPortalHref(input: {
  profileComplete?: boolean;
  verificationStatus?: string | null;
  userStatus?: string | null;
}): string {
  const { profileComplete, verificationStatus, userStatus } = input;
  if (verificationStatus === "APPROVED" && userStatus === "ACTIVE") {
    return "/doctors/dashboard";
  }
  if (verificationStatus === "REJECTED" || userStatus === "SUSPENDED") {
    return "/doctors/verification-status";
  }
  if (verificationStatus === "CHANGES_REQUESTED" || !profileComplete) {
    return "/doctors/profile-completion";
  }
  return "/doctors/verification-status";
}
