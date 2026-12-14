import { z } from "zod";
import { SELF_SERVE_ROLES } from "@/lib/rbac";
import { PORTAL_KEYS } from "@/lib/portal-auth";

// Name regex supporting legitimate Unicode letters, accented characters, spaces, hyphens, periods, and apostrophes
export const NAME_REGEX = /^[\p{L}\p{M}]+(?:\.|\. )?(?:['\.\-\s][\p{L}\p{M}]+)*\.?$/u;

// Indian mobile regex: starts with +91 (optional) followed by 6, 7, 8, or 9 and 9 digits (total 10 digits)
export const INDIAN_PHONE_REGEX = /^(?:\+91|91)?[6789]\d{9}$/;

// International mobile regex: +country_code followed by 6 to 14 digits
export const INTERNATIONAL_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

const DOCTOR_PASSWORD_SPECIAL_REGEX = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/;

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Full Name is required.")
      .min(2, "Full Name must be at least 2 characters.")
      .max(80, "Full Name must be 80 characters or fewer."),
    email: z
      .string()
      .trim()
      .min(1, "Email Address is required.")
      .email("Enter a valid email address.")
      .max(160),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .optional(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters.")
      .max(72, "Password must be 72 characters or fewer."),
    confirmPassword: z.string().optional(),
    emailVerificationToken: z.string().optional(),
    centreName: z.string().trim().max(120).optional(),
    role: z.enum(SELF_SERVE_ROLES),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Accept the terms to create an account." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.role === "DOCTOR") {
      if (!/^[\p{L}\s.'-]+$/u.test(data.name) && !NAME_REGEX.test(data.name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["name"],
          message: "Please enter a valid full name.",
        });
      }
      if (!data.phone || data.phone.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Mobile number is required.",
        });
      } else if (!/^\d{10}$/.test(data.phone)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Enter a valid 10-digit mobile number.",
        });
      }
      if (!/\d/.test(data.password) || !DOCTOR_PASSWORD_SPECIAL_REGEX.test(data.password)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "At least 6 characters, including a number and a special character (!@#$%^&*)",
        });
      }
      if (!data.confirmPassword || data.confirmPassword.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmPassword"],
          message: "Confirm password is required.",
        });
      } else if (data.confirmPassword !== data.password) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmPassword"],
          message: "Password and Confirm Password do not match.",
        });
      }
      if (!data.emailVerificationToken || data.emailVerificationToken.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["emailVerificationToken"],
          message: "Please verify your email address with OTP before completing registration.",
        });
      }
    } else {
      if (!NAME_REGEX.test(data.name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["name"],
          message: "Please enter a valid name. Numbers and special characters are not allowed.",
        });
      }
      if (data.phone && data.phone.length > 0) {
        const clean = data.phone.replace(/\s+/g, "");
        if (!INDIAN_PHONE_REGEX.test(clean) && !INTERNATIONAL_PHONE_REGEX.test(clean) && !/^\+?[0-9]{10,15}$/.test(clean)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["phone"],
            message: "Enter a valid mobile number (e.g. 10 digits starting with 6-9 for India).",
          });
        }
      }
      if (data.password.length < 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "Password must be at least 10 characters.",
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email or registered phone number."),
  password: z.string().min(1, "Enter your password."),
  portal: z.enum(PORTAL_KEYS).optional(),
});

export const otpRequestSchema = z.object({
  email: z.string().trim().email(),
  purpose: z.enum(["verify-email"]),
});

export const otpVerifySchema = z.object({
  email: z.string().trim().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."),
  purpose: z.enum(["verify-email"]),
});

export const doctorOtpRequestSchema = z.object({
  email: z.string().trim().min(1, "Email Address is required.").email("Enter a valid email address.").max(160),
});

export const doctorOtpVerifySchema = z.object({
  email: z.string().trim().min(1, "Email Address is required.").email("Enter a valid email address.").max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP."),
});

export const userOtpRequestSchema = doctorOtpRequestSchema;
export const userOtpVerifySchema = doctorOtpVerifySchema;
export const lawyerOtpRequestSchema = doctorOtpRequestSchema;
export const lawyerOtpVerifySchema = doctorOtpVerifySchema;
export const trainerOtpRequestSchema = doctorOtpRequestSchema;
export const trainerOtpVerifySchema = doctorOtpVerifySchema;
export const glowOtpRequestSchema = doctorOtpRequestSchema;
export const glowOtpVerifySchema = doctorOtpVerifySchema;

