import { z } from "zod";

const money = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount.");
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const doctorProfileSchema = z.object({
  specialization: text(2, 80),
  qualifications: text(2, 200),
  registrationNumber: text(3, 60),
  experienceYears: z.coerce.number().int().min(0).max(60),
  clinicName: text(2, 120),
  clinicAddress: text(5, 240),
  city: text(2, 80),
  bio: text(20, 2000),
  feeInPerson: money,
  feeOnline: money,
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]),
});

export const doctorDraftProfileSchema = z.object({
  isDraft: z.boolean().optional(),
  doctorName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  specialization: z.string().trim().max(80).optional().default(""),
  qualifications: z.string().trim().max(200).optional().default(""),
  registrationNumber: z.string().trim().max(60).optional().default(""),
  experienceYears: z.coerce.number().int().min(0).max(60).optional().default(0),
  clinicName: z.string().trim().max(120).optional().default(""),
  clinicAddress: z.string().trim().max(240).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  bio: z.string().trim().max(2000).optional().default(""),
  feeInPerson: z.string().trim().optional().default("0"),
  feeOnline: z.string().trim().optional().default("0"),
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]).optional().default("BOTH"),
  professionalData: z.record(z.unknown()).optional(),
});

export const lawyerProfileSchema = z
  .object({
    practiceAreas: text(2, 500),
    barCouncilId: text(3, 80),
    qualifications: text(2, 200),
    experienceYears: z.coerce.number().int().min(0).max(60),
    officeAddress: text(5, 300),
    city: text(2, 80),
    bio: text(25, 2500),
    fee: money.optional(),
    feeOnline: z.string().trim().optional(),
    feeInPerson: z.string().trim().optional(),
    modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]),
    doctorName: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(20).optional(),
    professionalData: z.record(z.unknown()).optional(),
  })
  .superRefine((val, ctx) => {
    const checkFee = (field: "feeOnline" | "feeInPerson", raw: string | undefined, label: string) => {
      const trimmed = (raw ?? "").trim();
      if (!trimmed) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `${label} is required.` });
        return;
      }
      if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `${label} must be a valid non-negative amount with up to 2 decimal places.`,
        });
        return;
      }
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num > 100_000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `${label} cannot exceed ₹1,00,000.`,
        });
      }
    };

    if (val.modes === "ONLINE" || val.modes === "BOTH") {
      checkFee("feeOnline", val.feeOnline ?? val.fee, "Video / Online Consultation Fee");
    }
    if (val.modes === "IN_PERSON" || val.modes === "BOTH") {
      checkFee("feeInPerson", val.feeInPerson ?? val.fee, "Offline Chamber Consultation Fee");
    }
  });

export const lawyerDraftProfileSchema = z.object({
  isDraft: z.boolean().optional(),
  lawyerName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  practiceAreas: z.string().trim().max(500).optional().default(""),
  barCouncilId: z.string().trim().max(80).optional().default(""),
  qualifications: z.string().trim().max(200).optional().default("LLB"),
  experienceYears: z.coerce.number().int().min(0).max(60).optional().default(0),
  officeAddress: z.string().trim().max(300).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  bio: z.string().trim().max(2500).optional().default(""),
  fee: z.string().trim().optional().default("0"),
  feeOnline: z.string().trim().optional().default("0"),
  feeInPerson: z.string().trim().optional().default("0"),
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]).optional().default("BOTH"),
  professionalData: z.record(z.unknown()).optional(),
});

export const trainerProfileSchema = z.object({
  specializations: text(2, 200),
  certifications: text(2, 300),
  experienceYears: z.coerce.number().int().min(0).max(60),
  city: text(2, 80),
  bio: text(20, 2000),
  sessionFee: money,
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]),
});

export const salonProfileSchema = z.object({
  name: text(2, 120),
  description: text(20, 2000),
  address: text(5, 240),
  city: text(2, 80),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  hygieneNotes: text(10, 1000),
});

export const centreProfileSchema = z.object({
  name: text(2, 120),
  philosophy: text(10, 1000),
  methodology: text(10, 1000),
  address: text(5, 240),
  city: text(2, 80),
  facilities: text(5, 500),
  bio: text(20, 2000),
});

export const hostProfileSchema = z.object({
  organization: text(2, 120),
  city: text(2, 80),
  bio: text(20, 2000),
  professionalData: z.record(z.string(), z.any()).optional(),
});

export const entrepreneurProfileSchema = z.object({
  bio: text(20, 2000),
  businessName: text(2, 120),
  category: text(2, 80),
  stage: z.enum(["IDEA", "EARLY", "GROWTH", "ESTABLISHED"]),
  description: text(20, 3000),
  registrationInfo: z.string().trim().max(200).optional().or(z.literal("")),
});

export const investorProfileSchema = z.object({
  background: text(10, 2000),
  industries: text(2, 200),
  minTicket: money,
  maxTicket: money,
  bio: text(20, 2000),
});

export const availabilitySchema = z.object({
  rules: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startMinute: z.number().int().min(0).max(1440),
        endMinute: z.number().int().min(0).max(1440),
        slotMinutes: z.number().int().min(10).max(240),
      }),
    )
    .min(1)
    .max(35),
});

export const doctorAvailabilitySchema = availabilitySchema.extend({
  durationMinutes: z.number().int().min(10).max(120).optional(),
  bufferMinutes: z.number().int().min(0).max(60).optional(),
  breakStart: z.string().trim().optional().or(z.literal("")),
  breakEnd: z.string().trim().optional().or(z.literal("")),
  blockedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(90).optional(),
});
