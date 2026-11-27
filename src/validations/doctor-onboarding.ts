import { z } from "zod";

export const moneySchema = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount in INR.");

export const qualificationItemSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  degreeName: z.string().trim().min(2, "Degree name required.").max(100),
  stream: z.string().trim().max(100).optional().or(z.literal("")),
  university: z.string().trim().min(2, "University or institution required.").max(150),
  college: z.string().trim().max(150).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Country required.").max(80).default("India"),
  completionYear: z.coerce.number().int().min(1950, "Invalid year.").max(new Date().getFullYear(), "Completion year cannot be in the future."),
  certificateFileId: z.string().optional().or(z.literal("")),
  certificateFileName: z.string().optional().or(z.literal("")),
});

export const experienceItemSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  organization: z.string().trim().min(2, "Hospital or clinic name required.").max(150),
  designation: z.string().trim().min(2, "Designation required.").max(100),
  department: z.string().trim().max(100).optional().or(z.literal("")),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "VISITING_CONSULTANT", "RESIDENCY"]).default("FULL_TIME"),
  startDate: z.string().trim().min(4, "Start date required."),
  endDate: z.string().trim().optional().or(z.literal("")),
  currentlyWorking: z.boolean().default(false),
  city: z.string().trim().min(2, "City required.").max(80),
  responsibilities: z.string().trim().max(500).optional().or(z.literal("")),
  certificateFileId: z.string().optional().or(z.literal("")),
});

