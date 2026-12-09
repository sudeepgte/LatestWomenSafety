export const ENTREPRENEUR_CATEGORIES = [
  "Tea / Coffee Shop & Bakery",
  "Food & Catering Services",
  "Apparel, Textiles & Fashion",
  "Beauty, Salon & Wellness",
  "Handicrafts, Pottery & Arts",
  "Education, Daycare & Tutoring",
  "Tech, Digital & IT Services",
  "Retail & E-commerce",
  "Agriculture, Farming & Dairy",
  "Other Special Venture",
] as const;

export const ENTREPRENEUR_COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "United Arab Emirates",
  "Other Countries",
] as const;

export const ENTREPRENEUR_INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export const ENTREPRENEUR_BANKS = [
  "Airtel Payments Bank",
  "AU Small Finance Bank",
  "Axis Bank",
  "Bandhan Bank",
  "Bank of Baroda",
  "Bank of India",
  "Bank of Maharashtra",
  "Barclays",
  "Canara Bank",
  "Capital Small Finance Bank",
  "Central Bank of India",
  "Citibank",
  "City Union Bank",
  "CSB Bank",
  "DBS Bank",
  "DCB Bank",
  "Deutsche Bank",
  "Dhanlaxmi Bank",
  "Equitas Small Finance Bank",
  "ESAF Small Finance Bank",
  "Federal Bank",
  "Fincare Small Finance Bank",
  "Fino Payments Bank",
  "HDFC Bank",
  "HSBC",
  "ICICI Bank",
  "IDBI Bank",
  "IDFC First Bank",
  "India Post Payments Bank",
  "Indian Bank",
  "Indian Overseas Bank",
  "IndusInd Bank",
  "Jana Small Finance Bank",
  "Jammu & Kashmir Bank",
  "Jio Payments Bank",
  "Karnataka Bank",
  "Karur Vysya Bank",
  "Kotak Mahindra Bank",
  "Nainital Bank",
  "North East Small Finance Bank",
  "NSDL Payments Bank",
  "Paytm Payments Bank",
  "Punjab & Sind Bank",
  "Punjab National Bank",
  "RBL Bank",
  "South Indian Bank",
  "Standard Chartered",
  "State Bank of India",
  "Suryoday Small Finance Bank",
  "Tamilnad Mercantile Bank",
  "UCO Bank",
  "Ujjivan Small Finance Bank",
  "Union Bank of India",
  "Utkarsh Small Finance Bank",
  "Yes Bank",
] as const;

export const ENTREPRENEUR_QUALIFICATIONS = [
  "Secondary Education",
  "Higher Secondary Education",
  "Diploma",
  "Undergraduate Degree",
  "Postgraduate Degree",
  "Doctorate",
  "Professional Certification",
  "Self-taught / Independent Professional",
  "Other",
] as const;

export const ENTREPRENEUR_IDENTITY_PROOF_TYPES = [
  "Aadhaar Card",
  "PAN Card",
  "Passport",
  "Voter ID",
  "Driving License",
  "Other Government ID",
] as const;

export const PROPOSAL_BUSINESS_STAGES = [
  "Idea Stage",
  "Startup",
  "Early Revenue",
  "Established Business",
  "Expansion / Scaling",
] as const;

export const FUNDING_PURPOSES = [
  "Business Setup",
  "Equipment Purchase",
  "Inventory",
  "Working Capital",
  "Marketing",
  "Product Development",
  "Hiring",
  "Business Expansion",
  "Other",
] as const;

