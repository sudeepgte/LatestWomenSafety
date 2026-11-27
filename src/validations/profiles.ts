import { z } from "zod";

const money = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount.");
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const doctorProfileSchema = z.object({
  specialization: text(2, 80),
  qualifications: text(2, 200),
  registrationNumber: text(3, 40),
  experienceYears: z.coerce.number().int().min(0).max(60),
  clinicName: text(2, 120),
  clinicAddress: text(5, 240),
  city: text(2, 80),
  bio: text(20, 2000),
  feeInPerson: money,
  feeOnline: money,
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]),
});

export const lawyerProfileSchema = z.object({
  practiceAreas: text(2, 200),
  barCouncilId: text(3, 80),
  qualifications: text(2, 200),
  experienceYears: z.coerce.number().int().min(0).max(60),
  officeAddress: text(5, 240),
  city: text(2, 80),
  bio: text(20, 2000),
  fee: money.optional(),
  feeOnline: money.optional(),
  feeInPerson: money.optional(),
  modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]),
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
        slotMinutes: z.number().int().min(15).max(240),
      }),
    )
    .min(1)
    .max(21),
});
