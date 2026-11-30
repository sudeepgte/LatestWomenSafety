import { z } from "zod";
import { SELF_SERVE_ROLES } from "@/lib/rbac";

// Name regex supporting legitimate Unicode letters, accented characters, spaces, hyphens, periods, and apostrophes
export const NAME_REGEX = /^[\p{L}\p{M}]+(?:\.|\. )?(?:['\.\-\s][\p{L}\p{M}]+)*\.?$/u;

// Indian mobile regex: starts with +91 (optional) followed by 6, 7, 8, or 9 and 9 digits (total 10 digits)
export const INDIAN_PHONE_REGEX = /^(?:\+91|91)?[6789]\d{9}$/;

// International mobile regex: +country_code followed by 6 to 14 digits
export const INTERNATIONAL_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Name must not exceed 80 characters.")
    .refine((val) => NAME_REGEX.test(val), {
      message: "Please enter a valid name. Numbers and special characters are not allowed.",
    }),
  email: z.string().trim().email("Enter a valid email.").max(160),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => {
        if (!val || val === "") return true;
        // Clean whitespace
        const clean = val.replace(/\s+/g, "");
        return INDIAN_PHONE_REGEX.test(clean) || INTERNATIONAL_PHONE_REGEX.test(clean);
      },
      {
        message: "Enter a valid mobile number (e.g. 10 digits starting with 6-9 for India).",
      }
    ),
  password: z.string().min(10, "Password must be at least 10 characters.").max(72),
  role: z.enum(SELF_SERVE_ROLES),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Accept the terms to create an account." }) }),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email or registered phone number."),
  password: z.string().min(1, "Enter your password."),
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

export const forgotSchema = z.object({
  email: z.string().trim().email(),
});

export const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(10).max(72),
});

export const profileSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(1000).optional(),
  timezone: z.string().trim().min(3).max(60),
});
