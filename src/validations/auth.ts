import { z } from "zod";
import { SELF_SERVE_ROLES } from "@/lib/rbac";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email.").max(160),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  password: z.string().min(10).max(72),
  role: z.enum(SELF_SERVE_ROLES),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Accept the terms to create an account." }) }),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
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