export const doctorProfessionalDataSchema = z.object({
  // Section 1: Personal & Contact
  personal: z.object({
    firstName: z.string().trim().min(1, "First name required.").max(50),
    middleName: z.string().trim().max(50).optional().or(z.literal("")),
    lastName: z.string().trim().min(1, "Last name required.").max(50),
    displayName: z.string().trim().min(2, "Display name required.").max(100),
    avatarFileId: z.string().optional().or(z.literal("")),
    alternatePhone: z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Invalid alternate phone.").optional().or(z.literal("")),
    gender: z.enum(["FEMALE", "PREFER_NOT_TO_SAY"]).default("FEMALE"),
    dateOfBirth: z.string().optional().or(z.literal("")),
    country: z.string().trim().min(2).default("India"),
    state: z.string().trim().min(2, "State required.").max(80),
    city: z.string().trim().min(2, "City required.").max(80),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
    languages: z.array(z.string()).min(1, "Select at least one language."),
  }),

  // Section 2: Medical Registration & Licensure
  registration: z.object({
    category: z.enum(["ALLOPATHY", "AYUSH", "DENTAL", "PHYSIOTHERAPY", "PSYCHOLOGY", "OTHER_HEALTHCARE"]).default("ALLOPATHY"),
    authority: z.string().trim().min(2, "Registration authority or Medical Council required.").max(120),
    councilState: z.string().trim().min(2, "Council state required.").max(80),
    registrationNumber: z.string().trim().min(3, "Registration number required.").max(50),
    registrationYear: z.coerce.number().int().min(1950).max(new Date().getFullYear()),
    registrationType: z.enum(["PERMANENT", "PROVISIONAL", "RENEWED"]).default("PERMANENT"),
    certificateFileId: z.string().optional().or(z.literal("")),
    certificateFileName: z.string().optional().or(z.literal("")),
  }),

  // Section 3: Education & Qualifications
  education: z.object({
    primaryDegree: z.string().trim().min(2, "Primary medical qualification required."),
    qualificationsList: z.array(qualificationItemSchema).min(1, "Add at least one educational qualification."),
  }),

  // Section 4: Specialization & Clinical Scope
  specialization: z.object({
    primary: z.string().trim().min(2, "Primary specialization required.").max(80),
    additional: z.array(z.string()).default([]),
    clinicalExpertise: z.array(z.string()).default([]),
    servicesOffered: z.string().trim().max(1000).optional().or(z.literal("")),
    conditionsTreated: z.string().trim().max(1000).optional().or(z.literal("")),
    bio: z.string().trim().min(20, "Biography must be at least 20 characters.").max(2000),
    approach: z.string().trim().max(1000).optional().or(z.literal("")),
  }),

  // Section 5: Professional Experience
  experience: z.object({
    totalYears: z.coerce.number().int().min(0, "Experience cannot be negative.").max(60),
    currentDesignation: z.string().trim().min(2, "Current designation required.").max(100),
    currentHospital: z.string().trim().min(2, "Current hospital/clinic required.").max(150),
    history: z.array(experienceItemSchema).default([]),
  }),

  // Section 6: Clinic & Hospital Details
  clinic: z.object({
    name: z.string().trim().min(2, "Clinic/hospital name required.").max(120),
    practiceType: z.enum(["PRIVATE_CLINIC", "HOSPITAL_ATTACHED", "CONSULTING_SUITE", "ONLINE_TELEHEALTH_ONLY"]).default("PRIVATE_CLINIC"),
    contactNumber: z.string().trim().regex(/^\+?[0-9]{10,15}$/, "Invalid clinic contact number.").optional().or(z.literal("")),
    address: z.string().trim().min(5, "Complete clinic address required.").max(240),
    locality: z.string().trim().max(100).optional().or(z.literal("")),
    city: z.string().trim().min(2, "Clinic city required.").max(80),
    state: z.string().trim().min(2, "Clinic state required.").max(80),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."),
    landmark: z.string().trim().max(100).optional().or(z.literal("")),
  }),

  // Section 7: Consultation & Service Configuration
  consultation: z.object({
    modes: z.enum(["ONLINE", "IN_PERSON", "BOTH"]).default("BOTH"),
    feeOnline: moneySchema,
    feeInPerson: moneySchema,
    durationMinutes: z.coerce.number().int().min(10).max(120).default(30),
    bufferMinutes: z.coerce.number().int().min(0).max(60).default(10),
    minAdvanceBookingHours: z.coerce.number().int().min(1).max(168).default(2),
    maxAdvanceBookingDays: z.coerce.number().int().min(1).max(90).default(30),
    cancellationPolicy: z.string().trim().max(500).default("Free cancellation up to 4 hours before the appointment."),
  }),

  // Section 8: Professional Documents
  documents: z.object({
    idProofFileId: z.string().optional().or(z.literal("")),
    registrationCertFileId: z.string().optional().or(z.literal("")),
    degreeCertFileId: z.string().optional().or(z.literal("")),
    clinicCertFileId: z.string().optional().or(z.literal("")),
    uploadedDocumentIds: z.array(z.string()).default([]),
  }),

  // Section 9: Payout & Bank Information (Optional / Staging)
  payout: z.object({
    accountHolderName: z.string().trim().max(100).optional().or(z.literal("")),
    bankName: z.string().trim().max(100).optional().or(z.literal("")),
    accountType: z.enum(["SAVINGS", "CURRENT"]).optional(),
    accountNumber: z.string().trim().max(30).optional().or(z.literal("")),
    ifscCode: z.string().trim().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC format.").optional().or(z.literal("")),
    upiId: z.string().trim().max(80).optional().or(z.literal("")),
  }).optional(),

  // Section 10: Declarations & Acknowledgements
  declarations: z.object({
    accurateInfo: z.boolean().refine((val) => val === true, "Must confirm accuracy of information."),
    ownershipOfCredentials: z.boolean().refine((val) => val === true, "Must confirm credential ownership."),
    agreeToPartnerTerms: z.boolean().refine((val) => val === true, "Must agree to professional partner terms."),
    understandVerificationPolicy: z.boolean().refine((val) => val === true, "Must acknowledge verification requirement."),
    ethicalPracticeAgreement: z.boolean().refine((val) => val === true, "Must agree to ethical clinical practice standards."),
  }),
});

export type DoctorProfessionalData = z.infer<typeof doctorProfessionalDataSchema>;
