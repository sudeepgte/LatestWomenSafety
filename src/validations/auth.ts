import { z } from "zod";
import { SELF_SERVE_ROLES } from "@/lib/rbac";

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
    role: z.enum(SELF_SERVE_ROLES),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Accept the terms to create an account." }) }),
  })
  .superRefine((data, ctx) => {
    if (data.role === "DOCTOR") {
      if (!/^[\p{L}\s.'-]+$/u.test(data.name)) {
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
          message: "Phone Number is required.",
        });
      } else if (!/^\+?[0-9]{10,15}$/.test(data.phone)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Enter a valid phone number (10 to 15 digits).",
        });
      }
      if (!data.confirmPassword || data.confirmPassword.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmPassword"],
          message: "Confirm Password is required.",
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
      if (data.phone && data.phone.length > 0 && !/^\+?[0-9]{10,15}$/.test(data.phone)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Enter a valid phone number.",
        });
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

export const doctorOtpRequestSchema = z.object({
  email: z.string().trim().min(1, "Email Address is required.").email("Enter a valid email address.").max(160),
});

export const doctorOtpVerifySchema = z.object({
  email: z.string().trim().min(1, "Email Address is required.").email("Enter a valid email address.").max(160),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP."),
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
