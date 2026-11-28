"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Eye,
  FileCheck2,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import {
  DOCTOR_SERVICES_MASTER,
  LANGUAGE_OPTIONS,
  QUALIFICATION_OPTIONS,
  WEEKDAYS,
  validatePincodeForCountry,
} from "@/lib/locations";
import type { DoctorDaySchedule, DoctorProfessionalData } from "@/lib/doctor-profile";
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
  { id: "personal", short: "Personal Information" },
  { id: "professional", short: "Professional Details" },
  { id: "clinic", short: "Clinic & Location" },
  { id: "consultation", short: "Consultation & Fees" },
  { id: "availability", short: "Availability" },
  { id: "payout", short: "Payout" },
  { id: "review", short: "Verification & Review" },
] as const;

type UploadedDoc = {
  id: string;
  name: string;
  kind: string;
};

type QualificationRow = {
  id: string;
  degreeName: string;
  stream: string;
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

export function DoctorOnboardingForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [step, setStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<string>("DRAFT");
  const [reviewNote, setReviewNote] = useState<string | null>(null);

  // Step 1: Personal Information
  const [avatarFileId, setAvatarFileId] = useState<string>("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [doctorName, setDoctorName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<"FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY">("FEMALE");

  // Step 2: Professional Information
  const [specialization, setSpecialization] = useState("Gynecology");
  const [qualifications, setQualifications] = useState<QualificationRow[]>([
    { id: "q-1", degreeName: "MBBS", stream: "General Medicine", university: "", completionYear: 2018 },
  ]);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [experienceYears, setExperienceYears] = useState<string>("0");
  const [bio, setBio] = useState("");
  const [languages, setLanguages] = useState<string[]>(["English", "Hindi"]);
  const [languageSearch, setLanguageSearch] = useState("");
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
  const [newBlockedDate, setNewBlockedDate] = useState<string>("");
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

  // Step 7: Documents & Declarations
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [declarations, setDeclarations] = useState({
    accurateInfo: true,
    agreeToPartnerTerms: true,
    understandVerificationPolicy: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedModalOpen, setSubmittedModalOpen] = useState(false);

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

  const filteredLanguages = useMemo(() => {
    const q = languageSearch.trim().toLowerCase();
    return LANGUAGE_OPTIONS.filter(
      (lang) => !languages.includes(lang) && (!q || lang.toLowerCase().includes(q)),
    );
  }, [languageSearch, languages]);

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
      experienceYears: Number(experienceYears || 0),
      clinicName: clinicName.trim(),
      clinicAddress: clinicAddress.trim(),
      city: district.trim(),
      bio: bio.trim(),
      feeInPerson: feeInPerson.trim() || "0",
      feeOnline: feeOnline.trim() || "0",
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
          qualificationsList: qualifications,
        },
        specialization: {
          primary: specialization.trim(),
          services,
          bio: bio.trim(),
        },
        experience: {
          totalYears: Number(experienceYears || 0),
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
          feeInPerson: feeInPerson.trim() || "0",
          feeOnline: feeOnline.trim() || "0",
          feeChat: feeChat.trim() || "0",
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
      }
      if (registrationNumber.trim().length < 3 || registrationNumber.trim().length > 60) {
        e.registrationNumber = "Medical Registration Number must be between 3 and 60 characters.";
      }
      const expNum = Number(experienceYears);
      if (!Number.isInteger(expNum) || expNum < 0 || expNum > 50) {
        e.experienceYears = "Years of experience must be a whole number between 0 and 50.";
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
      if (!pinCode.trim() || !validatePincodeForCountry(country, pinCode)) {
        e.pinCode = currentCountryMeta?.pincodeHint
          ? `Invalid pincode. Expected: ${currentCountryMeta.pincodeHint}`
          : "Enter a valid pincode.";
      }
    }

    if (stepIdx === 3) {
      if (selectedModes.length === 0) e.modes = "Select at least one consultation mode.";
      for (const [key, val, label] of [
        ["feeInPerson", feeInPerson, "Consultation Fee"],
        ["feeOnline", feeOnline, "Video Call Fee"],
        ["feeChat", feeChat, "Chat Fee"],
      ] as const) {
        if (!val.trim() || !/^\d+(\.\d{1,2})?$/.test(val.trim()) || Number(val) < 0) {
          e[key] = `${label} must be a valid non-negative amount.`;
        }
      }
    }

    if (stepIdx === 4) {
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
              if (bStart !== null && bEnd !== null && s < bEnd && en > bStart) {
                e.availability = `Appointment slot on ${day.day} overlaps with break timings.`;
                break;
              }
              if (mins.some((m) => s < m.en && en > m.s)) {
                e.availability = `Overlapping appointment slots on ${day.day}.`;
                break;
              }
              mins.push({ s, en });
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

  function validateAll(): Record<string, string> {
    return {
      ...validateStep(0),
      ...validateStep(1),
      ...validateStep(2),
      ...validateStep(3),
      ...validateStep(4),
      ...validateStep(5),
      ...validateStep(6),
    };
  }

  async function handleAvatarUpload(file: File) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      push("Profile photo must be JPG or PNG.", "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      push("Profile photo must be 5 MB or smaller.", "err");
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
      push(error instanceof Error ? error.message : "Could not upload photo.", "err");
    } finally {
      setAvatarUploading(false);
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
      const uploaded = await api<{ id: string; fileName: string }>("/api/uploads", { method: "POST", body: fd });
      setUploadedDocs((prev) => [
        ...prev.filter((d) => d.kind !== kind),
        { id: uploaded.id, name: uploaded.fileName, kind },
      ]);
      setErrors((prev) => {
        const next = { ...prev };
        delete next[`doc_${kind}`];
        return next;
      });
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

  async function handleSaveDraft() {
    if (savingDraft) return;
    setSavingDraft(true);
    try {
      await api("/api/doctors/provider/profile", {
        method: "POST",
        body: JSON.stringify(buildPayload(true)),
      });
      setLastSavedAt(new Date().toISOString());
      if (accountNumber.trim()) {
        const clean = accountNumber.replace(/\s+/g, "");
        setAccountNumberMasked(`${"X".repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`);
        setAccountNumber("");
        setConfirmAccountNumber("");
      }
      push("Your profile has been saved as a draft.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save draft.", "err");
    } finally {
      setSavingDraft(false);
    }
  }

  function handleNext() {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      push("Please fix the highlighted fields before continuing.", "err");
      return;
    }
    setErrors({});
    setCompletedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  }

  function handlePrevious() {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  }

  async function handleSubmitForVerification() {
    if (submitting) return;
    const allErrors = validateAll();
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      push("Please complete all required fields and documents before submitting.", "err");
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api("/api/doctors/provider/profile", {
        method: "POST",
        body: JSON.stringify(buildPayload(false)),
      });
      await api("/api/doctors/provider/submit", { method: "POST" });
      setVerificationStatus("PENDING_REVIEW");
      setSubmittedModalOpen(true);
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not submit profile.", "err");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14 text-sm text-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--primary-button)]" />
        Loading your doctor profile…
      </div>
    );
  }

  const progressPct = Math.round(((step + 1) / WIZARD_STEPS.length) * 100);
  const allValidationErrors = validateAll();

  return (
    <div className="space-y-5">
      {/* Compact Status + Progress Indicator */}
      <div className="space-y-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 font-bold text-[var(--primary-button)]">
              {verificationStatus.replaceAll("_", " ")}
            </span>
            {reviewNote ? (
              <span className="text-amber-800">
                <strong>Admin Feedback:</strong> {reviewNote}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-3 text-muted">
            {lastSavedAt ? <span>Last saved: {new Date(lastSavedAt).toLocaleString("en-IN")}</span> : null}
            <span className="font-bold text-[var(--navy)]">{progressPct}% complete</span>
          </div>
        </div>

        {/* Mobile Progress Bar */}
        <div className="md:hidden space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--navy)]">
            <span>
              Step {step + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step].short}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[var(--primary-button)] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Desktop Compact Horizontal Stepper */}
        <ol className="hidden md:grid md:grid-cols-7 gap-1.5" aria-label="Profile completion steps">
          {WIZARD_STEPS.map((item, idx) => {
            const isCurrent = idx === step;
            const isDone = completedSteps.includes(idx) && idx !== step;
            const canClick = idx <= step || completedSteps.includes(idx);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    if (canClick) {
                      setErrors({});
                      setStep(idx);
                    }
                  }}
                  className={`flex w-full items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                    isCurrent
                      ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                      : isDone
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-line bg-white text-muted opacity-75"
                  }`}
                >
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                      isCurrent
                        ? "bg-[var(--primary-button)] text-white"
                        : isDone
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {isDone ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span className="truncate">{item.short}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* STEP 1 – Personal Information */}
      {step === 0 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Step 1: Personal Information</h2>
          <div className="flex flex-wrap items-center gap-4">
            {avatarFileId ? (
              <img
                src={`/api/files/${avatarFileId}`}
                alt="Doctor profile photo"
                className="h-20 w-20 rounded-2xl border border-line object-cover"
              />
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-2xl border border-dashed border-line bg-[#f8fafc] text-xs text-muted">
                No photo
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-secondary cursor-pointer inline-flex items-center gap-2 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" />
                <span>{avatarUploading ? "Uploading…" : avatarFileId ? "Replace Photo" : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  className="sr-only"
                  disabled={avatarUploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleAvatarUpload(f);
                  }}
                />
              </label>
              {avatarFileId ? (
                <button
                  type="button"
                  onClick={() => setAvatarFileId("")}
                  className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Remove Photo
                </button>
              ) : null}
            </div>
          </div>
          <p className="text-xs text-muted">Accepted formats: JPG, PNG. Maximum file size: 5 MB.</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Doctor Name <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                placeholder="Dr. Priya Sharma"
                className="mt-1.5 w-full text-sm"
              />
              {errors.doctorName ? <p className="mt-1 text-xs text-red-600">{errors.doctorName}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Registered Email (Read-only)
              </label>
              <input
                type="email"
                value={email}
                readOnly
                disabled
                className="mt-1.5 w-full bg-[#f1f5f9] text-sm text-muted cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Phone Number <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full text-sm"
              />
              {errors.phone ? <p className="mt-1 text-xs text-red-600">{errors.phone}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) =>
                  setGender(e.target.value as "FEMALE" | "MALE" | "OTHER" | "PREFER_NOT_TO_SAY")
                }
                className="mt-1.5 w-full text-sm"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </select>
            </div>
          </div>
        </section>
      ) : null}

      {/* STEP 2 – Professional Information */}
      {step === 1 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Step 2: Professional Information</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Specialization <span className="text-[var(--primary-button)]">*</span>
              </label>
              <select
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="mt-1.5 w-full text-sm"
              >
                {SPECIALIZATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errors.specialization ? <p className="mt-1 text-xs text-red-600">{errors.specialization}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Medical Registration Number <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                placeholder="NMC-2020-12345"
                className="mt-1.5 w-full text-sm"
              />
              {errors.registrationNumber ? (
                <p className="mt-1 text-xs text-red-600">{errors.registrationNumber}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Years of Experience <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="mt-1.5 w-full text-sm"
              />
              {errors.experienceYears ? (
                <p className="mt-1 text-xs text-red-600">{errors.experienceYears}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Qualifications <span className="text-[var(--primary-button)]">*</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setQualifications((prev) => [
                    ...prev,
                    { id: `q-${Date.now()}`, degreeName: "MD", stream: "", university: "", completionYear: 2020 },
                  ])
                }
                className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another Degree</span>
              </button>
            </div>
            {qualifications.map((q, idx) => (
              <div key={q.id} className="grid gap-2 rounded-xl border border-line bg-[#f8fafc] p-3 sm:grid-cols-4">
                <select
                  value={q.degreeName}
                  onChange={(e) =>
                    setQualifications((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, degreeName: e.target.value } : item)),
                    )
                  }
                  className="text-sm"
                >
                  {QUALIFICATION_OPTIONS.map((deg) => (
                    <option key={deg} value={deg}>
                      {deg}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={q.stream}
                  onChange={(e) =>
                    setQualifications((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, stream: e.target.value } : item)),
                    )
                  }
                  placeholder="Stream / Specialty"
                  className="text-sm"
                />
                <input
                  type="text"
                  value={q.university}
                  onChange={(e) =>
                    setQualifications((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, university: e.target.value } : item)),
                    )
                  }
                  placeholder="University / Institution"
                  className="text-sm"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1950}
                    max={new Date().getFullYear()}
                    value={q.completionYear}
                    onChange={(e) =>
                      setQualifications((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, completionYear: Number(e.target.value || 2020) } : item,
                        ),
                      )
                    }
                    className="w-full text-sm"
                  />
                  {qualifications.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setQualifications((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove degree"
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {errors.qualifications ? <p className="text-xs text-red-600">{errors.qualifications}</p> : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Professional Bio <span className="text-[var(--primary-button)]">*</span>
              </label>
              <span className="text-xs text-muted">{bio.trim().length} / 2000 characters (min 50)</span>
            </div>
            <textarea
              rows={4}
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your clinical experience, specialization, services, and approach to patient care (at least 50 characters)..."
              className="w-full text-sm"
            />
            {errors.bio ? <p className="text-xs text-red-600">{errors.bio}</p> : null}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Consultation Languages <span className="text-[var(--primary-button)]">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => (
                <span
                  key={lang}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--primary-button)]"
                >
                  <span>{lang}</span>
                  <button
                    type="button"
                    onClick={() => setLanguages((prev) => prev.filter((l) => l !== lang))}
                    aria-label={`Remove ${lang}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={languageSearch}
                onChange={(e) => setLanguageSearch(e.target.value)}
                placeholder="Search language to add..."
                className="w-full sm:w-64 text-sm"
              />
              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !languages.includes(val)) setLanguages((prev) => [...prev, val]);
                }}
                className="text-sm"
              >
                <option value="">Select language…</option>
                {filteredLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            {errors.languages ? <p className="text-xs text-red-600">{errors.languages}</p> : null}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Services Offered <span className="text-[var(--primary-button)]">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {DOCTOR_SERVICES_MASTER.map((svc) => {
                const selected = services.includes(svc);
                return (
                  <button
                    key={svc}
                    type="button"
                    onClick={() =>
                      setServices((prev) =>
                        prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc],
                      )
                    }
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white"
                        : "border-line bg-white text-[var(--navy)] hover:border-[var(--rose-border)]"
                    }`}
                  >
                    {svc}
                  </button>
                );
              })}
            </div>
            {errors.services ? <p className="text-xs text-red-600">{errors.services}</p> : null}
          </div>
        </section>
      ) : null}

      {/* STEP 3 – Clinic & Location */}
      {step === 2 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Step 3: Clinic & Location</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Hospital / Clinic Name <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="City Women Health Clinic"
                className="mt-1.5 w-full text-sm"
              />
              {errors.clinicName ? <p className="mt-1 text-xs text-red-600">{errors.clinicName}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Clinic Address <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                placeholder="Suite 401, Healthcare Towers, 14th Road"
                className="mt-1.5 w-full text-sm"
              />
              {errors.clinicAddress ? <p className="mt-1 text-xs text-red-600">{errors.clinicAddress}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Country <span className="text-[var(--primary-button)]">*</span>
              </label>
              <select value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1.5 w-full text-sm">
                {countries.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                State / UT <span className="text-[var(--primary-button)]">*</span>
              </label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="mt-1.5 w-full text-sm"
              >
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                District / City <span className="text-[var(--primary-button)]">*</span>
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1.5 w-full text-sm"
              >
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Pincode <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder={currentCountryMeta?.pincodeHint || "400001"}
                className="mt-1.5 w-full text-sm"
              />
              {errors.pinCode ? <p className="mt-1 text-xs text-red-600">{errors.pinCode}</p> : null}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Google Maps Clinic Location
            </label>
            <ClinicMapPicker
              latitude={mapLoc.latitude}
              longitude={mapLoc.longitude}
              mapAddress={mapLoc.mapAddress}
              googleMapsUrl={mapLoc.googleMapsUrl}
              onSelect={setMapLoc}
            />
          </div>
        </section>
      ) : null}

      {/* STEP 4 – Consultation & Fees */}
      {step === 3 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Step 4: Consultation Modes & Fees</h2>
          <div className="flex flex-wrap gap-3">
            {[
              { id: "VIDEO", label: "Online Video Consultation" },
              { id: "CHAT", label: "Chat Consultation" },
              { id: "IN_PERSON", label: "In-Person Clinic Visit" },
            ].map((mode) => {
              const active = selectedModes.includes(mode.id);
              return (
                <label
                  key={mode.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    active
                      ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                      : "border-line bg-white text-[var(--navy)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() =>
                      setSelectedModes((prev) =>
                        prev.includes(mode.id) ? prev.filter((m) => m !== mode.id) : [...prev, mode.id],
                      )
                    }
                  />
                  <span>{mode.label}</span>
                </label>
              );
            })}
          </div>
          {errors.modes ? <p className="text-xs text-red-600">{errors.modes}</p> : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                In-Person Consultation Fee (₹) <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={feeInPerson}
                onChange={(e) => setFeeInPerson(e.target.value)}
                className="mt-1.5 w-full text-sm"
              />
              {errors.feeInPerson ? <p className="mt-1 text-xs text-red-600">{errors.feeInPerson}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Video Consultation Fee (₹) <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={feeOnline}
                onChange={(e) => setFeeOnline(e.target.value)}
                className="mt-1.5 w-full text-sm"
              />
              {errors.feeOnline ? <p className="mt-1 text-xs text-red-600">{errors.feeOnline}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Chat Consultation Fee (₹) <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={feeChat}
                onChange={(e) => setFeeChat(e.target.value)}
                className="mt-1.5 w-full text-sm"
              />
              {errors.feeChat ? <p className="mt-1 text-xs text-red-600">{errors.feeChat}</p> : null}
            </div>
          </div>

          <label className="flex items-center gap-2 pt-2 text-xs font-semibold text-[var(--navy)] cursor-pointer">
            <input
              type="checkbox"
              checked={emergencyAvailable}
              onChange={(e) => setEmergencyAvailable(e.target.checked)}
            />
            <span>Emergency / Instant Consultation Available</span>
          </label>
        </section>
      ) : null}

      {/* STEP 5 – Availability */}
      {step === 4 ? (
        <section className="space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Step 5: Availability & Schedule</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)]">Appointment Duration (min)</label>
              <input
                type="number"
                min={10}
                max={120}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="mt-1 w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)]">Buffer Time (min)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(e.target.value)}
                className="mt-1 w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)]">Break Start</label>
              <input
                type="time"
                value={breakStart}
                onChange={(e) => setBreakStart(e.target.value)}
                className="mt-1 w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)]">Break End</label>
              <input
                type="time"
                value={breakEnd}
                onChange={(e) => setBreakEnd(e.target.value)}
                className="mt-1 w-full text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            {schedule.map((dayItem, dayIdx) => {
              const label = WEEKDAYS.find((w) => w.key === dayItem.day)?.label || dayItem.day;
              return (
                <div key={dayItem.day} className="rounded-xl border border-line bg-[#f8fafc] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[var(--navy)]">
                      <input
                        type="checkbox"
                        checked={dayItem.enabled}
                        onChange={(e) =>
                          setSchedule((prev) =>
                            prev.map((d, i) => (i === dayIdx ? { ...d, enabled: e.target.checked } : d)),
                          )
                        }
                      />
                      <span>{label}</span>
                    </label>
                    {dayItem.enabled ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSchedule((prev) =>
                            prev.map((d, i) =>
                              i === dayIdx
                                ? { ...d, slots: [...d.slots, { startTime: "15:00", endTime: "18:00" }] }
                                : d,
                            ),
                          )
                        }
                        className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add Slot</span>
                      </button>
                    ) : null}
                  </div>
                  {dayItem.enabled ? (
                    <div className="mt-2 space-y-2">
                      {dayItem.slots.map((slot, slotIdx) => (
                        <div key={slotIdx} className="flex flex-wrap items-center gap-2">
                          <input
                            type="time"
                            value={slot.startTime}
                            onChange={(e) =>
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
                              )
                            }
                            className="text-xs"
                          />
                          <span className="text-xs text-muted">to</span>
                          <input
                            type="time"
                            value={slot.endTime}
                            onChange={(e) =>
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
                              )
                            }
                            className="text-xs"
                          />
                          {dayItem.slots.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setSchedule((prev) =>
                                  prev.map((d, i) =>
                                    i === dayIdx
                                      ? { ...d, slots: d.slots.filter((_, si) => si !== slotIdx) }
                                      : d,
                                  ),
                                )
                              }
                              aria-label="Remove slot"
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {errors.availability ? <p className="text-xs text-red-600">{errors.availability}</p> : null}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Blocked Dates
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBlockedDate) return;
                  if (!blockedDates.includes(newBlockedDate)) {
                    setBlockedDates((prev) => [...prev, newBlockedDate].sort());
                  }
                  setNewBlockedDate("");
                }}
                className="btn-secondary text-xs font-semibold"
              >
                Add Blocked Date
              </button>
            </div>
            {blockedDates.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {blockedDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium"
                  >
                    <span>{d}</span>
                    <button
                      type="button"
                      onClick={() => setBlockedDates((prev) => prev.filter((item) => item !== d))}
                      aria-label={`Remove blocked date ${d}`}
                    >
                      <X className="h-3 w-3 text-muted hover:text-red-600" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-[var(--navy)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoConfirm}
              onChange={(e) => setAutoConfirm(e.target.checked)}
            />
            <span>Auto-confirm appointments after payment</span>
          </label>
        </section>
      ) : null}

      {/* STEP 6 – Payout Information */}
      {step === 5 ? (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--primary-button)]" />
            <h2 className="text-base font-bold text-[var(--navy)]">Step 6: Payout Information</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                UPI ID <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="doctor@upi"
                className="mt-1.5 w-full text-sm"
              />
              {errors.upiId ? <p className="mt-1 text-xs text-red-600">{errors.upiId}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Account Type
              </label>
              <select
                value={accountType}
                onChange={(e) => setAccountType(e.target.value as "SAVINGS" | "CURRENT")}
                className="mt-1.5 w-full text-sm"
              >
                <option value="SAVINGS">Savings</option>
                <option value="CURRENT">Current</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Account Holder Name <span className="text-[var(--primary-button)]">*</span>
              </label>
              <input
                type="text"
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
                placeholder="Dr. Priya Sharma"
                className="mt-1.5 w-full text-sm"
              />
              {errors.accountHolderName ? (
                <p className="mt-1 text-xs text-red-600">{errors.accountHolderName}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="State Bank of India"
                className="mt-1.5 w-full text-sm"
              />
              {errors.bankName ? <p className="mt-1 text-xs text-red-600">{errors.bankName}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Account Number {accountNumberMasked ? `(Saved: ${accountNumberMasked})` : "*"}
              </label>
              <input
                type="password"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder={accountNumberMasked ? "Enter new number to replace" : "Enter account number"}
                className="mt-1.5 w-full text-sm"
              />
              {errors.accountNumber ? <p className="mt-1 text-xs text-red-600">{errors.accountNumber}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Confirm Account Number
              </label>
              <input
                type="password"
                value={confirmAccountNumber}
                onChange={(e) => setConfirmAccountNumber(e.target.value)}
                placeholder="Re-enter account number"
                className="mt-1.5 w-full text-sm"
              />
              {errors.confirmAccountNumber ? (
                <p className="mt-1 text-xs text-red-600">{errors.confirmAccountNumber}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                IFSC Code
              </label>
              <input
                type="text"
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                placeholder="SBIN0001234"
                className="mt-1.5 w-full text-sm uppercase"
              />
              {errors.ifscCode ? <p className="mt-1 text-xs text-red-600">{errors.ifscCode}</p> : null}
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                Branch Name
              </label>
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="Main Branch"
                className="mt-1.5 w-full text-sm"
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* STEP 7 – Verification Documents & Final Review */}
      {step === 6 ? (
        <section className="space-y-6">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-base font-bold text-[var(--navy)]">
                Step 7: Verification Documents & Final Review
              </h2>
            </div>
            <p className="mt-1 text-xs text-muted">Upload JPG, PNG, or PDF files (max 5 MB each).</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {DOC_SLOTS.map((slot) => {
              const doc = uploadedDocs.find((d) => d.kind === slot.kind);
              return (
                <div key={slot.kind} className="rounded-xl border border-line bg-[#f8fafc] p-3.5 space-y-2">
                  <p className="text-xs font-bold text-[var(--navy)]">
                    {slot.label} <span className="text-[var(--primary-button)]">*</span>
                  </p>
                  {doc ? (
                    <div className="space-y-2">
                      <p className="truncate text-xs text-emerald-700 font-medium">{doc.name}</p>
                      <div className="flex flex-wrap gap-2">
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
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">No file uploaded yet.</p>
                  )}
                  <label className="btn-secondary inline-flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingKind === slot.kind ? "Uploading…" : doc ? "Replace File" : "Upload File"}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="sr-only"
                      disabled={uploadingKind === slot.kind}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleDocumentUpload(slot.kind, f);
                      }}
                    />
                  </label>
                  {errors[`doc_${slot.kind}`] ? (
                    <p className="text-xs text-red-600">{errors[`doc_${slot.kind}`]}</p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="space-y-2 rounded-xl border border-line bg-[#f8fafc] p-4 text-xs text-[var(--navy)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={declarations.accurateInfo}
                onChange={(e) => setDeclarations((d) => ({ ...d, accurateInfo: e.target.checked }))}
              />
              <span>I confirm that all information and documents submitted are accurate.</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={declarations.agreeToPartnerTerms}
                onChange={(e) => setDeclarations((d) => ({ ...d, agreeToPartnerTerms: e.target.checked }))}
              />
              <span>I agree to the Fight D Fear partner terms and clinical guidelines.</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={declarations.understandVerificationPolicy}
                onChange={(e) =>
                  setDeclarations((d) => ({ ...d, understandVerificationPolicy: e.target.checked }))
                }
              />
              <span>I understand my profile requires administrator approval before public listing.</span>
            </label>
            {errors.declarations ? <p className="text-red-600">{errors.declarations}</p> : null}
          </div>

          {/* Readable Profile Summary with Edit buttons */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[var(--navy)]">Profile Summary</h3>
            {Object.keys(allValidationErrors).length > 0 ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <p className="font-bold">Missing or invalid information:</p>
                <ul className="mt-1 list-disc pl-4">
                  {Object.values(allValidationErrors).map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Personal Information</span>
                  <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>{doctorName} · {email}</p>
                <p>{phone} · {gender}</p>
              </div>

              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Professional Details</span>
                  <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>{specialization} · Reg: {registrationNumber} · {experienceYears} yrs</p>
                <p>Degrees: {qualifications.map((q) => q.degreeName).join(", ")}</p>
                <p>Languages: {languages.join(", ")}</p>
              </div>

              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Clinic & Location</span>
                  <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>{clinicName}</p>
                <p>{clinicAddress}, {district}, {stateName}, {country} ({pinCode})</p>
              </div>

              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Consultation & Fees</span>
                  <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>Modes: {selectedModes.join(", ")}</p>
                <p>In-Person ₹{feeInPerson} · Video ₹{feeOnline} · Chat ₹{feeChat}</p>
              </div>

              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Availability</span>
                  <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>Duration: {durationMinutes}m · Buffer: {bufferMinutes}m · Auto-confirm: {autoConfirm ? "Yes" : "No"}</p>
                <p>Blocked Dates: {blockedDates.length > 0 ? blockedDates.join(", ") : "None"}</p>
              </div>

              <div className="rounded-xl border border-line p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--navy)]">Payout (Masked)</span>
                  <button type="button" onClick={() => setStep(5)} className="inline-flex items-center gap-1 text-[var(--primary-button)] font-semibold hover:underline">
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                </div>
                <p>UPI: {upiId || "—"} · Holder: {accountHolderName || "—"}</p>
                <p>Account: {accountNumberMasked || (accountNumber ? "Provided" : "—")} · IFSC: {ifscCode || "—"}</p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Consistent Wizard Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={handlePrevious}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>
          ) : null}
          <button
            type="button"
            disabled={savingDraft}
            onClick={() => void handleSaveDraft()}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs font-bold"
          >
            <Save className="h-4 w-4" />
            <span>{savingDraft ? "Saving Draft…" : "Save Draft"}</span>
          </button>
        </div>

        <div>
          {step < WIZARD_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitForVerification()}
              className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? "Submitting…" : "Save & Submit for Verification"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Submission Success Popup */}
      {submittedModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-submitted-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
        >
          <div className="surface w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="profile-submitted-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
              Profile Submitted Successfully!
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
              Your professional profile has been submitted successfully for verification and is awaiting administrator approval. You will receive an update once the verification process is completed.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => {
                  setSubmittedModalOpen(false);
                  router.push("/doctors/verification-status");
                  router.refresh();
                }}
                className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold"
              >
                View Verification Status
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
