import { z } from "zod";
import {
  ENTREPRENEUR_COUNTRIES,
  ENTREPRENEUR_IDENTITY_PROOF_TYPES,
  ENTREPRENEUR_QUALIFICATIONS,
} from "@/lib/entrepreneur-profile";

const NAME_REGEX = /^[\p{L}\p{N}\s.'-]+$/u;
const PHONE_10_REGEX = /^\d{10}$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/i;

export const entrepreneurOtpRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const entrepreneurOtpVerifySchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP."),
});

export const entrepreneurRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be under 80 characters.")
      .regex(NAME_REGEX, "Enter a valid full name."),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .refine((val) => PHONE_10_REGEX.test(val), "Enter a valid 10-digit mobile number."),
    email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(64, "Password cannot exceed 64 characters.")
      .refine(
        (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v),
        "Password must include uppercase, lowercase, number, and special character.",
      ),
    confirmPassword: z.string().min(1, "Confirm password is required."),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: "You must accept the Terms & Conditions." }),
    }),
    acceptPrivacy: z.literal(true, {
      errorMap: () => ({ message: "You must accept the Privacy Policy." }),
    }),
    emailVerificationToken: z.string().min(10, "Please verify your email with OTP first."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Password and Confirm Password do not match.",
    path: ["confirmPassword"],
  });

export const entrepreneurStep1Schema = z.object({
  portraitFileId: z.string().trim().min(1, "Profile photograph is required."),
  fullName: z.string().trim().min(2, "Full name is required.").max(80),
  dob: z
    .string()
    .trim()
    .min(1, "Date of birth is required.")
    .refine((val) => {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return false;
      const now = new Date();
      if (d > now) return false;
      const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      return age >= 18 && age <= 100;
    }, "Must be at least 18 years old with a valid past date of birth."),
  designation: z.string().trim().min(2, "Current professional designation is required.").max(100),
  gender: z.string().trim().min(1, "Gender is required.").default("Female"),
  introduction: z
    .string()
    .trim()
    .min(10, "Short professional introduction must be at least 10 characters.")
    .max(2000, "Professional introduction cannot exceed 2,000 characters."),
});

export const entrepreneurStep2Schema = z
  .object({
    highestQualification: z.enum(ENTREPRENEUR_QUALIFICATIONS, {
      errorMap: () => ({ message: "Select your highest educational qualification." }),
    }),
    customQualification: z.string().trim().max(120).optional().default(""),
    degreeOrCourse: z.string().trim().max(150).optional().default(""),
    institutionName: z.string().trim().max(150).optional().default(""),
    graduationYear: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => !v || /^\d{4}$/.test(v), "Graduation year must be a 4-digit year."),
    experienceYears: z.coerce
      .number()
      .int("Experience must be a whole number.")
      .min(0, "Experience must be between 0 and 60 years.")
      .max(60, "Experience must be between 0 and 60 years."),
    skills: z.string().trim().min(2, "Enter at least one professional skill.").max(500),
    industryExperience: z.string().trim().max(1000).optional().default(""),
    previousEntrepreneurialExperience: z.string().trim().max(1000).optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.highestQualification === "Other" && !val.customQualification.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Specify your qualification.",
        path: ["customQualification"],
      });
    }
  });

export const entrepreneurStep3Schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]/g, ""))
    .refine((val) => PHONE_10_REGEX.test(val), "Enter a valid 10-digit primary mobile number."),
  alternatePhone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]/g, ""))
    .refine((val) => val === "" || PHONE_10_REGEX.test(val), "Enter a valid 10-digit alternate mobile number.")
    .optional()
    .default(""),
  whatsapp: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]/g, ""))
    .refine((val) => val === "" || PHONE_10_REGEX.test(val), "Enter a valid 10-digit WhatsApp number.")
    .optional()
    .default(""),
});

export const entrepreneurStep4Schema = z
  .object({
    country: z.enum(ENTREPRENEUR_COUNTRIES, {
      errorMap: () => ({ message: "Select a country." }),
    }),
    state: z.string().trim().min(1, "State / Union Territory is required."),
    city: z.string().trim().min(1, "City / District is required."),
    customCity: z.string().trim().max(80).optional().default(""),
    pincode: z.string().trim().min(3, "Postal PIN / ZIP code is required."),
    latitude: z.number().nullable().optional().default(null),
    longitude: z.number().nullable().optional().default(null),
    googleMapsUrl: z.string().trim().max(500).optional().default(""),
    streetAddress: z.string().trim().min(3, "Address must be at least 3 characters.").max(300),
  })
  .superRefine((val, ctx) => {
    if (val.country === "India" && !/^\d{6}$/.test(val.pincode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Indian postal PIN code must be exactly 6 numeric digits.",
        path: ["pincode"],
      });
    }
    if (val.city === "Other" && !val.customCity.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter your city or town name.",
        path: ["customCity"],
      });
    }
  });

export const entrepreneurStep5Schema = z
  .object({
    identityProofType: z
      .enum(ENTREPRENEUR_IDENTITY_PROOF_TYPES)
      .optional()
      .default("Aadhaar Card"),
    identityProofFileId: z.string().trim().optional().default(""),
    educationCertFileId: z.string().trim().optional().default(""),
    experienceCertFileId: z.string().trim().optional().default(""),
    certificationFileId: z.string().trim().optional().default(""),
    hasLegacyIdentity: z.boolean().optional().default(false),
  })
  .superRefine((val, ctx) => {
    if (!val.identityProofFileId && !val.hasLegacyIdentity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Upload a valid government-issued identity proof document.",
        path: ["identityProofFileId"],
      });
    }
  });