export const glowRegisterSchema = z
  .object({
    providerType: z.enum(["SALON", "INDEPENDENT"]),
    salonName: z.string().trim().max(120).optional(),
    name: z.string().trim().min(2).max(80).regex(/^[\p{L}\s.'-]+$/u, "Please enter a valid name."),
    email: z.string().trim().email().max(160),
    phone: z.string().trim().transform((val) => val.replace(/[\s()-]/g, "")).refine((val) => /^[6-9]\d{9}$/.test(val), "Enter a valid 10-digit Indian mobile number."),
    password: z.string().min(6).max(72).refine((val) => /\d/.test(val) && /[!@#$%^&*]/.test(val), "At least 6 characters, including a number and a special character."),
    confirmPassword: z.string().min(1),
    emailVerificationToken: z.string().min(1),
    acceptTerms: z.literal(true),
    acceptPrivacy: z.literal(true),
  })
  .superRefine((data, ctx) => {
    if (data.providerType === "SALON" && (!data.salonName || data.salonName.trim().length < 2)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salonName"], message: "Enter the salon or business name." });
    }
    if (data.confirmPassword !== data.password) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "Password and Confirm Password do not match." });
    }
  });
export const centreOtpRequestSchema = doctorOtpRequestSchema;
export const centreOtpVerifySchema = doctorOtpVerifySchema;

export const BAR_COUNCIL_ID_REGEX = /^[A-Z]{1,6}(?:\/|-)\d{1,7}[A-Z]?(?:\/|-)\d{4}$/i;
export const LAWYER_INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export const trainerRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Trainer Name is required.")
      .min(2, "Trainer Name must be at least 2 characters.")
      .max(80, "Trainer Name must be 80 characters or fewer.")
      .regex(/^[\p{L}\s.'-]+$/u, "Please enter a valid name."),
    email: z
      .string()
      .trim()
      .min(1, "Email Address is required.")
      .email("Enter a valid email address.")
      .max(160),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .refine((val) => /^\d{10}$/.test(val), "Enter a valid 10-digit mobile number."),
    password: z
      .string()
      .min(6, "At least 6 characters, including a number and a special character (!@#$%^&*)")
      .max(72, "Password must be 72 characters or fewer.")
      .refine(
        (val) => /\d/.test(val) && /[!@#$%^&*]/.test(val),
        "At least 6 characters, including a number and a special character (!@#$%^&*)",
      ),
    confirmPassword: z.string().min(1, "Confirm Password is required."),
    emailVerificationToken: z.string().min(1, "Please verify your email address with OTP before creating your account."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must agree to the Terms & Conditions and Privacy Policy." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Password and Confirm Password do not match.",
      });
    }
  });

export const lawyerRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Lawyer Name is required.")
      .min(2, "Lawyer Name must be at least 2 characters.")
      .max(80, "Lawyer Name must be 80 characters or fewer.")
      .regex(/^[\p{L}\s.'-]+$/u, "Please enter a valid lawyer name.")
      .refine((val) => val.replace(/[\s.'-]/g, "").length >= 2, "Please enter a valid lawyer name."),
    barCouncilId: z
      .string()
      .trim()
      .transform((val) => val.replace(/\s+/g, "").toUpperCase())
      .refine((val) => val.length > 0, "Bar Council Enrollment ID is required.")
      .refine(
        (val) => BAR_COUNCIL_ID_REGEX.test(val),
        "Enter a valid Bar Council Enrollment ID (e.g. MAH/1234/2020, D/456/2019, KAR/789/2021).",
      )
      .refine((val) => {
        const parts = val.split(/[\/-]/);
        const year = Number(parts[parts.length - 1]);
        const currentYear = new Date().getFullYear();
        return Number.isInteger(year) && year >= 1950 && year <= currentYear;
      }, "Bar Council enrollment year cannot be in the future or before 1950."),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .refine((val) => LAWYER_INDIAN_MOBILE_REGEX.test(val), "Please enter a valid 10-digit mobile number."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "Email is required.")
      .email("Enter a valid email address.")
      .max(160),
    password: z
      .string()
      .min(6, "At least 6 characters, including a number and a special character (!@#$%^&*)")
      .max(72, "Password must be 72 characters or fewer.")
      .refine(
        (val) => /\d/.test(val) && /[!@#$%^&*]/.test(val),
        "At least 6 characters, including a number and a special character (!@#$%^&*)",
      ),
    confirmPassword: z.string().min(1, "Confirm Password is required."),
    emailVerificationToken: z.string().min(1, "Please verify your email address with OTP before creating your account."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must agree to the Terms & Conditions and Privacy Policy." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Password and Confirm Password do not match.",
      });
    }
  });

export function isAtLeast12YearsOld(dobStr: string): boolean {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const minDate = new Date(now.getFullYear() - 12, now.getMonth(), now.getDate());
  return dob <= minDate;
}

export const userRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Full Name is required.")
      .min(2, "Full Name must be at least 2 characters.")
      .max(80, "Full Name must be 80 characters or fewer.")
      .regex(/^[\p{L}\s.'-]+$/u, "Please enter a valid full name."),
    email: z
      .string()
      .trim()
      .min(1, "Email Address is required.")
      .email("Enter a valid email address.")
      .max(160),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .refine((val) => /^\d{10}$/.test(val), "Enter a valid 10-digit phone number."),
    city: z.string().trim().min(2, "City / Location is required.").max(160),
    latitude: z.number().nullable().optional(),
    longitude: z.number().nullable().optional(),
    mapAddress: z.string().trim().max(300).optional(),
    womenEligibilityConfirmed: z.literal(true, {
      errorMap: () => ({ message: "Please confirm your membership eligibility to continue." }),
    }),
    gender: z.string().trim().max(60).optional(),
    dateOfBirth: z.string().trim().optional().or(z.literal("")),
    password: z
      .string()
      .min(6, "Min 6 characters with a number and special character (!@#$%^&*)")
      .max(72, "Password must be 72 characters or fewer.")
      .refine(
        (val) => /\d/.test(val) && /[!@#$%^&*]/.test(val),
        "Min 6 characters with a number and special character (!@#$%^&*)",
      ),
    confirmPassword: z.string().min(1, "Confirm Password is required."),
    emailVerificationToken: z.string().min(1, "Please verify your email address with OTP before creating your account."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must agree to the Terms & Conditions and Privacy Policy." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Password and Confirm Password do not match.",
      });
    }
    if (data.dateOfBirth) {
      if (!isValidPastDob(data.dateOfBirth)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dateOfBirth"],
          message: "Please enter a valid date of birth.",
        });
      } else if (!isAtLeast12YearsOld(data.dateOfBirth)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dateOfBirth"],
          message: "You must be at least 12 years old to register.",
        });
      }
    }
  });

