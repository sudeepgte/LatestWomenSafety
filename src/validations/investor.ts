import { z } from "zod";
import {
  COMMUNICATION_METHODS,
  INVESTMENT_APPROACHES,
  INVESTOR_BUSINESS_CATEGORIES,
  INVESTOR_BUSINESS_STAGES,
  INVESTOR_COUNTRIES,
  INVESTOR_TYPES,
  isOrganizationRequiredType,
} from "@/lib/investor-profile";

const NAME_REGEX = /^[\p{L}\s.'-]+$/u;
const INDIA_PHONE_REGEX = /^(\+91)?\d{10}$/;
const INTL_PHONE_REGEX = /^\+?[1-9]\d{6,14}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/i;
const TAX_ID_GENERAL_REGEX = /^[A-Z0-9-]{5,24}$/i;

export const investorOtpRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const investorOtpVerifySchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  code: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits."),
});

export const investorRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name cannot exceed 100 characters.")
      .refine((v) => NAME_REGEX.test(v), "Enter a valid full name without numbers-only or special symbols."),
    countryCode: z.string().trim().default("+91"),
    phone: z.string().trim().min(7, "Mobile number is required."),
    email: z.string().trim().email("Enter a valid email address."),
    emailVerificationToken: z.string().trim().min(10, "Verify your email with OTP first."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(64, "Password cannot exceed 64 characters.")
      .refine(
        (v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v),
        "Password must include uppercase, lowercase, number, and special character.",
      ),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the Terms & Conditions." }) }),
    acceptPrivacy: z.literal(true, { errorMap: () => ({ message: "You must accept the Privacy Policy." }) }),
  })
  .superRefine((val, ctx) => {
    const cleanPhone = val.phone.replace(/[\s()-]/g, "");
    if (val.countryCode === "+91" && !INDIA_PHONE_REGEX.test(cleanPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "Enter a valid 10-digit Indian mobile number.",
      });
    } else if (!INTL_PHONE_REGEX.test(cleanPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "Enter a valid mobile number.",
      });
    }
    if (val.password !== val.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

export const investorStep1Schema = z.object({
  portraitFileId: z.string().trim().min(1, "Profile photo is required."),
  fullName: z.string().trim().min(2, "Full name is required.").max(100),
  dob: z
    .string()
    .trim()
    .refine((v) => {
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return false;
      const now = new Date();
      const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      return d <= now && age >= 18;
    }, "You must be at least 18 years old with a valid date of birth."),
  gender: z.enum(["Female", "Male", "Non-binary", "Prefer not to say"]),
  designation: z.string().trim().min(2, "Designation is required.").max(100),
});

export const investorStep2Schema = z
  .object({
    investorType: z.enum(INVESTOR_TYPES),
    organizationName: z.string().trim().max(150).optional().default(""),
    registrationNumber: z.string().trim().max(80).optional().default(""),
    website: z
      .string()
      .trim()
      .optional()
      .default("")
      .refine((v) => !v || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v), "Enter a valid website URL (http:// or https://)."),
    introduction: z
      .string()
      .trim()
      .min(10, "Investor introduction must be at least 10 characters.")
      .max(2000, "Investor introduction cannot exceed 2,000 characters."),
  })
  .superRefine((val, ctx) => {
    if (isOrganizationRequiredType(val.investorType) && val.organizationName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["organizationName"],
        message: "Organization / Company name is required for the selected investor type.",
      });
    }
  });

export const investorStep3Schema = z.object({
  officialEmail: z.string().trim().email("Enter a valid official email."),
  primaryMobile: z.string().trim().min(10, "Enter a valid primary mobile number.").max(20),
  whatsappNumber: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => !v || v.replace(/\D/g, "").length >= 10, "Enter a valid WhatsApp number."),
  preferredCommunication: z.enum(COMMUNICATION_METHODS),
});

export const investorStep4Schema = z
  .object({
    country: z.enum(INVESTOR_COUNTRIES),
    state: z.string().trim().min(2, "State / Province is required.").max(100),
    city: z.string().trim().min(2, "City / District is required.").max(100),
    pincode: z.string().trim().min(3, "Pincode / ZIP is required.").max(16),
    streetAddress: z.string().trim().min(3, "Street address is required.").max(300),
    mapLat: z.string().trim().optional().default(""),
    mapLng: z.string().trim().optional().default(""),
  })
  .superRefine((val, ctx) => {
    if (val.country === "India" && !/^\d{6}$/.test(val.pincode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pincode"],
        message: "Indian Pincode must be exactly 6 numeric digits.",
      });
    }
    if (val.mapLat && (Number.isNaN(Number(val.mapLat)) || Number(val.mapLat) < -90 || Number(val.mapLat) > 90)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["mapLat"], message: "Invalid latitude." });
    }
    if (val.mapLng && (Number.isNaN(Number(val.mapLng)) || Number(val.mapLng) < -180 || Number(val.mapLng) > 180)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["mapLng"], message: "Invalid longitude." });
    }
  });

export const investorStep5Schema = z
  .object({
    minInvestmentInr: z.coerce.number().min(1000, "Minimum investment must be at least ₹1,000."),
    maxInvestmentInr: z.coerce.number().min(1000, "Maximum investment must be at least ₹1,000."),
    preferredCategories: z
      .array(z.enum(INVESTOR_BUSINESS_CATEGORIES))
      .min(1, "Select at least one preferred business category."),
    preferredLocations: z.array(z.string().trim().min(2)).min(1, "Select at least one preferred location."),
    preferredStages: z
      .array(z.enum(INVESTOR_BUSINESS_STAGES))
      .min(1, "Select at least one preferred business stage."),
    investmentExperienceYears: z.coerce.number().min(0).max(60),
    investmentApproach: z.enum(INVESTMENT_APPROACHES),
  })
  .superRefine((val, ctx) => {
    if (val.maxInvestmentInr < val.minInvestmentInr) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxInvestmentInr"],
        message: "Maximum investment must be greater than or equal to minimum investment.",
      });
    }
  });

export const investorStep6Schema = z.object({
  taxIdNumber: z
    .string()
    .trim()
    .refine(
      (v) => PAN_REGEX.test(v) || TAX_ID_GENERAL_REGEX.test(v),
      "Enter a valid PAN (e.g. ABCDE1234F) or Tax ID.",
    ),
  identityProofFileId: z.string().trim().min(1, "Identity proof is required."),
  companyRegistrationFileId: z.string().trim().optional().default(""),
  supportingDocFileIds: z.array(z.string().trim()).max(5).optional().default([]),
});

export const investorDraftSaveSchema = z.object({
  currentStep: z.number().int().min(1).max(7).optional(),
  personal: z.record(z.unknown()).optional(),
  organization: z.record(z.unknown()).optional(),
  contact: z.record(z.unknown()).optional(),
  location: z.record(z.unknown()).optional(),
  preferences: z.record(z.unknown()).optional(),
  documents: z.record(z.unknown()).optional(),
});