export const entrepreneurStep6Schema = z.object({
  accuracyConfirmed: z.literal(true, {
    errorMap: () => ({ message: "Confirm that all personal information is accurate." }),
  }),
  documentsAuthentic: z.literal(true, {
    errorMap: () => ({ message: "Confirm that uploaded documents are authentic." }),
  }),
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: "Accept the Fight D Fear Entrepreneur Partner Terms." }),
  }),
  privacyAccepted: z.literal(true, {
    errorMap: () => ({ message: "Accept the Privacy & Verification Policies." }),
  }),
});

export const entrepreneurDraftSaveSchema = z.object({
  currentStep: z.number().int().min(1).max(7).optional(),
  personal: z.record(z.any()).optional(),
  background: z.record(z.any()).optional(),
  business: z.record(z.any()).optional(),
  contact: z.record(z.any()).optional(),
  location: z.record(z.any()).optional(),
  financial: z.record(z.any()).optional(),
  documents: z.record(z.any()).optional(),
  declarations: z.record(z.any()).optional(),
});

const UNSAFE_HTML_REGEX = /<script[\s\S]*?>|<\/script>|javascript:|onerror=|onload=/i;

function safeText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} cannot exceed ${max} characters.`)
    .refine((v) => !UNSAFE_HTML_REGEX.test(v), `${label} contains unsafe HTML or script content.`);
}

export const fullProposalSchema = z.object({
  id: z.string().optional(),
  title: safeText(5, 150, "Proposal Title"),
  businessName: safeText(2, 150, "Business Name"),
  category: z.string().trim().min(2, "Business Category is required."),
  summary: safeText(10, 3000, "Business Description"),
  overview: z.string().trim().max(3000).optional().default(""),
  problem: safeText(10, 2000, "Problem Being Addressed"),
  solution: safeText(10, 2000, "Proposed Product or Solution"),
  productService: z.string().trim().max(2000).optional().default(""),
  targetMarket: safeText(5, 1500, "Target Customers"),
  businessModel: safeText(2, 1500, "Revenue or Business Model"),
  stage: z.enum([
    "Idea Stage",
    "Startup",
    "Early Revenue",
    "Early Growth",
    "Established Business",
    "Expansion / Scaling",
    "IDEA",
    "EARLY",
    "GROWTH",
    "ESTABLISHED",
  ]),
  businessLocation: z.string().trim().max(200).optional().default(""),
  yearEstablished: z.string().trim().max(20).optional().default(""),
  website: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), "Enter a valid website URL (http:// or https://)."),
  teamSize: z.string().trim().max(50).optional().default(""),
  fundingInr: z.coerce
    .number()
    .min(1000, "Funding amount required must be at least ₹1,000.")
    .max(500000000, "Exceeds maximum configurable funding limit."),
  fundingPurposes: z.array(z.string().trim()).optional().default([]),
  currentRevenueInr: z.coerce.number().min(0, "Current revenue cannot be negative.").optional().default(0),
  expectedMonthlyRevenueInr: z.coerce.number().min(0, "Expected monthly revenue cannot be negative.").optional().default(0),
  existingInvestmentInr: z.coerce.number().min(0, "Existing investment cannot be negative.").optional().default(0),
  useOfFunds: safeText(10, 2000, "Proposed Fund Utilization"),
  projections: z.string().trim().max(2000).optional().default(""),
  revenueModel: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .default("")
    .refine(
      (v) => !v || !/guaranteed\s+returns?/i.test(v),
      "Investment terms must not promise guaranteed returns.",
    ),
  investmentApproach: z
    .enum(["Equity", "Debt", "Revenue Sharing", "Other / To Be Discussed"])
    .optional()
    .default("Equity"),
  allowMultipleInvestors: z.boolean().optional().default(true),
  team: z.string().trim().max(2000).optional().default(""),
  pitchDeckFileId: z.string().trim().optional().default(""),
  supportingDocIds: z.array(z.string()).max(10).optional().default([]),
  imageFileIds: z.array(z.string()).max(8).optional().default([]),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), "Enter a valid video URL."),
  visibility: z.enum(["PUBLIC", "RESTRICTED"]).optional().default("PUBLIC"),
  submit: z.boolean().default(false),
}).superRefine((val, ctx) => {
  if (val.submit && !val.pitchDeckFileId.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Business Pitch Deck is required before submitting.",
      path: ["pitchDeckFileId"],
    });
  }
});

export const expressInterestSchema = z.object({
  proposedAmountInr: z.coerce.number().min(0).optional(),
  investmentApproach: z
    .enum(["Equity", "Debt", "Revenue Sharing", "Other / To Be Discussed"])
    .optional()
    .default("Other / To Be Discussed"),
  message: z
    .string()
    .trim()
    .max(2000, "Message cannot exceed 2,000 characters.")
    .refine((v) => !UNSAFE_HTML_REGEX.test(v), "Message contains unsafe HTML or script content.")
    .optional()
    .default("Interested in exploring this business proposal."),
  preferredDiscussionMethod: z
    .enum(["Video Call", "Phone Call", "In-Person (Admin Mediated)", "Platform Chat"])
    .optional()
    .default("In-Person (Admin Mediated)"),
  additionalMessage: z.string().trim().max(1000).optional().default(""),
});

export const agreementCreateSchema = z.object({
  agreedAmountInr: z.coerce.number().min(1000),
  investmentType: z.enum(["Equity", "Debt", "Revenue Sharing", "Other / To Be Discussed"]),
  termsSummary: safeText(20, 4000, "Agreement Terms Summary"),
  documentFileId: z.string().trim().optional(),
});

export const refundDisputeSchema = z.object({
  type: z.enum(["REFUND", "DISPUTE"]),
  reason: safeText(10, 2000, "Reason"),
  amountInr: z.coerce.number().min(1).optional(),
});
