import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^https?:\/\/.+/i.test(v), "Must be a valid URL starting with http:// or https://");

const optionalInstagram = z
  .string()
  .trim()
  .optional()
  .refine(
    (v) => !v || /^(https?:\/\/.+|@[a-zA-Z0-9._]{1,30})$/i.test(v),
    "Enter a valid Instagram URL (https://...) or @username",
  );

export const eventHostProfileSaveSchema = z.object({
  lastSavedStep: z.number().int().min(0).max(10).optional(),
  submitForVerification: z.boolean().optional(),
  identity: z
    .object({
      fullName: z.string().trim().optional(),
      organizationType: z.string().trim().optional(),
      officialPhone: z.string().trim().optional(),
      organizationName: z.string().trim().optional(),
      whatsappNumber: z.string().trim().optional(),
      credentialNumber: z.string().trim().optional(),
      yearsOfExperience: z.union([z.number(), z.string()]).optional(),
      previousEventsConducted: z.union([z.number(), z.string()]).optional(),
    })
    .optional(),
  location: z
    .object({
      streetAddress: z.string().trim().optional(),
      country: z.string().trim().optional(),
      state: z.string().trim().optional(),
      city: z.string().trim().optional(),
      customCity: z.string().trim().optional(),
      pincode: z.string().trim().optional(),
      googleMapsLink: optionalUrl,
      latitude: z.number().min(-90).max(90).nullable().optional(),
      longitude: z.number().min(-180).max(180).nullable().optional(),
      mapAddress: z.string().trim().optional(),
    })
    .optional(),
  categories: z
    .object({
      selected: z.array(z.string()).optional(),
    })
    .optional(),
  audience: z
    .object({
      targetGroups: z.array(z.string()).optional(),
      sessionModalities: z.array(z.string()).optional(),
    })
    .optional(),
  amenities: z
    .object({
      selected: z.array(z.string()).optional(),
    })
    .optional(),
  schedule: z
    .object({
      openDays: z.array(z.string()).optional(),
      openingTime: z.string().trim().optional(),
      closingTime: z.string().trim().optional(),
    })
    .optional(),
  bio: z
    .object({
      missionBio: z.string().trim().optional(),
    })
    .optional(),
  offering: z
    .object({
      typicalDurationMinutes: z.union([z.number(), z.string()]).optional(),
      expectedParticipants: z.union([z.number(), z.string()]).optional(),
      typicalTicketPriceInr: z.union([z.number(), z.string()]).optional(),
    })
    .optional(),
  payout: z
    .object({
      upiId: z.string().trim().optional(),
      accountType: z.string().trim().optional(),
      accountHolderName: z.string().trim().optional(),
      bankName: z.string().trim().optional(),
      accountNumber: z.string().trim().optional(),
      confirmAccountNumber: z.string().trim().optional(),
      ifscCode: z.string().trim().optional(),
      branchName: z.string().trim().optional(),
    })
    .optional(),
  visuals: z
    .object({
      profilePhotoFileId: z.string().trim().optional(),
      brandLogoFileId: z.string().trim().optional(),
      idProofFileId: z.string().trim().optional(),
      idProofType: z.string().trim().optional(),
      galleryFileIds: z.array(z.string()).optional(),
    })
    .optional(),
  social: z
    .object({
      website: optionalUrl,
      instagram: optionalInstagram,
      facebook: optionalUrl,
      linkedin: optionalUrl,
    })
    .optional(),
});

export const eventWizardPayloadSchema = z.object({
  id: z.string().trim().optional(),
  submit: z.boolean().optional(),
  currentStep: z.number().int().min(1).max(4).optional(),
  // Step 1
  title: z.string().trim().max(160).optional(),
  category: z.string().trim().max(80).optional(),
  organizerType: z.string().trim().max(80).optional(),
  organizerName: z.string().trim().max(120).optional(),
  description: z.string().trim().max(5000).optional(),
  // Step 2
  eventDate: z.string().trim().optional(),
  startTime: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  endTime: z.string().trim().optional(),
  registrationCloses: z.string().trim().optional(),
  mode: z.enum(["OFFLINE", "ONLINE", "HYBRID"]).optional(),
  meetingLink: z.string().trim().optional(),
  virtualInstructions: z.string().trim().optional(),
  streetAddress: z.string().trim().optional(),
  country: z.string().trim().optional(),
  state: z.string().trim().optional(),
  city: z.string().trim().optional(),
  customCity: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  area: z.string().trim().optional(),
  googleMapsUrl: z.string().trim().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  // Step 3
  entryFeeType: z.enum(["FREE", "PAID"]).optional(),
  ticketPriceInr: z.union([z.number(), z.string()]).optional(),
  boothFeeInr: z.union([z.number(), z.string()]).optional(),
  maxParticipants: z.union([z.number(), z.string(), z.null()]).optional(),
  cancellationPolicy: z.string().trim().optional(),
  refundPolicy: z.string().trim().optional(),
  ageRestriction: z.string().trim().optional(),
  whatToBring: z.string().trim().optional(),
  participantRequirements: z.string().trim().optional(),
  // Step 4
  contactInfo: z.string().trim().optional(),
  bannerFileId: z.string().trim().optional(),
});

export function parseIstDateTime(dateStr: string, timeStr: string): Date | null {
  if (!dateStr || !timeStr) return null;
  const iso = `${dateStr}T${timeStr}:00+05:30`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseIstDateTimeLocal(dateTimeStr: string): Date | null {
  if (!dateTimeStr) return null;
  const normalized = dateTimeStr.length === 16 ? `${dateTimeStr}:00+05:30` : dateTimeStr;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}