export type EntrepreneurProfessionalData = {
  personal: {
    portraitFileId: string;
    fullName: string;
    dob: string;
    designation: string;
    gender: string;
    introduction: string;
  };
  background: {
    highestQualification: string;
    customQualification: string;
    degreeOrCourse: string;
    institutionName: string;
    graduationYear: string;
    experienceYears: number | null;
    skills: string;
    industryExperience: string;
    previousEntrepreneurialExperience: string;
  };
  // Preserved legacy business fields (not collected during personal profile completion)
  business: {
    businessName: string;
    category: string;
    description: string;
    experienceYears: number | null;
  };
  contact: {
    email: string;
    phone: string;
    alternatePhone: string;
    whatsapp: string;
  };
  location: {
    country: string;
    state: string;
    city: string;
    customCity: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    googleMapsUrl: string;
    streetAddress: string;
  };
  // Preserved legacy financial fields (not collected during personal profile completion)
  financial: {
    capitalRequiredInr: number | null;
    expectedMonthlyRevenueInr: number | null;
    upiId: string;
    bankName: string;
    accountHolderName: string;
    accountNumberEncrypted: string;
    accountNumberMasked: string;
    ifscCode: string;
    branchName: string;
  };
  documents: {
    identityProofType: string;
    identityProofFileId: string;
    educationCertFileId: string;
    experienceCertFileId: string;
    certificationFileId: string;
    // Preserved legacy fields
    aadhaarEncrypted: string;
    aadhaarMasked: string;
    panNumber: string;
    pitchDeckFileId: string;
    pitchDeckFileName: string;
    pitchDeckMimeType: string;
    showcaseFileIds: string[];
  };
  declarations: {
    accuracyConfirmed: boolean;
    documentsAuthentic: boolean;
    termsAccepted: boolean;
    privacyAccepted: boolean;
  };
  meta: {
    currentStep: number;
    lastSavedAt?: string;
    submittedAt?: string;
    requiresReverification?: boolean;
  };
};

export function createEmptyEntrepreneurData(defaults?: {
  fullName?: string;
  email?: string;
  phone?: string;
}): EntrepreneurProfessionalData {
  return {
    personal: {
      portraitFileId: "",
      fullName: defaults?.fullName || "",
      dob: "",
      designation: "",
      gender: "Female",
      introduction: "",
    },
    background: {
      highestQualification: "",
      customQualification: "",
      degreeOrCourse: "",
      institutionName: "",
      graduationYear: "",
      experienceYears: null,
      skills: "",
      industryExperience: "",
      previousEntrepreneurialExperience: "",
    },
    business: {
      businessName: "",
      category: "",
      description: "",
      experienceYears: null,
    },
    contact: {
      email: defaults?.email || "",
      phone: defaults?.phone || "",
      alternatePhone: "",
      whatsapp: "",
    },
    location: {
      country: "India",
      state: "",
      city: "",
      customCity: "",
      pincode: "",
      latitude: null,
      longitude: null,
      googleMapsUrl: "",
      streetAddress: "",
    },
    financial: {
      capitalRequiredInr: null,
      expectedMonthlyRevenueInr: null,
      upiId: "",
      bankName: "",
      accountHolderName: "",
      accountNumberEncrypted: "",
      accountNumberMasked: "",
      ifscCode: "",
      branchName: "",
    },
    documents: {
      identityProofType: "",
      identityProofFileId: "",
      educationCertFileId: "",
      experienceCertFileId: "",
      certificationFileId: "",
      aadhaarEncrypted: "",
      aadhaarMasked: "",
      panNumber: "",
      pitchDeckFileId: "",
      pitchDeckFileName: "",
      pitchDeckMimeType: "",
      showcaseFileIds: [],
    },
    declarations: {
      accuracyConfirmed: false,
      documentsAuthentic: false,
      termsAccepted: false,
      privacyAccepted: false,
    },
    meta: {
      currentStep: 1,
    },
  };
}

export function mergeEntrepreneurProfile(
  raw: unknown,
  defaults?: { fullName?: string; email?: string; phone?: string },
): EntrepreneurProfessionalData {
  const base = createEmptyEntrepreneurData(defaults);
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Partial<EntrepreneurProfessionalData>;

  const mergedBusiness = { ...base.business, ...(src.business || {}) };
  const mergedBackground = {
    ...base.background,
    ...(src.background || {}),
  };
  if (mergedBackground.experienceYears === null && typeof mergedBusiness.experienceYears === "number") {
    mergedBackground.experienceYears = mergedBusiness.experienceYears;
  }

  return {
    personal: {
      ...base.personal,
      ...(src.personal || {}),
      gender: src.personal?.gender || "Female",
    },
    background: mergedBackground,
    business: mergedBusiness,
    contact: { ...base.contact, ...(src.contact || {}) },
    location: { ...base.location, ...(src.location || {}) },
    financial: { ...base.financial, ...(src.financial || {}) },
    documents: {
      ...base.documents,
      ...(src.documents || {}),
      showcaseFileIds: Array.isArray(src.documents?.showcaseFileIds)
        ? src.documents.showcaseFileIds.slice(0, 5)
        : [],
    },
    declarations: {
      ...base.declarations,
      ...(src.declarations || {}),
    },
    meta: { ...base.meta, ...(src.meta || {}) },
  };
}

