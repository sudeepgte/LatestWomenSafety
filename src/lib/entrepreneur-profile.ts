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

export type EntrepreneurProfessionalData = {
  personal: {
    portraitFileId: string;
    fullName: string;
    dob: string;
    designation: string;
    gender: "Female";
  };
  business: {
    businessName: string;
    category: string;
    description: string;
    experienceYears: number | null;
  };
  contact: {
    email: string;
    phone: string;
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
    aadhaarEncrypted: string;
    aadhaarMasked: string;
    panNumber: string;
    pitchDeckFileId: string;
    pitchDeckFileName: string;
    pitchDeckMimeType: string;
    showcaseFileIds: string[];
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
      aadhaarEncrypted: "",
      aadhaarMasked: "",
      panNumber: "",
      pitchDeckFileId: "",
      pitchDeckFileName: "",
      pitchDeckMimeType: "",
      showcaseFileIds: [],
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

  return {
    personal: { ...base.personal, ...(src.personal || {}), gender: "Female" },
    business: { ...base.business, ...(src.business || {}) },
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

  // Step 1: Personal
  const step1Ok =
    Boolean(data.personal.portraitFileId) &&
    data.personal.fullName.trim().length >= 2 &&
    Boolean(data.personal.dob);
  if (step1Ok) completedSections.push("Personal Information");
  else missing.push("Personal Information");

  // Step 2: Business
  const step2Ok =
    data.business.businessName.trim().length >= 2 &&
    Boolean(data.business.category) &&
    data.business.description.trim().length >= 10 &&
    typeof data.business.experienceYears === "number" &&
    data.business.experienceYears >= 0 &&
    data.business.experienceYears <= 60;
  if (step2Ok) completedSections.push("Business Information");
  else missing.push("Business Information");

  // Step 3: Contact
  const step3Ok =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact.email.trim()) &&
    /^\d{10}$/.test(data.contact.phone.replace(/\D/g, ""));
  if (step3Ok) completedSections.push("Contact Information");
  else missing.push("Contact Information");

  // Step 4: Location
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
  if (step4Ok) completedSections.push("Business Location");
  else missing.push("Business Location");

  // Step 5: Financial
  const hasUpi = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(data.financial.upiId.trim());
  const hasBank =
    Boolean(data.financial.bankName) &&
    data.financial.accountHolderName.trim().length >= 2 &&
    Boolean(data.financial.accountNumberEncrypted) &&
    /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(data.financial.ifscCode.trim()) &&
    data.financial.branchName.trim().length >= 2;
  const step5Ok =
    typeof data.financial.capitalRequiredInr === "number" &&
    data.financial.capitalRequiredInr >= 1000 &&
    typeof data.financial.expectedMonthlyRevenueInr === "number" &&
    data.financial.expectedMonthlyRevenueInr >= 100 &&
    (hasUpi || hasBank);
  if (step5Ok) completedSections.push("Financial & Disbursement Information");
  else missing.push("Financial & Disbursement Information");

  // Step 6: Documents
  const step6Ok = Boolean(data.documents.aadhaarEncrypted);
  if (step6Ok) completedSections.push("Verification Documents & Showcase");
  else missing.push("Verification Documents & Showcase");

  const percentage = Math.round((completedSections.length / 6) * 100);
  return {
    completedSections,
    percentage,
    readyToSubmit: completedSections.length === 6,
    missing,
  };
}
