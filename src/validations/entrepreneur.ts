import { z } from "zod";
import { ENTREPRENEUR_CATEGORIES, ENTREPRENEUR_COUNTRIES } from "@/lib/entrepreneur-profile";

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
  portraitFileId: z.string().trim().min(1, "Founder Portrait / Venture Logo is required."),
  fullName: z.string().trim().min(2, "Full name is required.").max(80),
  dob: z
    .string()
    .trim()
    .min(1, "Date of birth is required.")
    .refine((val) => {
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return false;
      const now = new Date();
      const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      return age >= 18 && age <= 100;
    }, "Founder must be at least 18 years old."),
  designation: z.string().trim().max(80).optional().default(""),
  gender: z.literal("Female").default("Female"),
});

export const entrepreneurStep2Schema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, "Business / Venture Name must be at least 2 characters.")
    .max(120),
  category: z.enum(ENTREPRENEUR_CATEGORIES, {
    errorMap: () => ({ message: "Select a valid business category." }),
  }),
  description: z
    .string()
    .trim()
    .min(10, "Business description must be at least 10 characters.")
    .max(4000),
  experienceYears: z.coerce
    .number()
    .int("Experience must be a whole number.")
    .min(0, "Experience must be between 0 and 60 years.")
    .max(60, "Experience must be between 0 and 60 years."),
});

export const entrepreneurStep3Schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid official email address."),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]/g, ""))
    .refine((val) => PHONE_10_REGEX.test(val), "Enter a valid 10-digit primary mobile number."),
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
    state: z.string().trim().min(1, "State / Province / UT is required."),
    city: z.string().trim().min(1, "City / District is required."),
    customCity: z.string().trim().max(80).optional().default(""),
    pincode: z.string().trim().min(3, "Postal Pincode / ZIP is required."),
    latitude: z.number().nullable().optional().default(null),
    longitude: z.number().nullable().optional().default(null),
    googleMapsUrl: z.string().trim().max(500).optional().default(""),
    streetAddress: z.string().trim().min(3, "Street Address must be at least 3 characters.").max(300),
  })
  .superRefine((val, ctx) => {
    if (val.country === "India" && !/^\d{6}$/.test(val.pincode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Indian postal pincode must be exactly 6 numeric digits.",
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
    capitalRequiredInr: z.coerce
      .number()
      .min(1000, "Investment / Capital Required must be at least ₹1,000."),
    expectedMonthlyRevenueInr: z.coerce
      .number()
      .min(100, "Expected Monthly Revenue must be at least ₹100."),
    upiId: z.string().trim().optional().default(""),
    bankName: z.string().trim().optional().default(""),
    accountHolderName: z.string().trim().optional().default(""),
    accountNumber: z.string().trim().optional().default(""),
    confirmAccountNumber: z.string().trim().optional().default(""),
    ifscCode: z.string().trim().optional().default(""),
    branchName: z.string().trim().optional().default(""),
    hasSavedAccountNumber: z.boolean().optional().default(false),
  })
  .superRefine((val, ctx) => {
    const upiEntered = val.upiId.trim().length > 0;
    const bankAnyEntered = Boolean(
      val.bankName ||
        val.accountHolderName ||
        val.accountNumber ||
        val.confirmAccountNumber ||
        val.ifscCode ||
        val.branchName,
    );

    if (!upiEntered && !bankAnyEntered && !val.hasSavedAccountNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide either a valid UPI ID or complete Bank Account details.",
        path: ["upiId"],
      });
      return;
    }

    if (upiEntered && !UPI_REGEX.test(val.upiId.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid UPI ID (e.g. name@bank).",
        path: ["upiId"],
      });
    }

    if (bankAnyEntered) {
      if (!val.bankName) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bank name is required.", path: ["bankName"] });
      }
      if (!val.accountHolderName || val.accountHolderName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Account holder name is required.",
          path: ["accountHolderName"],
        });
      }
      if (!val.hasSavedAccountNumber || val.accountNumber.length > 0) {
        if (!/^\d{9,18}$/.test(val.accountNumber)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Account number must be 9 to 18 digits.",
            path: ["accountNumber"],
          });
        }
        if (val.accountNumber !== val.confirmAccountNumber) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Account number and Confirm Account Number do not match.",
            path: ["confirmAccountNumber"],
          });
        }
      }
      if (!IFSC_REGEX.test(val.ifscCode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a valid 11-character IFSC code (e.g. SBIN0001234).",
          path: ["ifscCode"],
        });
      }
      if (!val.branchName || val.branchName.length < 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Branch name is required.", path: ["branchName"] });
      }
    }
  });

