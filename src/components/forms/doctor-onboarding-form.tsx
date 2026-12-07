"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileCheck2,
  ImagePlus,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Star,
  Stethoscope,
  Trash2,
  Upload,
  User,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { generateDayPreviewSlots } from "@/lib/slots";
import { useToasts } from "@/components/ui/toast";
import { SuccessModal } from "@/components/ui/success-modal";
import { BlockedDatesCalendarPicker } from "@/components/fitness/blocked-dates-calendar-picker";
import {
  DOCTOR_SERVICES_MASTER,
  LANGUAGE_OPTIONS,
  QUALIFICATION_OPTIONS,
  WEEKDAYS,
  getPincodeError,
} from "@/lib/locations";
import {
  DOCTOR_EXPERIENCE_MAX,
  DOCTOR_EXPERIENCE_MIN,
  DOCTOR_QUALIFICATION_MIN_YEAR,
  type DoctorDaySchedule,
  type DoctorProfessionalData,
} from "@/lib/doctor-profile";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

export const SPECIALIZATION_OPTIONS = [
  "General Medicine",
  "Gynecology",
  "Obstetrics & Gynecology",
  "Dermatology",
  "Pediatrics",
  "Psychiatry",
  "Clinical Psychology",
  "Cardiology",
  "Endocrinology",
  "Dentistry",
  "Nutrition & Dietetics",
  "Physiotherapy",
  "Orthopedics",
  "Ophthalmology",
  "ENT",
  "Oncology",
] as const;

const WIZARD_STEPS = [
  {
    id: "personal",
    short: "Personal Information",
    description: "Your profile photo, full name, phone number and gender.",
    icon: User,
  },
  {
    id: "professional",
    short: "Professional Details",
    description: "Medical registration, degrees, specialization, bio, languages and services.",
    icon: Stethoscope,
  },
  {
    id: "clinic",
    short: "Clinic & Location",
    description: "Hospital or clinic address, region details and Google Maps pin.",
    icon: MapPin,
  },
  {
    id: "consultation",
    short: "Consultation & Fees",
    description: "Select consultation modes and configure fees for each active mode.",
    icon: Video,
  },
  {
    id: "availability",
    short: "Availability",
    description: "Appointment timing, weekly working hours, breaks and blocked dates.",
    icon: Calendar,
  },
  {
    id: "payout",
    short: "Payout",
    description: "UPI ID and bank account details for consultation settlements.",
    icon: Landmark,
  },
  {
    id: "review",
    short: "Verification & Review",
    description: "Mandatory credential documents, clinic gallery, declarations and summary.",
    icon: ShieldCheck,
  },
] as const;

const CUSTOM_LANGUAGE_SENTINEL = "__OTHER_CUSTOM_LANGUAGE__";
const MAX_GALLERY_IMAGES = 12;
const MAX_GALLERY_BYTES = 5 * 1024 * 1024;
const MAX_FEE_INR = 100000;

type UploadedDoc = {
  id: string;
  name: string;
  kind: string;
};

type GalleryImageItem = {
  fileId: string;
  cover: boolean;
  caption?: string;
};

type QualificationRow = {
  id: string;
  degreeName: string;
  stream?: string;
  university: string;
  completionYear: number;
};

type DraftApiResponse = {
  profile?: {
    specialization: string;
    qualifications: string;
    registrationNumber: string;
    experienceYears: number;
    clinicName: string;
    clinicAddress: string;
    city: string;
    bio: string;
    feeInPersonMinor: number;
    feeOnlineMinor: number;
    modes: string;
    professionalData?: DoctorProfessionalData;
  } | null;
  verification?: {
    status: string;
    reviewNote?: string | null;
    submittedAt?: string | null;
    reviewedAt?: string | null;
    updatedAt?: string | null;
    documents?: { file: { id: string; fileName: string }; kind: string }[];
  } | null;
  user?: { name: string; email: string; phone?: string | null } | null;
};

type CountryMeta = { name: string; code: string; pincodeHint: string };

const DEFAULT_SCHEDULE: DoctorDaySchedule[] = WEEKDAYS.map((d) => ({
  day: d.key,
  enabled: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].includes(d.key),
  slots: [{ startTime: "09:00", endTime: "13:00" }],
}));

function toMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

const DOC_SLOTS = [
  { kind: "GOVERNMENT_ID", label: "Government ID" },
  { kind: "MEDICAL_REGISTRATION_CERTIFICATE", label: "Medical Registration Certificate" },
  { kind: "MEDICAL_LICENSE", label: "Medical License" },
] as const;

function formatVerificationLabel(status: string, hasSavedProfile: boolean): {
  label: string;
  tone: string;
} {
  switch (status) {
    case "PENDING_REVIEW":
    case "SUBMITTED":
      return { label: "Under Verification", tone: "bg-amber-50 text-amber-800 border-amber-200" };
    case "CHANGES_REQUESTED":
      return { label: "Changes Requested", tone: "bg-amber-50 text-amber-900 border-amber-300" };
    case "APPROVED":
      return { label: "Approved", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "REJECTED":
      return { label: "Verification Declined", tone: "bg-rose-50 text-rose-700 border-rose-200" };
    default:
      return hasSavedProfile
        ? {
            label: "Draft Saved",
            tone: "bg-[var(--rose-soft)] text-[var(--primary-button)] border-[var(--rose-border)]",
          }
        : { label: "Profile Incomplete", tone: "bg-slate-100 text-slate-700 border-slate-200" };
  }
}

function Field({
  label,
  required,
  error,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string | null;
  help?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label className="text-xs font-semibold text-[var(--navy)]">
        {label}
        {required ? (
          <span className="ml-1 text-rose-500">*</span>
        ) : (
          <span className="ml-1.5 text-[10px] font-normal text-muted">(Optional)</span>
        )}
      </label>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-[11px] font-medium text-rose-600">
          <span aria-hidden="true">⚠</span>
          <span>{error}</span>
        </p>
      ) : null}
      {help ? <p className="text-[11px] leading-relaxed text-muted">{help}</p> : null}
    </div>
  );
}

const inputClass = (hasError?: boolean) =>
  `w-full rounded-xl border px-3 py-2.5 text-sm transition outline-none font-normal ${
    hasError
      ? "border-rose-400 bg-rose-50/30 text-rose-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-400"
      : "border-line bg-white text-[var(--navy)] focus:border-[var(--primary-button)] focus:ring-1 focus:ring-[var(--primary-button)]"
  }`;

export type DoctorOnboardingFormProps = {
  mode?: "onboarding" | "edit";
  initialStep?: number;
  initialFocusField?: string | null;
  onCancelEdit?: () => void;
  onSaveSuccess?: () => Promise<void> | void;
};

