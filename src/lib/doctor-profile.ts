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
  const basicOk = (
    profile.specialization.trim().length >= 2 &&
    profile.qualifications.trim().length >= 2 &&
    profile.registrationNumber.trim().length >= 3 &&
    Number.isInteger(profile.experienceYears) &&
    profile.experienceYears >= 0 &&
    profile.experienceYears <= 60 &&
    profile.clinicName.trim().length >= 2 &&
    profile.clinicAddress.trim().length >= 5 &&
    profile.city.trim().length >= 2 &&
    profile.bio.trim().length >= 20 &&
    profile.feeInPersonMinor >= 0 &&
    profile.feeOnlineMinor >= 0 &&
    ["ONLINE", "IN_PERSON", "BOTH"].includes(profile.modes)
  );
  if (!basicOk) return false;

  // If professionalData is present, validate mandatory declarations & sections
  if (profile.professionalData && typeof profile.professionalData === "object") {
    const data = profile.professionalData as Record<string, unknown>;
    const declarations = data.declarations as Record<string, unknown> | undefined;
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