export const forgotSchema = z.object({
  email: z.string().trim().email(),
  resetPath: z.enum(["/reset-password", "/doctors/reset-password", "/fitness/trainer/reset-password"]).optional(),
});

export const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(6).max(72),
});

function isValidPastDob(dobStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return false;
  const [y, m, d] = dobStr.split("-").map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getUTCFullYear() !== y ||
    dob.getUTCMonth() !== m - 1 ||
    dob.getUTCDate() !== d
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return dob <= todayUtc;
}

export const profileSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full Name must be at least 2 characters.")
    .max(80, "Full Name must be 80 characters or fewer.")
    .regex(NAME_REGEX, "Please enter a valid name using letters, spaces, hyphens, or apostrophes."),
  phone: z.string().trim().transform((v) => v.replace(/[\s()-]/g, "")).refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a valid 10-digit phone number.").optional().or(z.literal("")),
  city: z.string().trim().max(160).optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  mapAddress: z.string().trim().max(300).optional(),
  gender: z.enum(["Female", "Other"]).optional(),
  dateOfBirth: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidPastDob(v), "Date of birth must be a valid past date.")
    .refine((v) => v === "" || isAtLeast12YearsOld(v), "User must be at least 12 years old.")
    .optional()
    .or(z.literal("")),
  bio: z.string().trim().max(1000).optional(),
  avatarKey: z.string().trim().max(120).optional().nullable(),
  emergencyName: z
    .string()
    .trim()
    .max(80, "Emergency contact name must be 80 characters or fewer.")
    .refine((v) => v === "" || (v.length >= 2 && NAME_REGEX.test(v)), "Please enter a valid emergency contact name.")
    .optional(),
  emergencyPhone: z.string().trim().transform((v) => v.replace(/[\s()-]/g, "")).refine((v) => v === "" || /^\d{10}$/.test(v), "Enter a valid 10-digit emergency contact number.").optional().or(z.literal("")),
  emergencyLocation: z.string().trim().max(300).optional(),
  emergencyLatitude: z.number().nullable().optional(),
  emergencyLongitude: z.number().nullable().optional(),
  emergencyRelationship: z.enum(["Mother", "Father", "Friend", "Sister", "Brother"]).optional().or(z.literal("")),
  timezone: z.string().trim().min(3).max(60).default("Asia/Kolkata"),
});

export const centreRegisterSchema = z
  .object({
    centreName: z
      .string()
      .trim()
      .min(2, "Please enter your martial arts centre name (at least 2 characters).")
      .max(120, "Centre name must be 120 characters or fewer."),
    name: z
      .string()
      .trim()
      .min(2, "Please enter the owner or head coach name (at least 2 characters).")
      .max(80, "Name must be 80 characters or fewer.")
      .regex(NAME_REGEX, "Please enter a valid owner or head coach name."),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ""))
      .refine(
        (val) => INDIAN_PHONE_REGEX.test(val),
        "Please enter a valid 10-digit Indian mobile number.",
      ),
    email: z
      .string()
      .trim()
      .min(1, "Registered email address is required.")
      .email("Please enter a valid email address.")
      .max(160),
    password: z
      .string()
      .min(10, "Use 10–72 characters with uppercase, lowercase, and a number.")
      .max(72, "Use 10–72 characters with uppercase, lowercase, and a number.")
      .refine(
        (val) => /[a-z]/.test(val) && /[A-Z]/.test(val) && /[0-9]/.test(val),
        "Use 10–72 characters with uppercase, lowercase, and a number.",
      ),
    confirmPassword: z.string().min(1, "Confirm password is required."),
    emailVerificationToken: z.string().min(1, "Please verify your email address with OTP before creating your account."),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the Terms and Privacy Policy." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword !== data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Password and confirm password must match.",
      });
    }
  });