export const entrepreneurStep6Schema = z
  .object({
    aadhaarNumber: z.string().trim().optional().default(""),
    hasSavedAadhaar: z.boolean().optional().default(false),
    panNumber: z.string().trim().optional().default(""),
    pitchDeckFileId: z.string().trim().optional().default(""),
    pitchDeckFileName: z.string().trim().optional().default(""),
    pitchDeckMimeType: z.string().trim().optional().default(""),
    showcaseFileIds: z.array(z.string()).max(5, "Maximum 5 showcase photos allowed.").optional().default([]),
  })
  .superRefine((val, ctx) => {
    if (!val.hasSavedAadhaar || val.aadhaarNumber.length > 0) {
      if (!/^\d{12}$/.test(val.aadhaarNumber.replace(/\s+/g, ""))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Aadhaar number must be exactly 12 numeric digits.",
          path: ["aadhaarNumber"],
        });
      }
    }
    if (val.panNumber && !PAN_REGEX.test(val.panNumber)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-character PAN (e.g. ABCDE1234F).",
        path: ["panNumber"],
      });
    }
  });

export const entrepreneurDraftSaveSchema = z.object({
  currentStep: z.number().int().min(1).max(7).optional(),
  personal: z.record(z.any()).optional(),
  business: z.record(z.any()).optional(),
  contact: z.record(z.any()).optional(),
  location: z.record(z.any()).optional(),
  financial: z.record(z.any()).optional(),
  documents: z.record(z.any()).optional(),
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
  overview: safeText(10, 3000, "Business Overview"),
  problem: safeText(20, 2000, "Problem Statement"),
  solution: safeText(20, 2000, "Proposed Solution"),
  productService: safeText(10, 2000, "Product / Service Details"),
  targetMarket: safeText(10, 1500, "Target Market"),
  businessModel: safeText(2, 1000, "Business Model"),
  stage: z.enum(["Idea Stage", "Startup", "Early Growth", "Established Business", "IDEA", "EARLY", "GROWTH", "ESTABLISHED"]),
  fundingInr: z.coerce.number().min(1000, "Funding required must be at least ₹1,000.").max(500000000, "Exceeds maximum configurable funding limit."),
  currentRevenueInr: z.coerce.number().min(0, "Current revenue cannot be negative.").default(0),
  expectedMonthlyRevenueInr: z.coerce.number().min(100, "Expected monthly revenue must be at least ₹100."),
  useOfFunds: safeText(20, 2000, "Use of Funds"),
  projections: safeText(10, 2000, "Expected Growth"),
  revenueModel: safeText(10, 2000, "Proposed Investment Terms").refine(
    (v) => !/guaranteed\s+returns?/i.test(v),
    "Investment terms must not promise guaranteed returns.",
  ),
  investmentApproach: z.enum(["Equity", "Debt", "Revenue Sharing", "Other / To Be Discussed"]).default("Equity"),
  allowMultipleInvestors: z.boolean().default(true),
  team: safeText(10, 2000, "Founder / Team Experience"),
  pitchDeckFileId: z.string().trim().min(1, "Pitch Deck is required."),
  supportingDocIds: z.array(z.string()).max(10).optional().default([]),
  imageFileIds: z.array(z.string()).max(8).optional().default([]),
  videoUrl: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), "Enter a valid video URL."),
  visibility: z.enum(["PUBLIC", "RESTRICTED"]).default("PUBLIC"),
  submit: z.boolean().default(false),
});

export const expressInterestSchema = z.object({
  proposedAmountInr: z.coerce.number().min(1000, "Proposed investment amount must be at least ₹1,000."),
  investmentApproach: z.enum(["Equity", "Debt", "Revenue Sharing", "Other / To Be Discussed"]),
  message: safeText(10, 2000, "Investor Message"),
  preferredDiscussionMethod: z.enum(["Video Call", "Phone Call", "In-Person (Admin Mediated)", "Platform Chat"]),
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