export function DoctorOnboardingForm({
  mode = "onboarding",
  initialStep = 0,
  initialFocusField = null,
  onCancelEdit,
  onSaveSuccess,
}: DoctorOnboardingFormProps = {}) {
  const isEditMode = mode === "edit";
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const sectionCardRef = useRef<HTMLElement | null>(null);
  const isDirtyRef = useRef(false);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const yearOptions = useMemo(() => {
    const yrs: number[] = [];
    for (let y = currentYear; y >= DOCTOR_QUALIFICATION_MIN_YEAR; y -= 1) {
      yrs.push(y);
    }
    return yrs;
  }, [currentYear]);

  const [step, setStep] = useState(initialStep);
  const [isDirty, setIsDirty] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string>("DRAFT");
  const [reviewNote, setReviewNote] = useState<string | null>(null);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);

  // Step 1: Personal Information
  const [avatarFileId, setAvatarFileId] = useState<string>("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [doctorName, setDoctorName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY">("FEMALE");

  // Step 2: Professional Information
  const [specialization, setSpecialization] = useState("Gynecology");
  const [qualifications, setQualifications] = useState<QualificationRow[]>([
    { id: "q-1", degreeName: "MBBS", university: "", completionYear: Math.min(2018, currentYear) },
  ]);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [experienceYears, setExperienceYears] = useState<string>("0");
  const [bio, setBio] = useState("");
  const [languages, setLanguages] = useState<string[]>(["English", "Hindi"]);
  const [languageSelect, setLanguageSelect] = useState("");
  const [customLanguageInput, setCustomLanguageInput] = useState("");
  const [customLanguageError, setCustomLanguageError] = useState<string | null>(null);
  const [services, setServices] = useState<string[]>(["General Medical Consultation"]);

  // Step 3: Clinic & Location
  const [clinicName, setClinicName] = useState("");
  const [clinicAddress, setClinicAddress] = useState("");
  const [country, setCountry] = useState("India");
  const [stateName, setStateName] = useState("Maharashtra");
  const [district, setDistrict] = useState("Mumbai");
  const [pinCode, setPinCode] = useState("");
  const [mapLoc, setMapLoc] = useState<{
    latitude: number | null;
    longitude: number | null;
    mapAddress: string;
    googleMapsUrl: string;
  }>({
    latitude: null,
    longitude: null,
    mapAddress: "",
    googleMapsUrl: "",
  });
  const [countries, setCountries] = useState<CountryMeta[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);

  // Step 4: Consultation & Fees
  const [selectedModes, setSelectedModes] = useState<string[]>(["VIDEO", "IN_PERSON"]);
  const [feeInPerson, setFeeInPerson] = useState("800");
  const [feeOnline, setFeeOnline] = useState("600");
  const [feeChat, setFeeChat] = useState("400");
  const [emergencyAvailable, setEmergencyAvailable] = useState<boolean>(false);

  // Step 5: Availability
  const [schedule, setSchedule] = useState<DoctorDaySchedule[]>(DEFAULT_SCHEDULE);
  const [durationMinutes, setDurationMinutes] = useState<string>("30");
  const [bufferMinutes, setBufferMinutes] = useState<string>("10");
  const [breakStart, setBreakStart] = useState<string>("13:00");
  const [breakEnd, setBreakEnd] = useState<string>("14:00");
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [autoConfirm, setAutoConfirm] = useState<boolean>(true);

  // Step 6: Payout
  const [upiId, setUpiId] = useState("");
  const [accountType, setAccountType] = useState<"SAVINGS" | "CURRENT">("SAVINGS");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [accountNumberMasked, setAccountNumberMasked] = useState("");
  const [ifscCode, setIfscCode] = useState("");

  // Step 7: Documents, Gallery & Declarations
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<GalleryImageItem[]>([]);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [galleryDragOver, setGalleryDragOver] = useState(false);
  const [declarations, setDeclarations] = useState({
    accurateInfo: true,
    agreeToPartnerTerms: true,
    understandVerificationPolicy: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [successModal, setSuccessModal] = useState<null | {
    heading: string;
    message: string;
    buttonText: string;
    href?: string;
  }>(null);

  useEffect(() => {
    api<CountryMeta[]>("/api/locations/countries")
      .then((list) => setCountries(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!country) return;
    api<string[]>(`/api/locations/states?country=${encodeURIComponent(country)}`)
      .then((list) => {
        setStates(list);
        if (list.length > 0 && !list.includes(stateName)) {
          setStateName(list[0]);
        }
      })
      .catch(() => setStates([]));
  }, [country, stateName]);

  useEffect(() => {
    if (!country || !stateName) return;
    api<string[]>(
      `/api/locations/districts?country=${encodeURIComponent(country)}&state=${encodeURIComponent(stateName)}`,
    )
      .then((list) => {
        setDistricts(list);
        if (list.length > 0 && !list.includes(district)) {
          setDistrict(list[0]);
        }
      })
      .catch(() => setDistricts([]));
  }, [country, stateName, district]);

  useEffect(() => {
    async function loadDraft() {
      try {
        const data = await api<DraftApiResponse>("/api/doctors/provider/draft");
        if (data.user) {
          setDoctorName(data.user.name || "");
          setEmail(data.user.email || "");
          setPhone(data.user.phone || "");
        }
        if (data.verification) {
          setVerificationStatus(data.verification.status);
          setReviewNote(data.verification.reviewNote || null);
          if (data.verification.documents) {
            setUploadedDocs(
              data.verification.documents.map((d) => ({
                id: d.file.id,
                name: d.file.fileName,
                kind: d.kind,
              })),
            );
          }
        }
        if (data.profile) {
          setHasSavedProfile(true);
          const prof = data.profile;
          setSpecialization(prof.specialization || "Gynecology");
          setRegistrationNumber(prof.registrationNumber || "");
          setExperienceYears(String(prof.experienceYears ?? 0));
          setClinicName(prof.clinicName || "");
          setClinicAddress(prof.clinicAddress || "");
          if (prof.city) setDistrict(prof.city);
          setBio(prof.bio || "");
          setFeeInPerson(String((prof.feeInPersonMinor || 0) / 100));
          setFeeOnline(String((prof.feeOnlineMinor || 0) / 100));

          const pd = prof.professionalData;
          if (pd) {
            if (pd.lastSavedAt) setLastSavedAt(pd.lastSavedAt);
            if (pd.personal) {
              if (pd.personal.avatarFileId) setAvatarFileId(pd.personal.avatarFileId);
              if (pd.personal.doctorName) setDoctorName(pd.personal.doctorName);
              if (
                pd.personal.gender &&
                ["FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY"].includes(pd.personal.gender)
              ) {
                setGender(pd.personal.gender as "FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY");
              }
              if (Array.isArray(pd.personal.languages) && pd.personal.languages.length > 0) {
                setLanguages(pd.personal.languages);
              }
            }
            if (pd.education?.qualificationsList && pd.education.qualificationsList.length > 0) {
              setQualifications(
                pd.education.qualificationsList.map((q, idx) => ({
                  id: q.id || `q-${idx}`,
                  degreeName: q.degreeName || "MBBS",
                  stream: q.stream || "",
                  university: q.university || "",
                  completionYear: q.completionYear || 2018,
                })),
              );
            }
            if (pd.specialization?.services && pd.specialization.services.length > 0) {
              setServices(pd.specialization.services);
            }
            if (pd.clinic) {
              if (pd.clinic.country) setCountry(pd.clinic.country);
              if (pd.clinic.state) setStateName(pd.clinic.state);
              if (pd.clinic.district || pd.clinic.city) setDistrict(pd.clinic.district || pd.clinic.city || "");
              if (pd.clinic.pinCode) setPinCode(pd.clinic.pinCode);
              if (typeof pd.clinic.latitude === "number" && typeof pd.clinic.longitude === "number") {
                setMapLoc({
                  latitude: pd.clinic.latitude,
                  longitude: pd.clinic.longitude,
                  mapAddress: pd.clinic.mapAddress || "",
                  googleMapsUrl: pd.clinic.googleMapsUrl || "",
                });
              }
            }
            if (pd.consultation) {
              if (Array.isArray(pd.consultation.selectedModes) && pd.consultation.selectedModes.length > 0) {
                setSelectedModes(pd.consultation.selectedModes);
              }
              if (pd.consultation.feeChat !== undefined) setFeeChat(String(pd.consultation.feeChat));
              if (pd.consultation.durationMinutes) setDurationMinutes(String(pd.consultation.durationMinutes));
              if (pd.consultation.bufferMinutes !== undefined) setBufferMinutes(String(pd.consultation.bufferMinutes));
              if (pd.consultation.breakStart !== undefined) setBreakStart(pd.consultation.breakStart);
              if (pd.consultation.breakEnd !== undefined) setBreakEnd(pd.consultation.breakEnd);
              if (typeof pd.consultation.autoConfirm === "boolean") setAutoConfirm(pd.consultation.autoConfirm);
              if (typeof pd.consultation.emergencyAvailable === "boolean") {
                setEmergencyAvailable(pd.consultation.emergencyAvailable);
              }
              if (Array.isArray(pd.consultation.schedule) && pd.consultation.schedule.length > 0) {
                setSchedule(pd.consultation.schedule);
              }
              if (Array.isArray(pd.consultation.blockedDates)) {
                setBlockedDates(pd.consultation.blockedDates);
              }
            }
            if (pd.gallery?.images && Array.isArray(pd.gallery.images)) {
              setGalleryImages(
                pd.gallery.images
                  .filter((img) => Boolean(img?.fileId))
                  .map((img) => ({
                    fileId: img.fileId,
                    cover: Boolean(img.cover),
                    caption: img.caption || "",
                  })),
              );
            }
            if (pd.payout) {
              if (pd.payout.upiId) setUpiId(pd.payout.upiId);
              if (pd.payout.accountType) setAccountType(pd.payout.accountType);
              if (pd.payout.accountHolderName) setAccountHolderName(pd.payout.accountHolderName);
              if (pd.payout.bankName) setBankName(pd.payout.bankName);
              if (pd.payout.branchName) setBranchName(pd.payout.branchName);
              if (pd.payout.ifscCode) setIfscCode(pd.payout.ifscCode);
              if (pd.payout.accountNumberMasked) setAccountNumberMasked(pd.payout.accountNumberMasked);
            }
          }
        }
      } catch {
        // Initial empty form
      } finally {
        setLoading(false);
      }
    }
    void loadDraft();
  }, []);

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    if (!loading && initialFocusField) {
      scrollToField(initialFocusField);
    }
  }, [loading, initialFocusField]);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    if (!isEditMode || !isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isEditMode, isDirty]);

  const availablePredefinedLanguages = useMemo(
    () => LANGUAGE_OPTIONS.filter((lang) => !languages.some((l) => l.toLowerCase() === lang.toLowerCase())),
    [languages],
  );

  const currentCountryMeta = useMemo(
    () => countries.find((c) => c.name === country),
    [countries, country],
  );

  function derivedModeEnum(): "ONLINE" | "IN_PERSON" | "BOTH" {
    const hasOnline = selectedModes.includes("VIDEO") || selectedModes.includes("CHAT");
    const hasInPerson = selectedModes.includes("IN_PERSON");
    if (hasOnline && hasInPerson) return "BOTH";
    if (hasOnline) return "ONLINE";
    return "IN_PERSON";
  }

  function buildPayload(isDraft: boolean) {
    const qualString = qualifications
      .map((q) => q.degreeName.trim())
      .filter(Boolean)
      .join(", ");

    return {
      isDraft,
      doctorName: doctorName.trim(),
      phone: phone.trim().replace(/[\s()-]/g, ""),
      specialization: specialization.trim(),
      qualifications: qualString || "MBBS",
      registrationNumber: registrationNumber.trim(),
      experienceYears: Number(experienceYears === "" ? 0 : experienceYears),
      clinicName: clinicName.trim(),
      clinicAddress: clinicAddress.trim(),
      city: district.trim(),
      bio: bio.trim(),
      feeInPerson: selectedModes.includes("IN_PERSON") ? feeInPerson.trim() || "0" : "0",
      feeOnline: selectedModes.includes("VIDEO") ? feeOnline.trim() || "0" : "0",
      modes: derivedModeEnum(),
      professionalData: {
        schemaVersion: 2,
        isDraft,
        personal: {
          doctorName: doctorName.trim(),
          phone: phone.trim().replace(/[\s()-]/g, ""),
          gender,
          avatarFileId,
          languages,
        },
        registration: {
          registrationNumber: registrationNumber.trim(),
        },
        education: {
          primaryDegree: qualifications[0]?.degreeName || "MBBS",
          qualificationsList: qualifications.map((q) => ({
            id: q.id,
            degreeName: q.degreeName,
            ...(q.stream ? { stream: q.stream } : {}),
            university: q.university,
            completionYear: q.completionYear,
          })),
        },
        specialization: {
          primary: specialization.trim(),
          services,
          bio: bio.trim(),
        },
        experience: {
          totalYears: Number(experienceYears === "" ? 0 : experienceYears),
        },
        clinic: {
          name: clinicName.trim(),
          address: clinicAddress.trim(),
          country,
          state: stateName,
          district,
          city: district,
          pinCode: pinCode.trim(),
          latitude: mapLoc.latitude,
          longitude: mapLoc.longitude,
          mapAddress: mapLoc.mapAddress,
          googleMapsUrl: mapLoc.googleMapsUrl,
        },
        consultation: {
          modes: derivedModeEnum(),
          selectedModes,
          feeInPerson: selectedModes.includes("IN_PERSON") ? feeInPerson.trim() || "0" : "0",
          feeOnline: selectedModes.includes("VIDEO") ? feeOnline.trim() || "0" : "0",
          feeChat: selectedModes.includes("CHAT") ? feeChat.trim() || "0" : "0",
          durationMinutes: Number(durationMinutes || 30),
          bufferMinutes: Number(bufferMinutes || 0),
          breakStart,
          breakEnd,
          autoConfirm,
          emergencyAvailable,
          schedule,
          blockedDates,
        },
        documents: {
          governmentIdFileId: uploadedDocs.find((d) => d.kind === "GOVERNMENT_ID")?.id || "",
          registrationCertFileId:
            uploadedDocs.find((d) => d.kind === "MEDICAL_REGISTRATION_CERTIFICATE")?.id || "",
          medicalLicenseFileId: uploadedDocs.find((d) => d.kind === "MEDICAL_LICENSE")?.id || "",
          uploadedDocumentIds: uploadedDocs.map((d) => d.id),
        },
        gallery: {
          images: galleryImages.map((img) => ({
            fileId: img.fileId,
            cover: img.cover,
            ...(img.caption ? { caption: img.caption } : {}),
          })),
        },
        payout: {
          upiId: upiId.trim(),
          accountType,
          accountHolderName: accountHolderName.trim(),
          bankName: bankName.trim(),
          branchName: branchName.trim(),
          ifscCode: ifscCode.trim().toUpperCase(),
          ...(accountNumber.trim()
            ? {
                accountNumber: accountNumber.replace(/\s+/g, ""),
                confirmAccountNumber: confirmAccountNumber.replace(/\s+/g, ""),
              }
            : {}),
        },
        declarations,
      },
    };
  }

  function validateStep(stepIdx: number): Record<string, string> {
    const e: Record<string, string> = {};

    if (stepIdx === 0) {
      if (!doctorName.trim()) e.doctorName = "Doctor Name is required.";
      if (!/^\+?[0-9]{10,15}$/.test(phone.trim().replace(/[\s()-]/g, ""))) {
        e.phone = "Enter a valid phone number (10 to 15 digits).";
      }
    }

    if (stepIdx === 1) {
      if (!specialization.trim()) e.specialization = "Specialization is required.";
      if (qualifications.length === 0 || qualifications.some((q) => !q.degreeName.trim())) {
        e.qualifications = "At least one valid qualification is required.";
      } else {
        for (const q of qualifications) {
          const yr = Number(q.completionYear);
          if (!Number.isInteger(yr) || String(yr).length !== 4) {
            e.qualifications = "Please enter a valid four-digit graduation year.";
            break;
          }
          if (yr > currentYear) {
            e.qualifications = "Graduation year cannot be in the future.";
            break;
          }
          if (yr < DOCTOR_QUALIFICATION_MIN_YEAR) {
            e.qualifications = `Please select a year within the permitted range (${DOCTOR_QUALIFICATION_MIN_YEAR}–${currentYear}).`;
            break;
          }
        }
      }
      if (registrationNumber.trim().length < 3 || registrationNumber.trim().length > 60) {
        e.registrationNumber = "Medical Registration Number must be between 3 and 60 characters.";
      }
      if (experienceYears.trim() === "" || !/^\d{1,2}$/.test(experienceYears.trim())) {
        e.experienceYears = `Enter whole years between ${DOCTOR_EXPERIENCE_MIN} and ${DOCTOR_EXPERIENCE_MAX}.`;
      } else {
        const expNum = Number(experienceYears);
        if (expNum < DOCTOR_EXPERIENCE_MIN || expNum > DOCTOR_EXPERIENCE_MAX) {
          e.experienceYears = `Years of experience must be between ${DOCTOR_EXPERIENCE_MIN} and ${DOCTOR_EXPERIENCE_MAX}.`;
        }
      }
      if (bio.trim().length < 50 || bio.trim().length > 2000) {
        e.bio = "Professional Bio must be between 50 and 2,000 characters.";
      }
      if (languages.length === 0) e.languages = "Select at least one consultation language.";
      if (services.length === 0) e.services = "Select at least one service offered.";
    }

    if (stepIdx === 2) {
      if (clinicName.trim().length < 2) e.clinicName = "Hospital / Clinic Name is required.";
      if (clinicAddress.trim().length < 5) e.clinicAddress = "Clinic Address must be at least 5 characters.";
      if (!country) e.country = "Country is required.";
      if (!stateName) e.stateName = "State / UT is required.";
      if (!district) e.district = "District / City is required.";
      const pinErr = getPincodeError(country, pinCode);
      if (pinErr) e.pinCode = pinErr;
    }

    if (stepIdx === 3) {
      if (selectedModes.length === 0) {
        e.modes = "Select at least one consultation mode.";
      }
      const activeFeeChecks: Array<[string, string, string]> = [];
      if (selectedModes.includes("IN_PERSON")) {
        activeFeeChecks.push(["feeInPerson", feeInPerson, "In-Person Consultation Fee"]);
      }
      if (selectedModes.includes("VIDEO")) {
        activeFeeChecks.push(["feeOnline", feeOnline, "Video Consultation Fee"]);
      }
      if (selectedModes.includes("CHAT")) {
        activeFeeChecks.push(["feeChat", feeChat, "Chat Consultation Fee"]);
      }
      for (const [key, val, label] of activeFeeChecks) {
        const trimmed = val.trim();
        if (!trimmed || !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
          e[key] = `${label} must be a valid monetary amount in INR (up to 2 decimals).`;
        } else if (Number(trimmed) < 0 || Number(trimmed) > MAX_FEE_INR) {
          e[key] = `${label} must be between ₹0 and ₹${MAX_FEE_INR.toLocaleString("en-IN")}.`;
        }
      }
    }

    if (stepIdx === 4) {
      const dur = Number(durationMinutes);
      if (!Number.isInteger(dur) || dur < 10 || dur > 120) {
        e.durationMinutes = "Appointment duration must be between 10 and 120 minutes.";
      }
      const buf = Number(bufferMinutes);
      if (!Number.isInteger(buf) || buf < 0 || buf > 60) {
        e.bufferMinutes = "Buffer time must be between 0 and 60 minutes.";
      }
      const enabledDays = schedule.filter((d) => d.enabled);
      if (enabledDays.length === 0) {
        e.availability = "Select at least one available day.";
      } else {
        const bStart = breakStart ? toMinutes(breakStart) : null;
        const bEnd = breakEnd ? toMinutes(breakEnd) : null;
        if (
          (breakStart && !breakEnd) ||
          (!breakStart && breakEnd) ||
          (bStart !== null && bEnd !== null && bStart >= bEnd)
        ) {
          e.availability = "Break Start must be earlier than Break End.";
        } else {
          for (const day of enabledDays) {
            if (day.slots.length === 0) {
              e.availability = `Add at least one slot for ${day.day}.`;
              break;
            }
            const mins: Array<{ s: number; en: number }> = [];
            for (const sl of day.slots) {
              const s = toMinutes(sl.startTime);
              const en = toMinutes(sl.endTime);
              if (s === null || en === null || s >= en) {
                e.availability = `Start time must be earlier than end time on ${day.day}.`;
                break;
              }
              if (Number.isInteger(dur) && dur >= 10 && en - s < dur) {
                e.availability = `Working interval on ${day.day} must be at least ${dur} minutes long to fit one appointment.`;
                break;
              }
              if (mins.some((m) => s < m.en && en > m.s)) {
                e.availability = `Overlapping working intervals on ${day.day}.`;
                break;
              }
              mins.push({ s, en });
            }
            if (!e.availability && mins.length > 0 && Number.isInteger(dur) && dur >= 10) {
              const bRange =
                bStart !== null && bEnd !== null && bEnd > bStart
                  ? { startMinute: bStart, endMinute: bEnd }
                  : null;
              const generated = generateDayPreviewSlots({
                intervals: mins.map((m) => ({ startMinute: m.s, endMinute: m.en })),
                durationMinutes: dur,
                bufferMinutes: Number.isInteger(buf) && buf >= 0 ? buf : 0,
                breakRange: bRange,
              });
              if (generated.length === 0) {
                e.availability = `Working intervals on ${day.day} must accommodate at least one complete ${dur}-minute appointment outside break timings.`;
              }
            }
            if (e.availability) break;
          }
        }
      }
    }

    if (stepIdx === 5) {
      if (!/^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim())) {
        e.upiId = "Enter a valid UPI ID (e.g. name@bank).";
      }
      if (!accountHolderName.trim()) e.accountHolderName = "Account Holder Name is required.";
      const hasExistingAccount = Boolean(accountNumberMasked);
      if (!hasExistingAccount && !accountNumber.trim()) {
        e.accountNumber = "Account Number is required.";
      }
      if (accountNumber.trim()) {
        if (!/^\d{6,20}$/.test(accountNumber.replace(/\s+/g, ""))) {
          e.accountNumber = "Account Number must be 6 to 20 digits.";
        }
        if (accountNumber.replace(/\s+/g, "") !== confirmAccountNumber.replace(/\s+/g, "")) {
          e.confirmAccountNumber = "Account Number and Confirm Account Number do not match.";
        }
      }
      if (ifscCode.trim() && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim().toUpperCase())) {
        e.ifscCode = "Enter a valid 11-character IFSC code (e.g. SBIN0001234).";
      }
      if ((accountNumber.trim() || ifscCode.trim()) && (!bankName.trim() || !branchName.trim())) {
        e.bankName = "Bank Name and Branch Name are required when bank details are provided.";
      }
    }

    if (stepIdx === 6) {
      for (const slot of DOC_SLOTS) {
        if (!uploadedDocs.some((d) => d.kind === slot.kind)) {
          e[`doc_${slot.kind}`] = `${slot.label} is required for verification.`;
        }
      }
      if (
        !declarations.accurateInfo ||
        !declarations.agreeToPartnerTerms ||
        !declarations.understandVerificationPolicy
      ) {
        e.declarations = "Please accept all required declarations.";
      }
    }

    return e;
  }

  function scrollToField(fieldKey: string) {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(`[data-field="${fieldKey}"]`);
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (target) {
        target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
        const focusable = target.matches("input, select, textarea, button")
          ? target
          : target.querySelector<HTMLElement>("input, select, textarea, button");
        focusable?.focus({ preventScroll: true });
      } else {
        sectionCardRef.current?.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "start",
        });
      }
    });
  }

  function clearError(fieldKey: string) {
    setIsDirty(true);
    setFormBannerError(null);
    setErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  }

  function handleAddCustomLanguage() {
    setCustomLanguageError(null);
    const trimmed = customLanguageInput.trim();
    if (!trimmed) {
      setCustomLanguageError("Enter a language name.");
      return;
    }
    if (trimmed.length < 2 || trimmed.length > 40) {
      setCustomLanguageError("Language name must be between 2 and 40 characters.");
      return;
    }
    if (/^(other|other\s*\/\s*add custom language)$/i.test(trimmed)) {
      setCustomLanguageError("Enter the actual language name.");
      return;
    }
    const lower = trimmed.toLowerCase();
    if (languages.some((l) => l.toLowerCase() === lower)) {
      setCustomLanguageError("This language is already selected.");
      return;
    }
    const matchedPredefined = LANGUAGE_OPTIONS.find((l) => l.toLowerCase() === lower);
    if (matchedPredefined) {
      setLanguages((prev) => [...prev, matchedPredefined]);
    } else {
      setLanguages((prev) => [...prev, trimmed]);
    }
    setCustomLanguageInput("");
    setLanguageSelect("");
    clearError("languages");
  }

  async function handleAvatarUpload(file: File) {
    setAvatarError(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      const msg = "Profile photo must be JPG or PNG.";
      setAvatarError(msg);
      push(msg, "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = "Profile photo must be 5 MB or smaller.";
      setAvatarError(msg);
      push(msg, "err");
      return;
    }
    setAvatarUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "avatar");
      fd.append("visibility", "PUBLIC");
      const uploaded = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
      setAvatarFileId(uploaded.id);
      push("Profile photo uploaded.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not upload photo.";
      setAvatarError(msg);
      push(msg, "err");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleGalleryFilesUpload(files: FileList | File[], replaceIndex?: number) {
    setGalleryError(null);
    const list = Array.from(files);
    if (list.length === 0) return;

    if (replaceIndex === undefined && galleryImages.length + list.length > MAX_GALLERY_IMAGES) {
      const msg = `You can upload up to ${MAX_GALLERY_IMAGES} clinic gallery images.`;
      setGalleryError(msg);
      push(msg, "err");
      return;
    }

    for (const file of list) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        const msg = "Gallery images must be JPG, PNG, or WEBP.";
        setGalleryError(msg);
        push(msg, "err");
        return;
      }
      if (file.size > MAX_GALLERY_BYTES) {
        const msg = "Each gallery image must be 5 MB or smaller.";
        setGalleryError(msg);
        push(msg, "err");
        return;
      }
    }

    setGalleryUploading(true);
    try {
      const uploadedItems: GalleryImageItem[] = [];
      for (const file of list) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("purpose", "doctor_gallery");
        fd.append("visibility", "PRIVATE");
        const uploaded = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
        uploadedItems.push({ fileId: uploaded.id, cover: false, caption: "" });
      }

      if (replaceIndex !== undefined && uploadedItems[0]) {
        setGalleryImages((prev) =>
          prev.map((item, i) =>
            i === replaceIndex ? { ...item, fileId: uploadedItems[0].fileId } : item,
          ),
        );
        push("Clinic image replaced.", "ok");
      } else {
        setGalleryImages((prev) => {
          const next = [...prev, ...uploadedItems];
          if (next.length > 0 && !next.some((img) => img.cover)) {
            next[0].cover = true;
          }
          return next;
        });
        push(
          uploadedItems.length === 1
            ? "Clinic image uploaded."
            : `${uploadedItems.length} clinic images uploaded.`,
          "ok",
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not upload gallery image.";
      setGalleryError(msg);
      push(msg, "err");
    } finally {
      setGalleryUploading(false);
    }
  }

  async function handleDocumentUpload(kind: string, file: File) {
    if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) {
      push("Document must be JPG, PNG, or PDF.", "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      push("Document must be 5 MB or smaller.", "err");
      return;
    }
    setUploadingKind(kind);
    try {
      const existing = uploadedDocs.find((d) => d.kind === kind);
      if (existing) {
        await api(`/api/doctors/provider/documents/${existing.id}`, { method: "DELETE" }).catch(() => {});
      }
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "verification");
      fd.append("kind", kind);
      const uploaded = await api<{ id: string; fileName: string }>("/api/uploads", {
        method: "POST",
        body: fd,
      });
      setUploadedDocs((prev) => [
        ...prev.filter((d) => d.kind !== kind),
        { id: uploaded.id, name: uploaded.fileName, kind },
      ]);
      clearError(`doc_${kind}`);
      push("Document uploaded.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not upload document.", "err");
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleDeleteDocument(fileId: string) {
    try {
      await api(`/api/doctors/provider/documents/${fileId}`, { method: "DELETE" });
      setUploadedDocs((prev) => prev.filter((d) => d.id !== fileId));
      push("Document removed.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not remove document.", "err");
    }
  }

  async function persistDraft(showToast = true): Promise<boolean> {
    if (savingDraft) return false;
    setSavingDraft(true);
    try {
      await api("/api/doctors/provider/profile", {
        method: isEditMode ? "PUT" : "POST",
        body: JSON.stringify(buildPayload(!isEditMode)),
      });
      setHasSavedProfile(true);
      setIsDirty(false);
      setLastSavedAt(new Date().toISOString());
      if (accountNumber.trim()) {
        const clean = accountNumber.replace(/\s+/g, "");
        setAccountNumberMasked(`${"X".repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`);
        setAccountNumber("");
        setConfirmAccountNumber("");
      }
      if (showToast) {
        setSuccessModal({
          heading: isEditMode ? "Changes saved" : "Draft saved",
          message: isEditMode
            ? "Your doctor profile changes have been saved."
            : "Your doctor profile draft has been saved. You can continue now or resume later.",
          buttonText: "Continue",
        });
      }
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save draft.";
      const mapped = mapBackendErrorToStep(msg);
      if (mapped?.fieldKey) {
        setErrors((prev) => ({ ...prev, [mapped.fieldKey!]: msg }));
        scrollToField(mapped.fieldKey);
      }
      push(msg, "err");
      return false;
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleSaveEditChanges(returnToReview = false) {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      const firstKey = Object.keys(stepErrors)[0];
      setFormBannerError(stepErrors[firstKey]);
      push("Please fix the highlighted fields before saving.", "err");
      scrollToField(firstKey);
      return;
    }
    setErrors({});
    setFormBannerError(null);
    const ok = await persistDraft(false);
    if (!ok) return;
    push("Profile changes saved successfully.", "ok");
    if (returnToReview) {
      await onSaveSuccess?.();
    } else {
      setSuccessModal({
        heading: "Profile Updated",
        message: "Your changes have been saved. You can continue editing other sections or return to Profile Review.",
        buttonText: "Back to Profile Review",
      });
    }
  }

  function requestCancelEdit() {
    if (isDirtyRef.current) {
      setDiscardDialogOpen(true);
      return;
    }
    onCancelEdit?.();
  }

  async function handleNext() {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      const firstKey = Object.keys(stepErrors)[0];
      setFormBannerError(stepErrors[firstKey]);
      push("Please fix the highlighted fields before continuing.", "err");
      scrollToField(firstKey);
      return;
    }
    setErrors({});
    setFormBannerError(null);
    const saved = await persistDraft(false);
    if (isEditMode && !saved) return;
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
    if (typeof window !== "undefined") {
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
    }
  }

  function handlePrevious() {
    setErrors({});
    setFormBannerError(null);
    setStep((s) => Math.max(0, s - 1));
  }

  function mapBackendErrorToStep(message: string): { stepIdx: number; fieldKey?: string } | null {
    if (/doctor name|name/i.test(message)) return { stepIdx: 0, fieldKey: "doctorName" };
    if (/phone/i.test(message)) return { stepIdx: 0, fieldKey: "phone" };
    if (/specialization/i.test(message)) return { stepIdx: 1, fieldKey: "specialization" };
    if (/registration/i.test(message)) return { stepIdx: 1, fieldKey: "registrationNumber" };
    if (/experience/i.test(message)) return { stepIdx: 1, fieldKey: "experienceYears" };
    if (/graduation|qualification/i.test(message)) return { stepIdx: 1, fieldKey: "qualifications" };
    if (/bio/i.test(message)) return { stepIdx: 1, fieldKey: "bio" };
    if (/clinic|address|pincode/i.test(message)) return { stepIdx: 2, fieldKey: "clinicName" };
    if (/mode|fee/i.test(message)) return { stepIdx: 3, fieldKey: "modes" };
    if (/blocked date|slot|break|availability/i.test(message)) return { stepIdx: 4, fieldKey: "availability" };
    if (/upi|account|ifsc|bank/i.test(message)) return { stepIdx: 5, fieldKey: "upiId" };
    if (/document|declaration/i.test(message)) return { stepIdx: 6 };
    return null;
  }

  async function handleSubmitForVerification() {
    if (submitting) return;
    const stepErrorMaps = WIZARD_STEPS.map((_, idx) => validateStep(idx));
    const firstInvalidStep = stepErrorMaps.findIndex((m) => Object.keys(m).length > 0);
    if (firstInvalidStep >= 0) {
      const merged = Object.assign({}, ...stepErrorMaps);
      const firstKey = Object.keys(stepErrorMaps[firstInvalidStep])[0];
      setErrors(merged);
      setStep(firstInvalidStep);
      setFormBannerError(
        `Please complete ${WIZARD_STEPS[firstInvalidStep].short}: ${stepErrorMaps[firstInvalidStep][firstKey]}`,
      );
      push("Please complete all required fields and documents before submitting.", "err");
      scrollToField(firstKey);
      return;
    }
    setErrors({});
    setFormBannerError(null);
    setSubmitting(true);
    try {
      await api("/api/doctors/provider/profile", {
        method: "POST",
        body: JSON.stringify(buildPayload(false)),
      });
      await api("/api/doctors/provider/submit", { method: "POST" });
      setVerificationStatus("PENDING_REVIEW");
      setSuccessModal({
        heading: "Application Submitted Successfully",
        message:
          "Your professional doctor profile has been submitted for administrator verification and is awaiting approval.",
        buttonText: "View Verification Status",
        href: "/doctors/verification-status",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not submit profile.";
      const mapped = mapBackendErrorToStep(msg);
      if (mapped) {
        setStep(mapped.stepIdx);
        if (mapped.fieldKey) {
          setErrors((prev) => ({ ...prev, [mapped.fieldKey!]: msg }));
          scrollToField(mapped.fieldKey);
        }
      }
      setFormBannerError(msg);
      push(msg, "err");
    } finally {
      setSubmitting(false);
    }
  }

  const sectionValidations = useMemo(
    () => WIZARD_STEPS.map((_, idx) => validateStep(idx)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      doctorName,
      phone,
      specialization,
      qualifications,
      registrationNumber,
      experienceYears,
      bio,
      languages,
      services,
      clinicName,
      clinicAddress,
      country,
      stateName,
      district,
      pinCode,
      selectedModes,
      feeInPerson,
      feeOnline,
      feeChat,
      durationMinutes,
      bufferMinutes,
      schedule,
      breakStart,
      breakEnd,
      upiId,
      accountHolderName,
      accountNumber,
      confirmAccountNumber,
      accountNumberMasked,
      ifscCode,
      bankName,
      branchName,
      uploadedDocs,
      declarations,
    ],
  );

  const completedCount = sectionValidations.filter((m) => Object.keys(m).length === 0).length;
  const completionPct = Math.round((completedCount / WIZARD_STEPS.length) * 100);
  const allMissingMessages = sectionValidations.flatMap((m) => Object.values(m));
  const statusMeta = formatVerificationLabel(verificationStatus, hasSavedProfile);

  if (loading) {
    return (
      <div className="surface flex items-center justify-center py-16 text-sm text-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--primary-button)]" />
        Loading your doctor profile…
      </div>
    );
  }

  const ActiveIcon = WIZARD_STEPS[step].icon;
  const coverGalleryImage = galleryImages.find((g) => g.cover) || galleryImages[0] || null;

  return (
    <div className="space-y-5">
      {isEditMode ? (
        <div className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
              Editing Doctor Profile
            </p>
            <p className="text-xs text-muted">
              Update any section below. Your existing saved data and documents are preserved.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingDraft || submitting}
              onClick={requestCancelEdit}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Back to Profile Review</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Progress & Status Header Card */}
      <div className="surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.tone}`}
            >
              {statusMeta.label}
            </span>
            <span className="text-xs font-semibold text-[var(--navy)]">
              {completedCount} of {WIZARD_STEPS.length} sections complete
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {lastSavedAt ? (
              <span className="text-muted">
                Last saved: {new Date(lastSavedAt).toLocaleString("en-IN")}
              </span>
            ) : null}
            <span className="font-bold text-[var(--primary-button)]">{completionPct}%</span>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--rose-soft)]">
          <div
            className="h-full rounded-full bg-[var(--primary-button)] transition-all duration-500 motion-reduce:transition-none"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {allMissingMessages.length > 0 ? (
            <p className="text-muted">
              Still needed: {allMissingMessages.slice(0, 3).join(" · ")}
              {allMissingMessages.length > 3 ? ` (+${allMissingMessages.length - 3} more)` : ""}
            </p>
          ) : (
            <p className="font-medium text-emerald-700">
              All required profile information is complete and ready for verification.
            </p>
          )}
        </div>

        {reviewNote ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold">Administrator Feedback: </span>
              <span>{reviewNote}</span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Responsive Mobile Step Selector (< lg) */}
      <div className="surface p-3 lg:hidden">
        <label htmlFor="mobile-doctor-step" className="block text-[11px] font-bold uppercase tracking-wider text-muted">
          Jump to Profile Section
        </label>
        <select
          id="mobile-doctor-step"
          value={step}
          onChange={(e) => {
            setFormBannerError(null);
            setStep(Number(e.target.value));
          }}
          className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-[var(--navy)]"
        >
          {WIZARD_STEPS.map((item, idx) => {
            const isComplete = Object.keys(sectionValidations[idx]).length === 0;
            return (
              <option key={item.id} value={idx}>
                {idx + 1}. {item.short} ({isComplete ? "Complete" : "Incomplete"})
              </option>
            );
          })}
        </select>
      </div>

      {/* 2-Column Wizard Layout (Sticky Left Section Navigation + Scrolling Right Form Card) */}
      <div className="grid items-start gap-4 lg:grid-cols-[260px_1fr]">
        <nav
          className="surface hidden h-max p-3 lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
          aria-label="Doctor onboarding sections"
        >
          <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-muted">
            Profile Sections
          </div>
          <div className="grid gap-1">
            {WIZARD_STEPS.map((item, index) => {
              const Icon = item.icon;
              const isCurrent = index === step;
              const isComplete = Object.keys(sectionValidations[index]).length === 0;
              const hasStepError = Object.keys(errors).some((errKey) =>
                Object.prototype.hasOwnProperty.call(sectionValidations[index], errKey),
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFormBannerError(null);
                    setStep(index);
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isCurrent
                      ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)] shadow-xs"
                      : hasStepError
                        ? "border-rose-200 bg-rose-50/50 text-rose-800 hover:bg-rose-50"
                        : "border-transparent bg-transparent text-[var(--navy)] hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold transition ${
                      isCurrent
                        ? "bg-[var(--primary-button)] text-white"
                        : isComplete
                          ? "bg-emerald-100 text-emerald-700"
                          : hasStepError
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {isComplete && !isCurrent ? <Check className="h-3.5 w-3.5" /> : <span>{index + 1}</span>}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      <span className="truncate text-xs font-semibold">{item.short}</span>
                    </div>
                    <span
                      className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-wide ${
                        hasStepError
                          ? "text-rose-600"
                          : isComplete
                            ? "text-emerald-700"
                            : "text-muted"
                      }`}
                    >
                      {hasStepError ? "Needs attention" : isComplete ? "Complete" : "Incomplete"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Active Section Form Card */}
        <section ref={sectionCardRef} className="surface min-w-0 p-5 sm:p-7">
          <div className="border-b border-line pb-4">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--primary-button)]">
              <ActiveIcon className="h-4 w-4" />
              <span>
                SECTION {step + 1} OF {WIZARD_STEPS.length}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-[var(--navy)]">{WIZARD_STEPS[step].short}</h2>
            <p className="mt-1 text-xs text-muted">{WIZARD_STEPS[step].description}</p>
          </div>

          {formBannerError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{formBannerError}</span>
            </div>
          ) : null}

          <div
            key={WIZARD_STEPS[step].id}
            className="mt-5 transition-opacity duration-200 motion-reduce:transition-none"
          >
            {/* STEP 1 – Personal Information */}
            {step === 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="col-span-full rounded-2xl border border-line bg-[#f8fafc] p-4">
                  <Field
                    label="Profile Photograph"
                    error={avatarError}
                    help="Upload a clear professional photograph in JPG or PNG format, within the permitted 5 MB file size."
                  >
                    <div className="mt-1 flex flex-wrap items-center gap-4">
                      {avatarFileId ? (
                        <img
                          src={`/api/files/${avatarFileId}`}
                          alt="Doctor profile preview"
                          className="h-20 w-20 rounded-full border border-line object-cover shadow-xs"
                        />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-slate-300 bg-white text-xs font-medium text-muted">
                          No Photo
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                          {avatarUploading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary-button)]" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {avatarUploading
                              ? "Uploading…"
                              : avatarFileId
                                ? "Replace Photo"
                                : "Upload Photo"}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png"
                            className="sr-only"
                            disabled={avatarUploading}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleAvatarUpload(f);
                              e.currentTarget.value = "";
                            }}
                          />
                        </label>
                        {avatarFileId ? (
                          <button
                            type="button"
                            onClick={() => setAvatarFileId("")}
                            className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                          >
                            Remove Photo
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </Field>
                </div>

                <div data-field="doctorName">
                  <Field
                    label="Doctor Name"
                    required
                    error={errors.doctorName}
                    help="Enter your full professional name as it appears on your medical registration documents."
                  >
                    <input
                      type="text"
                      value={doctorName}
                      onChange={(e) => {
                        setDoctorName(e.target.value);
                        clearError("doctorName");
                      }}
                      placeholder="Dr. Priya Sharma"
                      className={inputClass(Boolean(errors.doctorName))}
                    />
                  </Field>
                </div>

                <div>
                  <Field
                    label="Registered Email"
                    required
                    help="This email was verified during registration and cannot be edited here."
                  >
                    <div className="relative flex items-center">
                      <Lock className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
                      <input
                        type="email"
                        value={email}
                        readOnly
                        disabled
                        className="w-full cursor-not-allowed rounded-xl border border-line bg-slate-100 py-2.5 pl-9 pr-3 text-sm text-muted"
                      />
                    </div>
                  </Field>
                </div>

                <div data-field="phone">
                  <Field
                    label="Phone Number"
                    required
                    error={errors.phone}
                    help="Enter a valid contact number using 10 to 15 digits (e.g. +91 98765 43210)."
                  >
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        clearError("phone");
                      }}
                      placeholder="+91 98765 43210"
                      className={inputClass(Boolean(errors.phone))}
                    />
                  </Field>
                </div>

                <div>
                  <Field
                    label="Gender"
                    help="Select your gender for patient discovery and profile preferences."
                  >
                    <select
                      value={gender}
                      onChange={(e) =>
                        setGender(e.target.value as "FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY")
                      }
                      className={inputClass()}
                    >
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                      <option value="OTHER">Other</option>
                      <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                    </select>
                  </Field>
                </div>
              </div>
            ) : null}

            {/* STEP 2 – Professional Details */}
            {step === 1 ? (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div data-field="specialization">
                    <Field
                      label="Specialization"
                      required
                      error={errors.specialization}
                      help="Select your primary area of medical specialization."
                    >
                      <select
                        value={specialization}
                        onChange={(e) => {
                          setSpecialization(e.target.value);
                          clearError("specialization");
                        }}
                        className={inputClass(Boolean(errors.specialization))}
                      >
                        {SPECIALIZATION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div data-field="registrationNumber">
                    <Field
                      label="Medical Registration Number"
                      required
                      error={errors.registrationNumber}
                      help="Enter the registration number issued by your medical registration authority (3–60 characters)."
                    >
                      <input
                        type="text"
                        value={registrationNumber}
                        onChange={(e) => {
                          setRegistrationNumber(e.target.value);
                          clearError("registrationNumber");
                        }}
                        placeholder="NMC-2020-12345"
                        className={inputClass(Boolean(errors.registrationNumber))}
                      />
                    </Field>
                  </div>

                  <div data-field="experienceYears">
                    <Field
                      label="Years of Experience"
                      required
                      error={errors.experienceYears}
                      help={`Enter your total years of professional medical experience (${DOCTOR_EXPERIENCE_MIN}–${DOCTOR_EXPERIENCE_MAX} years).`}
                    >
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={experienceYears}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 2);
                          if (digitsOnly !== "" && Number(digitsOnly) > DOCTOR_EXPERIENCE_MAX) {
                            setErrors((prev) => ({
                              ...prev,
                              experienceYears: `Years of experience must be between ${DOCTOR_EXPERIENCE_MIN} and ${DOCTOR_EXPERIENCE_MAX}.`,
                            }));
                            return;
                          }
                          setExperienceYears(digitsOnly);
                          clearError("experienceYears");
                        }}
                        placeholder="0"
                        className={inputClass(Boolean(errors.experienceYears))}
                      />
                    </Field>
                  </div>
                </div>

                {/* Qualifications (without Stream / Specialty) */}
                <div data-field="qualifications" className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-xs font-semibold text-[var(--navy)]">
                        Qualifications <span className="ml-1 text-rose-500">*</span>
                      </label>
                      <p className="text-[11px] text-muted">
                        Select your completed medical qualification, awarding institution, and passed-out year.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQualifications((prev) => [
                          ...prev,
                          {
                            id: `q-${Date.now()}`,
                            degreeName: "MD",
                            university: "",
                            completionYear: currentYear,
                          },
                        ])
                      }
                      className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Another Degree</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {qualifications.map((q, idx) => (
                      <div
                        key={q.id}
                        className="grid gap-3 rounded-xl border border-line bg-[#f8fafc] p-3.5 sm:grid-cols-[1fr_1.4fr_1fr]"
                      >
                        <Field
                          label="Qualification"
                          required
                          help="Select your completed medical qualification."
                        >
                          <select
                            value={q.degreeName}
                            onChange={(e) => {
                              setQualifications((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, degreeName: e.target.value } : item,
                                ),
                              );
                              clearError("qualifications");
                            }}
                            className={inputClass(Boolean(errors.qualifications))}
                          >
                            {QUALIFICATION_OPTIONS.map((deg) => (
                              <option key={deg} value={deg}>
                                {deg}
                              </option>
                            ))}
                          </select>
                        </Field>

                        <Field
                          label="University / Institution"
                          help="Enter the name of the institution that awarded this qualification."
                        >
                          <input
                            type="text"
                            value={q.university}
                            onChange={(e) =>
                              setQualifications((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, university: e.target.value } : item,
                                ),
                              )
                            }
                            placeholder="e.g. AIIMS New Delhi"
                            className={inputClass()}
                          />
                        </Field>

                        <Field
                          label="Passed-Out Year"
                          required
                          help={`Select the year in which you completed this qualification (${DOCTOR_QUALIFICATION_MIN_YEAR}–${currentYear}).`}
                        >
                          <div className="flex items-center gap-2">
                            <select
                              value={q.completionYear}
                              onChange={(e) => {
                                const yr = Number(e.target.value);
                                setQualifications((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, completionYear: yr } : item,
                                  ),
                                );
                                clearError("qualifications");
                              }}
                              className={inputClass(Boolean(errors.qualifications))}
                            >
                              {yearOptions.map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                            {qualifications.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setQualifications((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label="Remove degree"
                                className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>
                        </Field>
                      </div>
                    ))}
                  </div>
                  {errors.qualifications ? (
                    <p className="text-[11px] font-medium text-rose-600">⚠ {errors.qualifications}</p>
                  ) : null}
                </div>

                {/* Professional Bio */}
                <div data-field="bio">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[var(--navy)]">
                      Professional Biography <span className="ml-1 text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-muted">
                      {bio.trim().length} / 2000 characters (min 50)
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={bio}
                    onChange={(e) => {
                      setBio(e.target.value);
                      clearError("bio");
                    }}
                    placeholder="Describe your clinical background, expertise and approach to patient care..."
                    className={inputClass(Boolean(errors.bio))}
                  />
                  {errors.bio ? (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">⚠ {errors.bio}</p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-muted">
                    Describe your professional background, clinical expertise and approach to patient care (50–2,000 characters).
                  </p>
                </div>

                {/* Languages with Custom Language Support */}
                <div data-field="languages" className="space-y-2">
                  <Field
                    label="Languages"
                    required
                    error={errors.languages}
                    help="Select all languages in which you can comfortably communicate with patients."
                  >
                    <div className="flex flex-wrap gap-2">
                      {languages.map((lang) => (
                        <span
                          key={lang}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)]"
                        >
                          <span>{lang}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setLanguages((prev) => prev.filter((l) => l !== lang));
                              clearError("languages");
                            }}
                            aria-label={`Remove ${lang}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={languageSelect}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomLanguageError(null);
                          if (val === CUSTOM_LANGUAGE_SENTINEL) {
                            setLanguageSelect(CUSTOM_LANGUAGE_SENTINEL);
                            return;
                          }
                          if (val && !languages.some((l) => l.toLowerCase() === val.toLowerCase())) {
                            setLanguages((prev) => [...prev, val]);
                            clearError("languages");
                          }
                          setLanguageSelect("");
                        }}
                        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)] sm:w-72"
                      >
                        <option value="">Select a language…</option>
                        {availablePredefinedLanguages.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                        <option value={CUSTOM_LANGUAGE_SENTINEL}>Other / Add Custom Language</option>
                      </select>
                    </div>

                    {languageSelect === CUSTOM_LANGUAGE_SENTINEL ? (
                      <div className="mt-2 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/40 p-3 space-y-2">
                        <label
                          htmlFor="custom-language-input"
                          className="block text-xs font-semibold text-[var(--navy)]"
                        >
                          Custom Language Name
                        </label>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            id="custom-language-input"
                            type="text"
                            maxLength={40}
                            value={customLanguageInput}
                            onChange={(e) => {
                              setCustomLanguageInput(e.target.value);
                              setCustomLanguageError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddCustomLanguage();
                              }
                            }}
                            placeholder="e.g. Konkani, Tulu, Maithili"
                            className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none focus:border-[var(--primary-button)]"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomLanguage}
                            className="bg-brand inline-flex shrink-0 items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add Language</span>
                          </button>
                        </div>
                        {customLanguageError ? (
                          <p className="text-[11px] font-medium text-rose-600">⚠ {customLanguageError}</p>
                        ) : (
                          <p className="text-[11px] text-muted">
                            Enter a language not listed above (2–40 characters). Duplicate languages are prevented.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </Field>
                </div>

                {/* Services Offered */}
                <div data-field="services">
                  <Field
                    label="Services Offered"
                    required
                    error={errors.services}
                    help="Select one or more clinical services you provide to patients."
                  >
                    <div className="flex flex-wrap gap-2">
                      {DOCTOR_SERVICES_MASTER.map((svc) => {
                        const selected = services.includes(svc);
                        return (
                          <button
                            key={svc}
                            type="button"
                            onClick={() => {
                              setServices((prev) =>
                                prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc],
                              );
                              clearError("services");
                            }}
                            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                              selected
                                ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white shadow-xs"
                                : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)] hover:bg-[var(--rose-soft)]/50"
                            }`}
                          >
                            {svc}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                </div>
              </div>
            ) : null}

            {/* STEP 3 – Clinic & Location */}
            {step === 2 ? (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div data-field="clinicName">
                    <Field
                      label="Hospital / Clinic Name"
                      required
                      error={errors.clinicName}
                      help="Enter the official name of the hospital or clinic where you practice."
                    >
                      <input
                        type="text"
                        value={clinicName}
                        onChange={(e) => {
                          setClinicName(e.target.value);
                          clearError("clinicName");
                        }}
                        placeholder="City Women Health Clinic"
                        className={inputClass(Boolean(errors.clinicName))}
                      />
                    </Field>
                  </div>

                  <div data-field="clinicAddress">
                    <Field
                      label="Clinic Address"
                      required
                      error={errors.clinicAddress}
                      help="Enter the complete practice address, including relevant landmarks."
                    >
                      <input
                        type="text"
                        value={clinicAddress}
                        onChange={(e) => {
                          setClinicAddress(e.target.value);
                          clearError("clinicAddress");
                        }}
                        placeholder="Suite 401, Healthcare Towers, 14th Road"
                        className={inputClass(Boolean(errors.clinicAddress))}
                      />
                    </Field>
                  </div>

                  <div data-field="country">
                    <Field
                      label="Country"
                      required
                      error={errors.country}
                      help="Select the country where your primary practice is located."
                    >
                      <select
                        value={country}
                        onChange={(e) => {
                          setCountry(e.target.value);
                          clearError("country");
                        }}
                        className={inputClass(Boolean(errors.country))}
                      >
                        {countries.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div data-field="stateName">
                    <Field
                      label="State / UT"
                      required
                      error={errors.stateName}
                      help="Select the state or union territory of your clinic."
                    >
                      <select
                        value={stateName}
                        onChange={(e) => {
                          setStateName(e.target.value);
                          clearError("stateName");
                        }}
                        className={inputClass(Boolean(errors.stateName))}
                      >
                        {states.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div data-field="district">
                    <Field
                      label="District / City"
                      required
                      error={errors.district}
                      help="Select the city or district where patients can visit your clinic."
                    >
                      <select
                        value={district}
                        onChange={(e) => {
                          setDistrict(e.target.value);
                          clearError("district");
                        }}
                        className={inputClass(Boolean(errors.district))}
                      >
                        {districts.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div data-field="pinCode">
                    <Field
                      label="Pincode"
                      required
                      error={errors.pinCode}
                      help={
                        country.trim().toLowerCase() === "india"
                          ? "Enter your clinic's valid 6-digit postal PIN code."
                          : currentCountryMeta?.pincodeHint
                            ? `Enter the valid postal code (${currentCountryMeta.pincodeHint}).`
                            : "Enter your clinic's valid postal code."
                      }
                    >
                      <input
                        type="text"
                        inputMode={country.trim().toLowerCase() === "india" ? "numeric" : "text"}
                        maxLength={country.trim().toLowerCase() === "india" ? 6 : 12}
                        value={pinCode}
                        onChange={(e) => {
                          const isIndia = country.trim().toLowerCase() === "india";
                          const nextVal = isIndia
                            ? e.target.value.replace(/\D/g, "").slice(0, 6)
                            : e.target.value.replace(/[^a-zA-Z0-9\s-]/g, "").slice(0, 12);
                          setPinCode(nextVal);
                          if (isIndia && nextVal.startsWith("0")) {
                            setErrors((prev) => ({
                              ...prev,
                              pinCode: "Please enter a valid Indian PIN code.",
                            }));
                          } else {
                            clearError("pinCode");
                          }
                        }}
                        placeholder={country.trim().toLowerCase() === "india" ? "560001" : currentCountryMeta?.pincodeHint || "Postal code"}
                        className={inputClass(Boolean(errors.pinCode))}
                      />
                    </Field>
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4">
                  <label className="mb-1 block text-xs font-semibold text-[var(--navy)]">
                    Google Maps Clinic Location <span className="ml-1 text-[10px] font-normal text-muted">(Optional)</span>
                  </label>
                  <p className="mb-2.5 text-[11px] text-muted">
                    Pin your clinic location on the map so patients can get accurate directions.
                  </p>
                  <ClinicMapPicker
                    latitude={mapLoc.latitude}
                    longitude={mapLoc.longitude}
                    mapAddress={mapLoc.mapAddress}
                    googleMapsUrl={mapLoc.googleMapsUrl}
                    onSelect={setMapLoc}
                  />
                </div>
              </div>
            ) : null}

            {/* STEP 4 – Consultation & Fees (Dynamic Fee Fields) */}
            {step === 3 ? (
              <div className="space-y-5">
                <div data-field="modes">
                  <Field
                    label="Consultation Mode"
                    required
                    error={errors.modes}
                    help="Select the consultation methods you offer to patients. Fee fields below update automatically for your selected modes."
                  >
                    <div className="grid gap-3 sm:grid-cols-3">
                      {[
                        {
                          id: "IN_PERSON",
                          label: "In-Person Consultation",
                          desc: "Face-to-face clinic visits at your practice address.",
                          icon: Building2,
                        },
                        {
                          id: "VIDEO",
                          label: "Video Consultation",
                          desc: "Scheduled remote video consultation (telemedicine).",
                          icon: Video,
                        },
                        {
                          id: "CHAT",
                          label: "Chat Consultation",
                          desc: "Private text-based consultation via secure messaging.",
                          icon: MessageSquare,
                        },
                      ].map((mode) => {
                        const ModeIcon = mode.icon;
                        const active = selectedModes.includes(mode.id);
                        return (
                          <label
                            key={mode.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                              active
                                ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--navy)] shadow-2xs"
                                : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              className="mt-0.5 accent-[var(--primary-button)]"
                              onChange={() => {
                                setSelectedModes((prev) =>
                                  prev.includes(mode.id)
                                    ? prev.filter((m) => m !== mode.id)
                                    : [...prev, mode.id],
                                );
                                clearError("modes");
                              }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-bold">
                                <ModeIcon
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    active ? "text-[var(--primary-button)]" : "text-muted"
                                  }`}
                                />
                                <span>{mode.label}</span>
                              </div>
                              <p className="mt-1 text-[11px] leading-snug text-muted">{mode.desc}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </Field>
                </div>

                {/* Dynamic Fee Fields based on Selected Modes */}
                {selectedModes.length > 0 ? (
                  <div className="grid gap-4 sm:grid-cols-3 transition-all duration-200 motion-reduce:transition-none">
                    {selectedModes.includes("IN_PERSON") ? (
                      <div data-field="feeInPerson">
                        <Field
                          label="In-Person Consultation Fee (₹)"
                          required
                          error={errors.feeInPerson}
                          help="Enter the amount in INR (₹) charged for an in-person clinic visit."
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            value={feeInPerson}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                              setFeeInPerson(cleaned);
                              clearError("feeInPerson");
                            }}
                            placeholder="800"
                            className={inputClass(Boolean(errors.feeInPerson))}
                          />
                        </Field>
                      </div>
                    ) : null}

                    {selectedModes.includes("VIDEO") ? (
                      <div data-field="feeOnline">
                        <Field
                          label="Video Consultation Fee (₹)"
                          required
                          error={errors.feeOnline}
                          help="Enter the amount in INR (₹) charged for a video consultation."
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            value={feeOnline}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                              setFeeOnline(cleaned);
                              clearError("feeOnline");
                            }}
                            placeholder="600"
                            className={inputClass(Boolean(errors.feeOnline))}
                          />
                        </Field>
                      </div>
                    ) : null}

                    {selectedModes.includes("CHAT") ? (
                      <div data-field="feeChat">
                        <Field
                          label="Chat Consultation Fee (₹)"
                          required
                          error={errors.feeChat}
                          help="Enter the amount in INR (₹) charged for a chat consultation (enter 0 if free)."
                        >
                          <input
                            type="text"
                            inputMode="decimal"
                            value={feeChat}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                              setFeeChat(cleaned);
                              clearError("feeChat");
                            }}
                            placeholder="400"
                            className={inputClass(Boolean(errors.feeChat))}
                          />
                        </Field>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    Select at least one consultation mode above to configure its consultation fee.
                  </div>
                )}

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-[#f8fafc] px-4 py-3 text-xs text-[var(--navy)]">
                  <input
                    type="checkbox"
                    checked={emergencyAvailable}
                    className="mt-0.5 accent-[var(--primary-button)]"
                    onChange={(e) => setEmergencyAvailable(e.target.checked)}
                  />
                  <div>
                    <span className="font-semibold">Emergency / Instant Consultation Available</span>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Indicate if you accept urgent same-day consultation requests when slots are open.
                    </p>
                  </div>
                </label>
              </div>
            ) : null}

            {/* STEP 5 – Availability */}
            {step === 4 ? (
              <div className="space-y-6">
                {/* 1. Appointment Configuration */}
                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                    Appointment Configuration
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div data-field="durationMinutes">
                      <Field
                        label="Appointment Duration (minutes)"
                        required
                        error={errors.durationMinutes}
                        help="Specify the duration of each patient appointment in minutes (10–120)."
                      >
                        <input
                          type="number"
                          min={10}
                          max={120}
                          value={durationMinutes}
                          onChange={(e) => {
                            setDurationMinutes(e.target.value);
                            clearError("durationMinutes");
                          }}
                          className={inputClass(Boolean(errors.durationMinutes))}
                        />
                      </Field>
                    </div>
                    <div data-field="bufferMinutes">
                      <Field
                        label="Buffer Time (minutes)"
                        error={errors.bufferMinutes}
                        help="Specify the additional time required between consecutive appointments (0–60)."
                      >
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={bufferMinutes}
                          onChange={(e) => {
                            setBufferMinutes(e.target.value);
                            clearError("bufferMinutes");
                          }}
                          className={inputClass(Boolean(errors.bufferMinutes))}
                        />
                      </Field>
                    </div>
                  </div>
                </div>

                {/* 2. Break Configuration */}
                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                      Break Configuration
                    </h3>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Appointments will not be available during your configured break period.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 max-w-md">
                    <Field label="Break Start">
                      <input
                        type="time"
                        value={breakStart}
                        onChange={(e) => {
                          setBreakStart(e.target.value);
                          clearError("availability");
                        }}
                        className={inputClass()}
                      />
                    </Field>
                    <Field label="Break End">
                      <input
                        type="time"
                        value={breakEnd}
                        onChange={(e) => {
                          setBreakEnd(e.target.value);
                          clearError("availability");
                        }}
                        className={inputClass()}
                      />
                    </Field>
                  </div>
                </div>

                {/* 3. Weekly Working Schedule */}
                <div data-field="availability" className="space-y-2.5">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                      Weekly Working Schedule <span className="ml-1 text-rose-500">*</span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Enable your working days and configure start/end consultation hours for each day.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {schedule.map((dayItem, dayIdx) => {
                      const label = WEEKDAYS.find((w) => w.key === dayItem.day)?.label || dayItem.day;
                      return (
                        <div
                          key={dayItem.day}
                          className={`rounded-xl border px-3.5 py-3 transition ${
                            dayItem.enabled
                              ? "border-[var(--rose-border)]/70 bg-white"
                              : "border-line bg-[#f8fafc]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[var(--navy)]">
                              <input
                                type="checkbox"
                                checked={dayItem.enabled}
                                className="accent-[var(--primary-button)]"
                                onChange={(e) => {
                                  setSchedule((prev) =>
                                    prev.map((d, i) =>
                                      i === dayIdx ? { ...d, enabled: e.target.checked } : d,
                                    ),
                                  );
                                  clearError("availability");
                                }}
                              />
                              <span>{label}</span>
                            </label>
                            {dayItem.enabled ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSchedule((prev) =>
                                    prev.map((d, i) =>
                                      i === dayIdx
                                        ? {
                                            ...d,
                                            slots: [...d.slots, { startTime: "15:00", endTime: "18:00" }],
                                          }
                                        : d,
                                    ),
                                  );
                                  clearError("availability");
                                }}
                                className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Add Slot</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-muted">Unavailable</span>
                            )}
                          </div>

                          {dayItem.enabled ? (
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {dayItem.slots.map((slot, slotIdx) => (
                                <div
                                  key={slotIdx}
                                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-[#f8fafc] px-2.5 py-1.5"
                                >
                                  <input
                                    type="time"
                                    value={slot.startTime}
                                    onChange={(e) => {
                                      setSchedule((prev) =>
                                        prev.map((d, i) =>
                                          i === dayIdx
                                            ? {
                                                ...d,
                                                slots: d.slots.map((s, si) =>
                                                  si === slotIdx ? { ...s, startTime: e.target.value } : s,
                                                ),
                                              }
                                            : d,
                                        ),
                                      );
                                      clearError("availability");
                                    }}
                                    className="w-28 rounded-lg border border-line bg-white px-2 py-1 text-xs text-[var(--navy)]"
                                  />
                                  <span className="text-xs text-muted">to</span>
                                  <input
                                    type="time"
                                    value={slot.endTime}
                                    onChange={(e) => {
                                      setSchedule((prev) =>
                                        prev.map((d, i) =>
                                          i === dayIdx
                                            ? {
                                                ...d,
                                                slots: d.slots.map((s, si) =>
                                                  si === slotIdx ? { ...s, endTime: e.target.value } : s,
                                                ),
                                              }
                                            : d,
                                        ),
                                      );
                                      clearError("availability");
                                    }}
                                    className="w-28 rounded-lg border border-line bg-white px-2 py-1 text-xs text-[var(--navy)]"
                                  />
                                  {dayItem.slots.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSchedule((prev) =>
                                          prev.map((d, i) =>
                                            i === dayIdx
                                              ? {
                                                  ...d,
                                                  slots: d.slots.filter((_, si) => si !== slotIdx),
                                                }
                                              : d,
                                          ),
                                        )
                                      }
                                      aria-label="Remove slot"
                                      className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {dayItem.enabled ? (() => {
                            const bStartMin = breakStart ? toMinutes(breakStart) : null;
                            const bEndMin = breakEnd ? toMinutes(breakEnd) : null;
                            const breakRange =
                              bStartMin !== null && bEndMin !== null && bStartMin < bEndMin
                                ? { startMinute: bStartMin, endMinute: bEndMin }
                                : null;
                            const parsedIntervals = dayItem.slots
                              .map((s) => ({
                                startMinute: toMinutes(s.startTime),
                                endMinute: toMinutes(s.endTime),
                              }))
                              .filter(
                                (x): x is { startMinute: number; endMinute: number } =>
                                  x.startMinute !== null && x.endMinute !== null && x.endMinute > x.startMinute,
                              );
                            const durNum = Number(durationMinutes) || 30;
                            const bufNum = Number(bufferMinutes) || 0;
                            const dayPreviews = generateDayPreviewSlots({
                              intervals: parsedIntervals,
                              durationMinutes: durNum,
                              bufferMinutes: bufNum,
                              breakRange,
                            });
                            return (
                              <div className="mt-2.5 rounded-xl border border-line bg-[#f8fafc] p-2.5">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-gray)]">
                                  Generated Appointment Slots ({dayPreviews.length})
                                </p>
                                {dayPreviews.length > 0 ? (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {dayPreviews.map((slot) => (
                                      <span
                                        key={`${slot.startMinute}-${slot.endMinute}`}
                                        className="rounded-lg border border-line bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--navy)]"
                                      >
                                        {slot.label}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="mt-1 text-[11px] text-amber-700">
                                    No complete {durNum}-minute appointments fit in the configured intervals.
                                  </p>
                                )}
                              </div>
                            );
                          })() : null}
                        </div>
                      );
                    })}
                  </div>
                  {errors.availability ? (
                    <p className="text-[11px] font-medium text-rose-600">⚠ {errors.availability}</p>
                  ) : null}
                </div>

                {/* 4. Blocked Dates & Holidays */}
                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4 space-y-2.5">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                      Blocked Dates &amp; Holidays{" "}
                      <span className="ml-1 text-[10px] font-normal normal-case text-muted">(Optional)</span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Select today or a future date when you will not be available for consultations.
                    </p>
                  </div>
                  <BlockedDatesCalendarPicker
                    blockedDates={blockedDates}
                    onChange={(nextDates) => setBlockedDates(nextDates)}
                  />
                </div>

                {/* 5. Appointment Confirmation Preferences */}
                <div className="rounded-2xl border border-line bg-[#f8fafc] p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                    Appointment Confirmation Preferences
                  </h3>
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--navy)]">
                    <input
                      type="checkbox"
                      checked={autoConfirm}
                      className="accent-[var(--primary-button)]"
                      onChange={(e) => setAutoConfirm(e.target.checked)}
                    />
                    <span>Auto-confirm appointments after payment</span>
                  </label>
                  <p className="text-[11px] text-muted">
                    When enabled, paid bookings are confirmed automatically without manual approval.
                  </p>
                </div>
              </div>
            ) : null}

            {/* STEP 6 – Payout Information */}
            {step === 5 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div data-field="upiId">
                  <Field
                    label="UPI ID"
                    required
                    error={errors.upiId}
                    help="Enter a valid UPI ID (e.g. name@bank) for settlement payouts."
                  >
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => {
                        setUpiId(e.target.value);
                        clearError("upiId");
                      }}
                      placeholder="doctor@upi"
                      className={inputClass(Boolean(errors.upiId))}
                    />
                  </Field>
                </div>

                <div>
                  <Field
                    label="Account Type"
                    help="Select whether your settlement bank account is Savings or Current."
                  >
                    <select
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value as "SAVINGS" | "CURRENT")}
                      className={inputClass()}
                    >
                      <option value="SAVINGS">Savings</option>
                      <option value="CURRENT">Current</option>
                    </select>
                  </Field>
                </div>

                <div data-field="accountHolderName">
                  <Field
                    label="Account Holder Name"
                    required
                    error={errors.accountHolderName}
                    help="Enter the exact name registered on your bank account."
                  >
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => {
                        setAccountHolderName(e.target.value);
                        clearError("accountHolderName");
                      }}
                      placeholder="Dr. Priya Sharma"
                      className={inputClass(Boolean(errors.accountHolderName))}
                    />
                  </Field>
                </div>

                <div data-field="bankName">
                  <Field
                    label="Bank Name"
                    error={errors.bankName}
                    help="Enter your bank name (required if bank account or IFSC details are provided)."
                  >
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => {
                        setBankName(e.target.value);
                        clearError("bankName");
                      }}
                      placeholder="State Bank of India"
                      className={inputClass(Boolean(errors.bankName))}
                    />
                  </Field>
                </div>

                <div data-field="accountNumber">
                  <Field
                    label={
                      accountNumberMasked
                        ? `Account Number (Saved: ${accountNumberMasked})`
                        : "Account Number"
                    }
                    required={!accountNumberMasked}
                    error={errors.accountNumber}
                    help="Enter 6 to 20 numeric digits. Account numbers are encrypted at rest."
                  >
                    <input
                      type="password"
                      value={accountNumber}
                      onChange={(e) => {
                        setAccountNumber(e.target.value);
                        clearError("accountNumber");
                      }}
                      placeholder={
                        accountNumberMasked ? "Enter new number to replace" : "Enter account number"
                      }
                      className={inputClass(Boolean(errors.accountNumber))}
                    />
                  </Field>
                </div>

                <div data-field="confirmAccountNumber">
                  <Field
                    label="Confirm Account Number"
                    error={errors.confirmAccountNumber}
                    help="Re-enter your account number to prevent payout typos."
                  >
                    <input
                      type="password"
                      value={confirmAccountNumber}
                      onChange={(e) => {
                        setConfirmAccountNumber(e.target.value);
                        clearError("confirmAccountNumber");
                      }}
                      placeholder="Re-enter account number"
                      className={inputClass(Boolean(errors.confirmAccountNumber))}
                    />
                  </Field>
                </div>

                <div data-field="ifscCode">
                  <Field
                    label="IFSC Code"
                    error={errors.ifscCode}
                    help="Enter the 11-character IFSC code for your bank branch (e.g. SBIN0001234)."
                  >
                    <input
                      type="text"
                      value={ifscCode}
                      onChange={(e) => {
                        setIfscCode(e.target.value.toUpperCase());
                        clearError("ifscCode");
                      }}
                      placeholder="SBIN0001234"
                      className={`${inputClass(Boolean(errors.ifscCode))} uppercase`}
                    />
                  </Field>
                </div>

                <div>
                  <Field
                    label="Branch Name"
                    help="Enter the branch name of your bank account."
                  >
                    <input
                      type="text"
                      value={branchName}
                      onChange={(e) => {
                        setBranchName(e.target.value);
                        clearError("bankName");
                      }}
                      placeholder="Main Branch"
                      className={inputClass()}
                    />
                  </Field>
                </div>
              </div>
            ) : null}

            {/* STEP 7 – Verification Documents, Hospital/Clinic Gallery & Final Review */}
            {step === 6 ? (
              <div className="space-y-7">
                {/* 1. Private Verification Documents */}
                <div>
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-[var(--primary-button)]" />
                    <h3 className="text-sm font-bold text-[var(--navy)]">
                      Verification Documents <span className="text-rose-500">*</span>
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Upload clear JPG, PNG, or PDF files (max 5 MB each). These documents remain private for administrator verification only.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {DOC_SLOTS.map((slot) => {
                      const doc = uploadedDocs.find((d) => d.kind === slot.kind);
                      const docErr = errors[`doc_${slot.kind}`];
                      return (
                        <div
                          key={slot.kind}
                          data-field={`doc_${slot.kind}`}
                          className={`flex flex-col justify-between space-y-2.5 rounded-xl border p-3.5 ${
                            docErr ? "border-rose-300 bg-rose-50/40" : "border-line bg-[#f8fafc]"
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-[var(--navy)]">
                              {slot.label} <span className="text-rose-500">*</span>
                            </p>
                            {doc ? (
                              <div className="mt-2 space-y-1.5">
                                <p className="truncate text-xs font-medium text-emerald-700">{doc.name}</p>
                                <div className="flex flex-wrap gap-3">
                                  <a
                                    href={`/api/files/${doc.id}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-button)] hover:underline"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Preview</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteDocument(doc.id)}
                                    className="text-xs font-semibold text-rose-600 hover:underline"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="mt-2 text-xs text-muted">No file uploaded yet.</p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="btn-secondary inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold">
                              {uploadingKind === slot.kind ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--primary-button)]" />
                              ) : (
                                <Upload className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {uploadingKind === slot.kind
                                  ? "Uploading…"
                                  : doc
                                    ? "Replace File"
                                    : "Upload File"}
                              </span>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="sr-only"
                                disabled={uploadingKind === slot.kind}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleDocumentUpload(slot.kind, f);
                                  e.currentTarget.value = "";
                                }}
                              />
                            </label>
                            {docErr ? (
                              <p className="text-[11px] font-medium text-rose-600">⚠ {docErr}</p>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Hospital / Clinic Gallery */}
                <div data-field="gallery" className="space-y-3 border-t border-line pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <ImagePlus className="h-4 w-4 text-[var(--primary-button)]" />
                        <h3 className="text-sm font-bold text-[var(--navy)]">
                          Hospital / Clinic Gallery{" "}
                          <span className="ml-1 text-[10px] font-normal text-muted">(Optional)</span>
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Showcase your practice environment, consultation rooms and facilities to help patients understand your clinic before booking an appointment.
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[var(--navy)]">
                      {galleryImages.length} / {MAX_GALLERY_IMAGES} images
                    </span>
                  </div>

                  {/* Drag-and-drop Upload Area */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setGalleryDragOver(true);
                    }}
                    onDragLeave={() => setGalleryDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setGalleryDragOver(false);
                      if (e.dataTransfer.files?.length) {
                        void handleGalleryFilesUpload(e.dataTransfer.files);
                      }
                    }}
                    className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
                      galleryDragOver
                        ? "border-[var(--primary-button)] bg-[var(--rose-soft)]/50"
                        : "border-slate-300 bg-[#f8fafc]"
                    }`}
                  >
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--primary-button)] shadow-2xs">
                      {galleryUploading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <Upload className="h-5 w-5" />
                      )}
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[var(--navy)]">
                      {galleryUploading
                        ? "Uploading clinic photos…"
                        : "Drag and drop clinic photos here, or browse files"}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      Accepted formats: JPG, PNG, WEBP · Max 5 MB per image · Up to {MAX_GALLERY_IMAGES} images. Do not upload patient records or confidential documents.
                    </p>
                    <label className="btn-secondary mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Browse Files</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="sr-only"
                        disabled={galleryUploading}
                        onChange={(e) => {
                          if (e.target.files?.length) {
                            void handleGalleryFilesUpload(e.target.files);
                          }
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {galleryError ? (
                    <p className="text-[11px] font-medium text-rose-600">⚠ {galleryError}</p>
                  ) : null}

                  {galleryImages.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {galleryImages.map((img, idx) => (
                        <div
                          key={img.fileId}
                          className={`overflow-hidden rounded-xl border bg-white p-2.5 space-y-2.5 transition ${
                            img.cover
                              ? "border-[var(--primary-button)] ring-2 ring-[var(--rose-border)]"
                              : "border-line"
                          }`}
                        >
                          <div className="relative aspect-video overflow-hidden rounded-lg bg-slate-100">
                            <img
                              src={`/api/files/${img.fileId}`}
                              alt={img.caption || `Clinic gallery image ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                            {img.cover ? (
                              <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-[var(--primary-button)] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                <Star className="h-2.5 w-2.5 fill-white" />
                                Cover Image
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            {!img.cover ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setGalleryImages((prev) =>
                                    prev.map((item, i) => ({ ...item, cover: i === idx })),
                                  )
                                }
                                className="font-semibold text-[var(--primary-button)] hover:underline"
                              >
                                Set as Cover
                              </button>
                            ) : (
                              <span className="font-semibold text-emerald-700">Primary Cover</span>
                            )}

                            <div className="flex items-center gap-3">
                              <label className="cursor-pointer font-semibold text-[var(--navy)] hover:underline">
                                Replace
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="sr-only"
                                  disabled={galleryUploading}
                                  onChange={(e) => {
                                    if (e.target.files?.length) {
                                      void handleGalleryFilesUpload(e.target.files, idx);
                                    }
                                    e.currentTarget.value = "";
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setGalleryImages((prev) => {
                                    const filtered = prev.filter((_, i) => i !== idx);
                                    if (filtered.length > 0 && !filtered.some((g) => g.cover)) {
                                      filtered[0].cover = true;
                                    }
                                    return filtered;
                                  })
                                }
                                className="font-semibold text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* 3. Missing Required Information */}
                {allMissingMessages.length > 0 ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                    <p className="font-bold">Missing or invalid required information:</p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                      {allMissingMessages.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {/* 4. Profile Summary */}
                <div className="space-y-3 border-t border-line pt-6">
                  <h3 className="text-sm font-bold text-[var(--navy)]">Profile Summary</h3>
                  <div className="grid min-w-0 items-start gap-3 text-xs sm:grid-cols-2">
                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Personal Information</span>
                        <button
                          type="button"
                          onClick={() => setStep(0)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        {doctorName || "—"} · {email}
                      </p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        {phone || "—"} ·{" "}
                        {gender === "FEMALE"
                          ? "Female"
                          : gender === "MALE"
                            ? "Male"
                            : gender === "OTHER"
                              ? "Other"
                              : "Prefer not to say"}
                      </p>
                    </div>

                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Professional Details</span>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        {specialization} · Reg: {registrationNumber || "—"} · {experienceYears || 0} yrs
                      </p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        Qualifications:{" "}
                        {qualifications
                          .map((q) => `${q.degreeName} (${q.completionYear})`)
                          .join(", ")}
                      </p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        Languages: {languages.join(", ") || "—"}
                      </p>
                    </div>

                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Clinic &amp; Location</span>
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">{clinicName || "—"}</p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        {clinicAddress || "—"}, {district}, {stateName}, {country} ({pinCode || "—"})
                      </p>
                    </div>

                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Consultation &amp; Fees</span>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        {[
                          selectedModes.includes("IN_PERSON")
                            ? `In-Person (₹${feeInPerson || 0})`
                            : null,
                          selectedModes.includes("VIDEO")
                            ? `Video (₹${feeOnline || 0})`
                            : null,
                          selectedModes.includes("CHAT")
                            ? `Chat (₹${feeChat || 0})`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "None selected"}
                      </p>
                    </div>

                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Availability</span>
                        <button
                          type="button"
                          onClick={() => setStep(4)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        Duration: {durationMinutes}m · Buffer: {bufferMinutes}m · Auto-confirm:{" "}
                        {autoConfirm ? "Enabled" : "Manual"}
                      </p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        Blocked Dates: {blockedDates.length > 0 ? blockedDates.join(", ") : "None"}
                      </p>
                    </div>

                    <div className="h-fit min-w-0 space-y-1 rounded-xl border border-line bg-white p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--navy)]">Payout &amp; Gallery</span>
                        <button
                          type="button"
                          onClick={() => setStep(5)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--primary-button)] hover:underline"
                        >
                          <Edit3 className="h-3 w-3" /> Edit Payout
                        </button>
                      </div>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        UPI: {upiId || "—"} · Account: {accountNumberMasked || (accountNumber ? "Provided" : "—")}
                      </p>
                      <p className="text-[var(--text-gray)] [overflow-wrap:anywhere]">
                        Clinic Gallery: {galleryImages.length} image(s)
                        {coverGalleryImage ? " · Cover selected" : ""}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 5. Mandatory Declarations */}
                <div
                  data-field="declarations"
                  className="space-y-2.5 rounded-xl border border-line bg-[#f8fafc] p-4 text-xs text-[var(--navy)]"
                >
                  <p className="font-bold text-[var(--navy)]">
                    Declarations <span className="text-rose-500">*</span>
                  </p>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={declarations.accurateInfo}
                      className="mt-0.5 accent-[var(--primary-button)]"
                      onChange={(e) => {
                        setDeclarations((d) => ({ ...d, accurateInfo: e.target.checked }));
                        clearError("declarations");
                      }}
                    />
                    <span>I confirm that all information and documents submitted are accurate.</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={declarations.agreeToPartnerTerms}
                      className="mt-0.5 accent-[var(--primary-button)]"
                      onChange={(e) => {
                        setDeclarations((d) => ({ ...d, agreeToPartnerTerms: e.target.checked }));
                        clearError("declarations");
                      }}
                    />
                    <span>I agree to the Fight D Fear partner terms and clinical guidelines.</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={declarations.understandVerificationPolicy}
                      className="mt-0.5 accent-[var(--primary-button)]"
                      onChange={(e) => {
                        setDeclarations((d) => ({
                          ...d,
                          understandVerificationPolicy: e.target.checked,
                        }));
                        clearError("declarations");
                      }}
                    />
                    <span>
                      I understand my profile requires administrator approval before public listing.
                    </span>
                  </label>
                  {errors.declarations ? (
                    <p className="text-[11px] font-medium text-rose-600">⚠ {errors.declarations}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Section Navigation Footer */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-2">
              {step > 0 ? (
                <button
                  type="button"
                  disabled={savingDraft || submitting}
                  onClick={handlePrevious}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
              ) : null}
              {isEditMode ? (
                <>
                  <button
                    type="button"
                    disabled={savingDraft || submitting}
                    onClick={requestCancelEdit}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
                  >
                    <X className="h-4 w-4" />
                    <span>Cancel Editing</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingDraft || submitting}
                    onClick={() => void handleSaveEditChanges(false)}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingDraft ? "Saving…" : "Save Changes"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={savingDraft || submitting}
                  onClick={() => void persistDraft(true)}
                  className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingDraft ? "Saving Draft…" : "Save Draft"}</span>
                </button>
              )}
            </div>

            <div>
              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  disabled={savingDraft || submitting}
                  onClick={() => void handleNext()}
                  className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <span>
                    {step === WIZARD_STEPS.length - 2 ? "Review Application" : "Save & Continue"}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : isEditMode && verificationStatus !== "DRAFT" && verificationStatus !== "CHANGES_REQUESTED" ? (
                <button
                  type="button"
                  disabled={submitting || savingDraft}
                  onClick={() => void handleSaveEditChanges(true)}
                  className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingDraft ? "Saving…" : "Save & Back to Profile Review"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || savingDraft}
                  onClick={() => void handleSubmitForVerification()}
                  className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {submitting
                      ? "Submitting…"
                      : verificationStatus === "CHANGES_REQUESTED"
                        ? "Resubmit for Verification"
                        : "Submit for Verification"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Branded Success Modal (Draft Saved / Profile Updated / Application Submitted) */}
      <SuccessModal
        isOpen={Boolean(successModal)}
        heading={successModal?.heading || ""}
        message={successModal?.message || ""}
        primaryButtonText={successModal?.buttonText || "Continue"}
        onPrimaryClick={() => {
          const href = successModal?.href;
          setSuccessModal(null);
          if (href) {
            router.push(href);
            router.refresh();
          } else if (isEditMode && onSaveSuccess) {
            void onSaveSuccess();
          }
        }}
      />

      {/* Unsaved Changes Confirmation Dialog */}
      {discardDialogOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-edit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="surface w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl">
            <h2 id="discard-edit-title" className="text-lg font-bold text-[var(--navy)]">
              Discard unsaved changes?
            </h2>
            <p className="mt-2 text-sm text-[var(--text-gray)]">
              You have unsaved edits in this profile section. If you leave now, your unsaved changes will be lost.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDiscardDialogOpen(false)}
                className="btn-secondary text-xs font-semibold"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscardDialogOpen(false);
                  setIsDirty(false);
                  onCancelEdit?.();
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
              >
                Discard &amp; Return
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
