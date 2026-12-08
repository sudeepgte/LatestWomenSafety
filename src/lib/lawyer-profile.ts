export interface LawyerProfileInput {
  practiceAreas?: string;
  barCouncilId?: string;
  qualifications?: string;
  experienceYears?: number;
  officeAddress?: string;
  city?: string;
  bio?: string;
  modes?: string;
  professionalData?: {
    personal?: { firstName?: string; lastName?: string; phone?: string; city?: string; email?: string };
    enrollment?: { stateBarCouncil?: string; enrollmentNumber?: string; enrollmentYear?: number; copNumber?: string; aibeStatus?: string };
    education?: { qualificationsList?: Array<{ degreeName?: string; university?: string; completionYear?: number }> };
    practice?: { primary?: string; bio?: string; servicesOffered?: string };
    experience?: { totalYears?: number; currentDesignation?: string; currentChambers?: string };
    courts?: { primaryCourts?: string[]; jurisdictionStates?: string[] };
    office?: { name?: string; address?: string; city?: string; pinCode?: string };
    consultation?: { modes?: string; feeOnline?: string; feeInPerson?: string };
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
  const hasStructuredData = Boolean(pData && Object.keys(pData).length > 0);
  const personal = pData?.personal;
  const enrollment = pData?.enrollment;
  const education = pData?.education;
  const practice = pData?.practice;
  const office = pData?.office;
  const consultation = pData?.consultation;
  const declarations = pData?.declarations;

  if (!hasStructuredData) {
    const barCouncilId = profile.barCouncilId?.trim();
    if (!barCouncilId || barCouncilId === "PENDING-BAR") missing.push("Bar Council Enrollment Number");
    if (!profile.qualifications?.trim()) missing.push("At least one Legal Qualification (e.g. LLB)");
    if (!profile.practiceAreas?.trim()) missing.push("Primary Practice Area");
    if (!profile.bio?.trim() || profile.bio.trim().length < 20) missing.push("Professional Biography (min 20 characters)");
    const mode = profile.modes || "BOTH";
    if (mode === "IN_PERSON" || mode === "BOTH") {
      if (!profile.officeAddress?.trim() || profile.officeAddress.trim() === "Chamber Address Pending") {
        missing.push("Chamber / Office Street Address (Required for In-Person Consultation)");
      }
      if (!profile.city?.trim()) missing.push("Office City");
    }
    return { complete: missing.length === 0, missing };
  }

  // Personal validation
  if (!personal?.firstName?.trim()) missing.push("First Name");
  if (!personal?.lastName?.trim()) missing.push("Last Name");
  if (!personal?.phone?.trim() || personal.phone.replace(/\D/g, "").length < 10) missing.push("Valid 10-digit Mobile Phone");

  // Enrollment validation
  const barCouncilId = enrollment?.enrollmentNumber?.trim() || profile.barCouncilId?.trim();
  if (!barCouncilId || barCouncilId === "PENDING-BAR") missing.push("Bar Council Enrollment Number");
  if (!enrollment?.stateBarCouncil?.trim()) missing.push("State Bar Council");

  // Legal Education validation
  if (!education?.qualificationsList || education.qualificationsList.length === 0) {
    if (!profile.qualifications?.trim()) missing.push("At least one Legal Qualification (e.g. LLB)");
  }

  // Practice & Scope validation
  const primaryPractice = practice?.primary?.trim() || profile.practiceAreas?.trim();
  if (!primaryPractice) missing.push("Primary Practice Area");
  const bio = practice?.bio?.trim() || profile.bio?.trim();
  if (!bio || bio.length < 20) missing.push("Professional Biography (min 20 characters)");

  // Conditional Office Requirements: In-person consultation requires chamber address
  const mode = consultation?.modes || profile.modes || "BOTH";
  if (mode === "IN_PERSON" || mode === "BOTH") {
    const address = office?.address?.trim() || profile.officeAddress?.trim();
    if (!address || address === "Chamber Address Pending") missing.push("Chamber / Office Street Address (Required for In-Person Consultation)");
    if (!office?.city?.trim() && !profile.city?.trim()) missing.push("Office City");
  }

  // Mandatory Declarations: Every single one of all 5 distinct declarations individually verified server-side
  if (!declarations?.accurateInfo) {
    missing.push("Statutory Declaration 1: Accuracy of Bar Council Credentials");
  }
  if (!declarations?.ownershipOfCredentials) {
    missing.push("Statutory Declaration 2: Sole Ownership & Authenticity of Certificates");
  }
  if (!declarations?.agreeToPartnerTerms) {
    missing.push("Statutory Declaration 3: Agreement to Legal Partner Terms");
  }
  if (declarations?.advocateConductAgreement === false) {
    missing.push("Statutory Declaration 4: Compliance with Bar Council Professional Conduct & Etiquette");
  }
  if (declarations?.clientConfidentialityAgreement === false) {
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