export function maskAadhaar(aadhaar: string): string {
  const digits = aadhaar.replace(/\D/g, "");
  if (digits.length !== 12) return "";
  return `XXXX XXXX ${digits.slice(-4)}`;
}

export type EntrepreneurClientProfile = Omit<EntrepreneurProfessionalData, "financial" | "documents"> & {
  financial: Omit<EntrepreneurProfessionalData["financial"], "accountNumberEncrypted">;
  documents: Omit<EntrepreneurProfessionalData["documents"], "aadhaarEncrypted">;
};

export function sanitizeEntrepreneurProfileForClient(
  data: EntrepreneurProfessionalData,
): EntrepreneurClientProfile {
  const { accountNumberEncrypted: _acc, ...safeFinancial } = data.financial;
  const { aadhaarEncrypted: _aadhaar, ...safeDocuments } = data.documents;
  return {
    ...data,
    financial: safeFinancial,
    documents: safeDocuments,
  };
}

export type EntrepreneurProfileAssessment = {
  completedSections: string[];
  percentage: number;
  readyToSubmit: boolean;
  missing: string[];
};

export function assessEntrepreneurProfile(data: EntrepreneurProfessionalData): EntrepreneurProfileAssessment {
  const completedSections: string[] = [];
  const missing: string[] = [];

  // Section 1: Personal Information
  const step1Ok =
    Boolean(data.personal.portraitFileId) &&
    data.personal.fullName.trim().length >= 2 &&
    Boolean(data.personal.dob);
  if (step1Ok) completedSections.push("Personal Information");
  else missing.push("Personal Information");

  // Section 2: Education & Professional Background
  const hasLegacyExp = typeof data.business?.experienceYears === "number";
  const expYears = data.background.experienceYears ?? (hasLegacyExp ? data.business.experienceYears : null);
  const step2Ok =
    (Boolean(data.background.highestQualification) || Boolean(data.business?.businessName)) &&
    typeof expYears === "number" &&
    expYears >= 0 &&
    expYears <= 60;
  if (step2Ok) completedSections.push("Education & Professional Background");
  else missing.push("Education & Professional Background");

  // Section 3: Contact Information
  const step3Ok =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact.email.trim()) &&
    /^\d{10}$/.test(data.contact.phone.replace(/\D/g, ""));
  if (step3Ok) completedSections.push("Contact Information");
  else missing.push("Contact Information");

  // Section 4: Location Information
  const cityVal = data.location.city === "Other" ? data.location.customCity : data.location.city;
  const pincodeOk =
    data.location.country === "India"
      ? /^\d{6}$/.test(data.location.pincode.trim())
      : data.location.pincode.trim().length >= 3;
  const step4Ok =
    Boolean(data.location.country) &&
    Boolean(data.location.state) &&
    Boolean(cityVal?.trim()) &&
    pincodeOk &&
    data.location.streetAddress.trim().length >= 3;
  if (step4Ok) completedSections.push("Location Information");
  else missing.push("Location Information");

  // Section 5: Identity & Professional Verification Documents
  const step5Ok = Boolean(data.documents.identityProofFileId) || Boolean(data.documents.aadhaarEncrypted);
  if (step5Ok) completedSections.push("Identity & Verification Documents");
  else missing.push("Identity & Verification Documents");

  // Section 6: Declarations
  const step6Ok =
    (data.declarations.accuracyConfirmed &&
      data.declarations.documentsAuthentic &&
      data.declarations.termsAccepted &&
      data.declarations.privacyAccepted) ||
    Boolean(data.meta?.submittedAt);
  if (step6Ok) completedSections.push("Declarations & Review");
  else missing.push("Declarations & Review");

  const percentage = Math.round((completedSections.length / 6) * 100);
  return {
    completedSections,
    percentage,
    readyToSubmit: completedSections.length === 6,
    missing,
  };
}
