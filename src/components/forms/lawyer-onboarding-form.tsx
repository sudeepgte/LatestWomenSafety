"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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
import { LANGUAGE_OPTIONS, WEEKDAYS } from "@/lib/locations";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";

const STEPS = [
  "Identity & Enrollment",
  "Legal Expertise",
  "Chamber & Location",
  "Consultation Modes",
  "Availability & Timings",
  "Consultation Fees",
  "Payout & Submit",
] as const;

const PRACTICE_AREAS = [
  "Domestic Violence & POCSO",
  "Criminal Defense",
  "Corporate & Commercial",
  "Civil Litigation",
  "Family & Matrimonial Law",
  "Workplace Harassment (POSH)",
  "Property & Succession Law",
  "Cyber Crime & Online Harassment",
  "Legal Aid & Pro Bono",
] as const;

const CLIENT_FOCUS_OPTIONS = [
  "Women",
  "Working Professionals",
  "Families",
  "Senior Citizens",
  "Small Businesses",
] as const;

const CHAMBER_FACILITIES = [
  "Private Consultation Room",
  "Video Conferencing Facility",
  "Comfortable Waiting Lounge",
  "Legal Research Library",
  "High-Speed Wi-Fi",
  "Document Printing and Scanning Facility",
  "Air-Conditioned Office",
] as const;

const STATE_BAR_COUNCILS = [
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Delhi",
  "Bar Council of Karnataka",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of Uttar Pradesh",
  "Bar Council of West Bengal",
  "Bar Council of Gujarat",
  "Bar Council of Kerala",
  "Other State Bar Council",
] as const;

type DaySlot = { startTime: string; endTime: string };
type DaySchedule = { day: string; enabled: boolean; slots: DaySlot[] };

type DraftResponse = {
  profile?: {
    practiceAreas?: string;
    barCouncilId?: string;
    qualifications?: string;
    experienceYears?: number;
    officeAddress?: string;
    city?: string;
    bio?: string;
    feeMinor?: number;
    feeOnlineMinor?: number;
    feeInPersonMinor?: number;
    modes?: string;
    professionalData?: Record<string, unknown> | null;
  } | null;
  verification?: {
    status?: string;
    reviewNote?: string | null;
  } | null;
  user?: { name: string; email: string; phone?: string | null } | null;
};

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

const DEFAULT_SCHEDULE: DaySchedule[] = WEEKDAYS.map((w) => ({
  day: w.key,
  enabled: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].includes(w.key),
  slots: [{ startTime: "10:00", endTime: "13:00" }, { startTime: "15:00", endTime: "18:00" }],
}));

export function LawyerOnboardingForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingHeadshot, setUploadingHeadshot] = useState(false);
  const [uploadingChamber, setUploadingChamber] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("DRAFT");
  const [reviewNote, setReviewNote] = useState<string | null>(null);

  // Step 1: Advocate Identity & Enrollment
  const [fullName, setFullName] = useState("");
  const [designation, setDesignation] = useState("Advocate");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(false);
  const [barCouncilId, setBarCouncilId] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState<string>(STATE_BAR_COUNCILS[0]);
  const [experienceYears, setExperienceYears] = useState("0");
  const [languages, setLanguages] = useState<string[]>(["English", "Hindi"]);
  const [avatarFileId, setAvatarFileId] = useState("");
  const [chamberPhotoIds, setChamberPhotoIds] = useState<string[]>([]);

  // Step 2: Legal Expertise & Profile
  const [practiceAreas, setPracticeAreas] = useState<string[]>(["Domestic Violence & POCSO"]);
  const [bio, setBio] = useState("");
  const [clientFocus, setClientFocus] = useState<string[]>(["Women"]);

  // Step 3: Chamber Address & Location
  const [officeAddress, setOfficeAddress] = useState("");
  const [country, setCountry] = useState("India");
  const [stateName, setStateName] = useState("Maharashtra");
  const [city, setCity] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [facilities, setFacilities] = useState<string[]>(["Private Consultation Room"]);

  // Step 4: Consultation Modes
  const [selectedModes, setSelectedModes] = useState<string[]>(["IN_PERSON", "ONLINE"]);

  // Step 5: Availability & Timings
  const [schedule, setSchedule] = useState<DaySchedule[]>(DEFAULT_SCHEDULE);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [bufferMinutes, setBufferMinutes] = useState(15);
  const [breakStart, setBreakStart] = useState("13:00");
  const [breakEnd, setBreakEnd] = useState("14:00");
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [newBlockedDate, setNewBlockedDate] = useState("");

  // Step 6: Consultation Fees
  const [feeInPerson, setFeeInPerson] = useState("1000");
  const [feeOnline, setFeeOnline] = useState("800");

  // Step 7: Payout & Bank Details
  const [upiId, setUpiId] = useState("");
  const [accountType, setAccountType] = useState<"SAVINGS" | "CURRENT">("SAVINGS");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [accountNumberMasked, setAccountNumberMasked] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [branchName, setBranchName] = useState("");

  // Statutory declarations (required for isLawyerProfileComplete)
  const [accurateInfo, setAccurateInfo] = useState(true);
  const [ownershipOfCredentials, setOwnershipOfCredentials] = useState(true);
  const [agreeToPartnerTerms, setAgreeToPartnerTerms] = useState(true);
  const [advocateConductAgreement, setAdvocateConductAgreement] = useState(true);
  const [clientConfidentialityAgreement, setClientConfidentialityAgreement] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reviewReadyModal, setReviewReadyModal] = useState(false);
  const [submittedModal, setSubmittedModal] = useState(false);
  const [savedModal, setSavedModal] = useState(false);

  const loadDraft = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<DraftResponse>("/api/lawyer/provider/draft");
      if (data.user) {
        setFullName(data.user.name || "");
        setEmail(data.user.email || "");
        setPhone(data.user.phone || "");
      }
      if (data.verification) {
        setVerificationStatus(data.verification.status || "DRAFT");
        setReviewNote(data.verification.reviewNote || null);
      }
      if (data.profile) {
        const prof = data.profile;
        if (prof.barCouncilId) setBarCouncilId(prof.barCouncilId);
        if (prof.experienceYears !== undefined) setExperienceYears(String(prof.experienceYears));
        if (prof.officeAddress) setOfficeAddress(prof.officeAddress);
        if (prof.city) setCity(prof.city);
        if (prof.bio) setBio(prof.bio);
        if (prof.feeInPersonMinor !== undefined) setFeeInPerson(String(Math.round(prof.feeInPersonMinor / 100)));
        if (prof.feeOnlineMinor !== undefined) setFeeOnline(String(Math.round(prof.feeOnlineMinor / 100)));
        if (prof.modes === "IN_PERSON") setSelectedModes(["IN_PERSON"]);
        else if (prof.modes === "ONLINE") setSelectedModes(["ONLINE"]);
        else setSelectedModes(["IN_PERSON", "ONLINE"]);

        const pd = prof.professionalData || {};
        const personal = (pd.personal as Record<string, unknown> | undefined) || {};
        if (typeof personal.designation === "string" && personal.designation) setDesignation(personal.designation);
        if (typeof personal.whatsapp === "string") setWhatsapp(personal.whatsapp);
        if (typeof personal.avatarFileId === "string") setAvatarFileId(personal.avatarFileId);
        if (Array.isArray(personal.languages) && personal.languages.length > 0) setLanguages(personal.languages as string[]);
        if (Array.isArray(personal.chamberPhotoIds)) setChamberPhotoIds(personal.chamberPhotoIds as string[]);

        const enrollment = (pd.enrollment as Record<string, unknown> | undefined) || {};
        if (typeof enrollment.stateBarCouncil === "string" && enrollment.stateBarCouncil) setStateBarCouncil(enrollment.stateBarCouncil);

        const practice = (pd.practice as Record<string, unknown> | undefined) || {};
        if (Array.isArray(practice.areas) && practice.areas.length > 0) setPracticeAreas(practice.areas as string[]);
        if (Array.isArray(practice.clientFocus) && practice.clientFocus.length > 0) setClientFocus(practice.clientFocus as string[]);

        const office = (pd.office as Record<string, unknown> | undefined) || {};
        if (typeof office.country === "string" && office.country) setCountry(office.country);
        if (typeof office.state === "string" && office.state) setStateName(office.state);
        if (typeof office.pinCode === "string") setPinCode(office.pinCode);
        if (typeof office.latitude === "number") setLatitude(office.latitude);
        if (typeof office.longitude === "number") setLongitude(office.longitude);
        if (Array.isArray(office.facilities)) setFacilities(office.facilities as string[]);

        const consultation = (pd.consultation as Record<string, unknown> | undefined) || {};
        if (Array.isArray(consultation.selectedModes) && consultation.selectedModes.length > 0) {
          setSelectedModes(consultation.selectedModes as string[]);
        }
        if (Array.isArray(consultation.schedule) && consultation.schedule.length > 0) {
          setSchedule(consultation.schedule as DaySchedule[]);
        }
        if (typeof consultation.durationMinutes === "number") setDurationMinutes(consultation.durationMinutes);
        if (typeof consultation.bufferMinutes === "number") setBufferMinutes(consultation.bufferMinutes);
        if (typeof consultation.breakStart === "string") setBreakStart(consultation.breakStart);
        if (typeof consultation.breakEnd === "string") setBreakEnd(consultation.breakEnd);
        if (Array.isArray(consultation.blockedDates)) setBlockedDates(consultation.blockedDates as string[]);

        const payout = (pd.payout as Record<string, unknown> | undefined) || {};
        if (typeof payout.upiId === "string") setUpiId(payout.upiId);
        if (payout.accountType === "CURRENT") setAccountType("CURRENT");
        if (typeof payout.accountHolderName === "string") setAccountHolderName(payout.accountHolderName);
        if (typeof payout.bankName === "string") setBankName(payout.bankName);
        if (typeof payout.branchName === "string") setBranchName(payout.branchName);
        if (typeof payout.ifscCode === "string") setIfscCode(payout.ifscCode);
        if (typeof payout.accountNumberMasked === "string") setAccountNumberMasked(payout.accountNumberMasked);
      }
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not load lawyer profile.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  const completionPct = useMemo(() => {
    const checks = [
      Boolean(fullName.trim() && phone.trim().length >= 10 && barCouncilId.trim() && avatarFileId),
      Boolean(practiceAreas.length > 0 && bio.trim().length >= 25 && clientFocus.length > 0),
      Boolean(officeAddress.trim().length >= 5 && city.trim() && pinCode.trim()),
      selectedModes.length > 0,
      schedule.some((d) => d.enabled && d.slots.length > 0),
      (!selectedModes.includes("IN_PERSON") || Number(feeInPerson) >= 0) && (!selectedModes.includes("ONLINE") || Number(feeOnline) >= 0),
      Boolean(accountHolderName.trim() && bankName.trim() && (accountNumberMasked || accountNumber.trim()) && ifscCode.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [
    accountHolderName,
    accountNumber,
    accountNumberMasked,
    avatarFileId,
    bankName,
    barCouncilId,
    bio,
    city,
    clientFocus.length,
    feeInPerson,
    feeOnline,
    fullName,
    ifscCode,
    officeAddress,
    phone,
    pinCode,
    practiceAreas.length,
    schedule,
    selectedModes,
  ]);

  async function uploadImage(file: File, purpose: string): Promise<string | null> {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      push("Image must be JPG, PNG, or WebP.", "err");
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      push("Image must be 5 MB or smaller.", "err");
      return null;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", purpose);
    fd.append("visibility", "PUBLIC");
    const res = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
    return res.id;
  }

  function computedMode(): "ONLINE" | "IN_PERSON" | "BOTH" {
    const hasInPerson = selectedModes.includes("IN_PERSON");
    const hasOnline = selectedModes.includes("ONLINE");
    if (hasInPerson && hasOnline) return "BOTH";
    if (hasOnline) return "ONLINE";
    return "IN_PERSON";
  }

  function buildPayload(isDraft: boolean) {
    const nameParts = fullName.trim().split(/\s+/);
    const firstName = nameParts[0] || fullName.trim();
    const lastName = nameParts.slice(1).join(" ") || firstName;
    const cleanPhone = phone.trim().replace(/[\s()-]/g, "");

    return {
      isDraft,
      lawyerName: fullName.trim(),
      phone: cleanPhone,
      practiceAreas: practiceAreas.join(", "),
      barCouncilId: barCouncilId.trim().toUpperCase(),
      qualifications: "LLB",
      experienceYears: Number(experienceYears || 0),
      officeAddress: officeAddress.trim(),
      city: city.trim(),
      bio: bio.trim(),
      feeOnline: selectedModes.includes("ONLINE") ? feeOnline || "0" : "0",
      feeInPerson: selectedModes.includes("IN_PERSON") ? feeInPerson || "0" : "0",
      modes: computedMode(),
      professionalData: {
        schemaVersion: 2,
        isDraft,
        personal: {
          firstName,
          lastName,
          designation: designation.trim(),
          phone: cleanPhone,
          whatsapp: (sameAsPhone ? cleanPhone : whatsapp.trim()),
          email,
          city: city.trim(),
          avatarFileId,
          languages,
          chamberPhotoIds,
        },
        enrollment: {
          enrollmentNumber: barCouncilId.trim().toUpperCase(),
          stateBarCouncil,
        },
        education: {
          qualificationsList: [{ degreeName: "LLB", university: stateBarCouncil, completionYear: 2018 }],
        },
        practice: {
          primary: practiceAreas[0] || "",
          areas: practiceAreas,
          bio: bio.trim(),
          clientFocus,
        },
        office: {
          address: officeAddress.trim(),
          country,
          state: stateName,
          city: city.trim(),
          pinCode: pinCode.trim(),
          latitude,
          longitude,
          facilities,
        },
        consultation: {
          modes: computedMode(),
          selectedModes,
          feeInPerson: selectedModes.includes("IN_PERSON") ? feeInPerson || "0" : "0",
          feeOnline: selectedModes.includes("ONLINE") ? feeOnline || "0" : "0",
          durationMinutes,
          bufferMinutes,
          breakStart,
          breakEnd,
          blockedDates,
          schedule,
        },
        payout: {
          upiId: upiId.trim(),
          accountType,
          accountHolderName: accountHolderName.trim(),
          bankName: bankName.trim(),
          branchName: branchName.trim(),
          ifscCode: ifscCode.trim().toUpperCase(),
          ...(accountNumber.trim() ? { accountNumber: accountNumber.trim(), confirmAccountNumber: confirmAccountNumber.trim() } : {}),
        },
        declarations: {
          accurateInfo,
          ownershipOfCredentials,
          agreeToPartnerTerms,
          advocateConductAgreement,
          clientConfidentialityAgreement,
        },
      },
    };
  }

  function validateStep(targetStep: number): Record<string, string> {
    const errs: Record<string, string> = {};
    if (targetStep === 0 || targetStep === 6) {
      if (!fullName.trim() || fullName.trim().length < 2) errs.fullName = "Full Name is required.";
      if (!designation.trim()) errs.designation = "Designation / Title is required.";
      if (phone.trim().replace(/\D/g, "").length < 10) errs.phone = "Valid 10-digit phone is required.";
      if (!barCouncilId.trim()) errs.barCouncilId = "Bar Council ID is required.";
      if (languages.length === 0) errs.languages = "Select at least one language.";
      if (!avatarFileId) errs.avatarFileId = "Advocate Professional Headshot is required.";
    }
    if (targetStep === 1 || targetStep === 6) {
      if (practiceAreas.length === 0) errs.practiceAreas = "Select at least one practice area.";
      if (bio.trim().length < 25) errs.bio = "Bio must be at least 25 characters.";
      if (clientFocus.length === 0) errs.clientFocus = "Select at least one client focus.";
    }
    if (targetStep === 2 || targetStep === 6) {
      if (officeAddress.trim().length < 5) errs.officeAddress = "Chamber address is required (min 5 characters).";
      if (!city.trim()) errs.city = "District / City is required.";
      if (!pinCode.trim()) errs.pinCode = "Postal Pincode is required.";
    }
    if (targetStep === 3 || targetStep === 6) {
      if (selectedModes.length === 0) errs.selectedModes = "Select at least one consultation mode.";
    }
    if (targetStep === 4 || targetStep === 6) {
      const enabled = schedule.filter((d) => d.enabled);
      if (enabled.length === 0) {
        errs.schedule = "Enable at least one available day.";
      } else {
        const bStart = breakStart ? toMinutes(breakStart) : null;
        const bEnd = breakEnd ? toMinutes(breakEnd) : null;
        if ((breakStart && !breakEnd) || (!breakStart && breakEnd)) {
          errs.schedule = "Provide both Break Start and Break End times.";
        } else if (bStart !== null && bEnd !== null && bEnd <= bStart) {
          errs.schedule = "Break End must be after Break Start.";
        }
        for (const d of enabled) {
          const dayLabel = WEEKDAYS.find((w) => w.key === d.day)?.label || d.day;
          const seen: Array<{ s: number; e: number }> = [];
          for (const slot of d.slots) {
            const s = toMinutes(slot.startTime);
            const e = toMinutes(slot.endTime);
            if (s === null || e === null || e <= s) {
              errs.schedule = `End time must be after start time on ${dayLabel}.`;
              break;
            }
            if (bStart !== null && bEnd !== null && s < bEnd && e > bStart) {
              errs.schedule = `Slot on ${dayLabel} overlaps with break time.`;
              break;
            }
            if (seen.some((p) => s < p.e && e > p.s)) {
              errs.schedule = `Overlapping slots detected on ${dayLabel}.`;
              break;
            }
            seen.push({ s, e });
          }
          if (errs.schedule) break;
        }
      }
    }
    if (targetStep === 5 || targetStep === 6) {
      if (selectedModes.includes("IN_PERSON") && (feeInPerson === "" || Number(feeInPerson) < 0 || Number.isNaN(Number(feeInPerson)))) {
        errs.feeInPerson = "Enter a valid non-negative offline fee.";
      }
      if (selectedModes.includes("ONLINE") && (feeOnline === "" || Number(feeOnline) < 0 || Number.isNaN(Number(feeOnline)))) {
        errs.feeOnline = "Enter a valid non-negative video call fee.";
      }
    }
    if (targetStep === 6) {
      if (upiId.trim() && !/^[\w.\-]+@[\w.\-]+$/.test(upiId.trim())) errs.upiId = "Enter a valid UPI ID.";
      if (!accountHolderName.trim()) errs.accountHolderName = "Account Holder Name is required.";
      if (!bankName.trim()) errs.bankName = "Bank Name is required.";
      if (!branchName.trim()) errs.branchName = "Branch Name is required.";
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifscCode.trim())) errs.ifscCode = "Enter a valid 11-character IFSC code.";
      if (!accountNumberMasked && !accountNumber.trim()) {
        errs.accountNumber = "Account Number is required.";
      }
      if (accountNumber.trim() && accountNumber.trim() !== confirmAccountNumber.trim()) {
        errs.confirmAccountNumber = "Account numbers do not match.";
      }
    }
    return errs;
  }

  async function handleSaveDraft() {
    if (savingDraft) return;
    setSavingDraft(true);
    try {
      await api("/api/lawyer/provider/profile", {
        method: "PUT",
        body: JSON.stringify(buildPayload(true)),
      });
      push("Draft saved successfully.", "ok");
      setSavedModal(true);
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save draft.", "err");
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleSaveChanges() {
    const errs = validateStep(6);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      push("Please fix the highlighted fields before saving.", "err");
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api("/api/lawyer/provider/profile", {
        method: "PUT",
        body: JSON.stringify(buildPayload(false)),
      });
      await loadDraft();
      setReviewReadyModal(true);
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save profile.", "err");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitForVerification() {
    if (submitting) return;
    const errs = validateStep(6);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      push("Please complete all required fields before submitting.", "err");
      return;
    }
    setSubmitting(true);
    try {
      await api("/api/lawyer/provider/profile", {
        method: "PUT",
        body: JSON.stringify(buildPayload(false)),
      });
      await api("/api/lawyer/provider/submit", { method: "POST" });
      setReviewReadyModal(false);
      setSubmittedModal(true);
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not submit for verification.", "err");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="surface flex min-h-[240px] items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--primary-button)]" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        {reviewNote && (verificationStatus === "CHANGES_REQUESTED" || verificationStatus === "REJECTED") ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <span className="font-bold">Admin Feedback:</span> {reviewNote}
          </div>
        ) : null}

        {/* Progress & Completion Header */}
        <div className="surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[var(--primary-button)] uppercase">
                Step {step + 1} of {STEPS.length}: {STEPS[step]}
              </p>
              <p className="text-xs text-muted">Profile completion: {completionPct}%</p>
            </div>
            <button
              type="button"
              disabled={savingDraft}
              onClick={() => void handleSaveDraft()}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingDraft ? "Saving…" : "Save Draft"}</span>
            </button>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[var(--primary-button)] transition-all" style={{ width: `${completionPct}%` }} />
          </div>

          <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7" aria-label="Lawyer profile steps">
            {STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                  idx === step
                    ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                    : idx < step
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-line bg-white text-[var(--text-gray)]"
                }`}
              >
                {idx < step ? <Check className="h-3 w-3 shrink-0" /> : <span>{idx + 1}.</span>}
                <span className="truncate">{label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Step Content */}
        <div className="surface p-6 space-y-5">
          {step === 0 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 1 – Advocate Identity &amp; Enrollment</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Full Name *
                    <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={errors.fullName ? "border-red-400" : ""} />
                  </label>
                  {errors.fullName ? <p className="mt-1 text-xs text-red-600">{errors.fullName}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Designation / Title *
                    <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Senior Advocate" className={errors.designation ? "border-red-400" : ""} />
                  </label>
                  {errors.designation ? <p className="mt-1 text-xs text-red-600">{errors.designation}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Official Phone *
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} className={errors.phone ? "border-red-400" : ""} />
                  </label>
                  {errors.phone ? <p className="mt-1 text-xs text-red-600">{errors.phone}</p> : null}
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Registered Email
                  <input value={email} disabled className="bg-slate-100 text-muted" />
                </label>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    WhatsApp Number (Optional)
                    <input
                      value={sameAsPhone ? phone : whatsapp}
                      disabled={sameAsPhone}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="10-digit WhatsApp number"
                    />
                  </label>
                  <label className="mt-1.5 flex items-center gap-2 text-xs text-[var(--text-gray)] cursor-pointer">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--primary-button)]" checked={sameAsPhone} onChange={(e) => setSameAsPhone(e.target.checked)} />
                    Same as Phone
                  </label>
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Bar Council ID / Enrollment No. *
                    <input value={barCouncilId} onChange={(e) => setBarCouncilId(e.target.value)} className={errors.barCouncilId ? "border-red-400" : ""} />
                  </label>
                  {errors.barCouncilId ? <p className="mt-1 text-xs text-red-600">{errors.barCouncilId}</p> : null}
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  State Bar Council *
                  <select value={stateBarCouncil} onChange={(e) => setStateBarCouncil(e.target.value)}>
                    {STATE_BAR_COUNCILS.map((bc) => <option key={bc} value={bc}>{bc}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Years of Experience *
                  <input type="number" min={0} max={60} value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} />
                </label>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Languages You Consult In *</span>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const active = languages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() =>
                          setLanguages((prev) =>
                            prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang],
                          )
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                            : "border-line bg-white text-[var(--text-gray)]"
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
                {errors.languages ? <p className="text-xs text-red-600">{errors.languages}</p> : null}
              </div>

              {/* Headshot */}
              <div className="border-t border-line pt-4 space-y-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Advocate Professional Headshot *</span>
                <p className="text-xs text-muted">Upload a clear, front-facing professional headshot.</p>
                <div className="flex flex-wrap items-center gap-4">
                  {avatarFileId ? (
                    <img src={`/api/files/${avatarFileId}`} alt="Advocate headshot" className="h-20 w-20 rounded-2xl border border-line object-cover" />
                  ) : (
                    <div className="grid h-20 w-20 place-items-center rounded-2xl border border-dashed border-line bg-[#f8fafc] text-xs text-muted">
                      No photo
                    </div>
                  )}
                  <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingHeadshot ? "Uploading…" : "Upload Profile Photo (JPG/PNG/WebP, max 5 MB)"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingHeadshot(true);
                        try {
                          const id = await uploadImage(f, "avatar");
                          if (id) setAvatarFileId(id);
                        } finally {
                          setUploadingHeadshot(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {errors.avatarFileId ? <p className="text-xs text-red-600">{errors.avatarFileId}</p> : null}
              </div>

              {/* Chamber Photos */}
              <div className="border-t border-line pt-4 space-y-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Chamber / Office Photos (Optional)</span>
                <p className="text-xs text-muted">Upload photos of your consultation room, law library, or office desk to showcase on your profile.</p>
                <div className="flex flex-wrap gap-3">
                  {chamberPhotoIds.map((pid) => (
                    <div key={pid} className="relative">
                      <img src={`/api/files/${pid}`} alt="Chamber" className="h-20 w-20 rounded-xl border border-line object-cover" />
                      <button
                        type="button"
                        aria-label="Remove chamber photo"
                        onClick={() => setChamberPhotoIds((prev) => prev.filter((id) => id !== pid))}
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-1 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <label className="btn-secondary inline-flex cursor-pointer items-center gap-2 text-xs font-semibold h-fit">
                    <Plus className="h-3.5 w-3.5" />
                    <span>{uploadingChamber ? "Uploading…" : "Add Chamber Photo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingChamber(true);
                        try {
                          const id = await uploadImage(f, "chamber");
                          if (id) setChamberPhotoIds((prev) => [...prev, id]);
                        } finally {
                          setUploadingChamber(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 2 – Legal Expertise &amp; Profile</h2>
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Practice Areas / Specializations *</span>
                <div className="flex flex-wrap gap-2">
                  {PRACTICE_AREAS.map((area) => {
                    const active = practiceAreas.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() =>
                          setPracticeAreas((prev) =>
                            prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
                          )
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                            : "border-line bg-white text-[var(--text-gray)]"
                        }`}
                      >
                        {area}
                      </button>
                    );
                  })}
                </div>
                {errors.practiceAreas ? <p className="text-xs text-red-600">{errors.practiceAreas}</p> : null}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--navy)]">Bio / Professional Summary (min 25 chars) *</label>
                  <span className="text-xs text-muted">{bio.trim().length} characters</span>
                </div>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe your legal practice, bar experience, and areas of advocacy."
                  className={`mt-1 ${errors.bio ? "border-red-400" : ""}`}
                />
                {errors.bio ? <p className="mt-1 text-xs text-red-600">{errors.bio}</p> : null}
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Client Focus / Target Audience *</span>
                <div className="flex flex-wrap gap-2">
                  {CLIENT_FOCUS_OPTIONS.map((cf) => {
                    const active = clientFocus.includes(cf);
                    return (
                      <button
                        key={cf}
                        type="button"
                        onClick={() =>
                          setClientFocus((prev) =>
                            prev.includes(cf) ? prev.filter((c) => c !== cf) : [...prev, cf],
                          )
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                            : "border-line bg-white text-[var(--text-gray)]"
                        }`}
                      >
                        {cf}
                      </button>
                    );
                  })}
                </div>
                {errors.clientFocus ? <p className="text-xs text-red-600">{errors.clientFocus}</p> : null}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 3 – Chamber Address &amp; Location</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Chamber / Office Address *
                    <input value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} className={errors.officeAddress ? "border-red-400" : ""} />
                  </label>
                  {errors.officeAddress ? <p className="mt-1 text-xs text-red-600">{errors.officeAddress}</p> : null}
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Country *
                  <input value={country} onChange={(e) => setCountry(e.target.value)} />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  State / UT *
                  <input value={stateName} onChange={(e) => setStateName(e.target.value)} />
                </label>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    District / City *
                    <input value={city} onChange={(e) => setCity(e.target.value)} className={errors.city ? "border-red-400" : ""} />
                  </label>
                  {errors.city ? <p className="mt-1 text-xs text-red-600">{errors.city}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Postal Pincode *
                    <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} className={errors.pinCode ? "border-red-400" : ""} />
                  </label>
                  {errors.pinCode ? <p className="mt-1 text-xs text-red-600">{errors.pinCode}</p> : null}
                </div>
              </div>

              <ClinicMapPicker
                latitude={latitude}
                longitude={longitude}
                mapAddress={officeAddress}
                googleMapsUrl=""
                onSelect={(loc) => {
                  setLatitude(loc.latitude);
                  setLongitude(loc.longitude);
                  if (loc.mapAddress && !officeAddress.trim()) setOfficeAddress(loc.mapAddress);
                }}
              />

              <div className="space-y-2 pt-2">
                <span className="block text-xs font-semibold text-[var(--navy)]">Chamber Facilities &amp; Infrastructure</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CHAMBER_FACILITIES.map((fac) => (
                    <label key={fac} className="flex items-center gap-2 text-xs text-[var(--text-dark)] cursor-pointer">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[var(--primary-button)]"
                        checked={facilities.includes(fac)}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            e.target.checked ? [...prev, fac] : prev.filter((f) => f !== fac),
                          )
                        }
                      />
                      <span>{fac}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Select the ways clients can consult you</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { key: "IN_PERSON", title: "Offline Chamber Visit", desc: "In-person legal consultation at your chamber." },
                  { key: "ONLINE", title: "Video / Online Consultation", desc: "Secure remote legal consultation." },
                ].map((opt) => {
                  const active = selectedModes.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setSelectedModes((prev) =>
                          prev.includes(opt.key) ? prev.filter((m) => m !== opt.key) : [...prev, opt.key],
                        )
                      }
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-[var(--primary-button)] bg-[var(--rose-soft)]/70"
                          : "border-line bg-white"
                      }`}
                    >
                      <p className="text-sm font-bold text-[var(--navy)]">{opt.title}</p>
                      <p className="mt-1 text-xs text-[var(--text-gray)]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              {errors.selectedModes ? <p className="text-xs text-red-600">{errors.selectedModes}</p> : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 5 – Availability &amp; Timings</h2>
              {errors.schedule ? <p className="text-xs font-semibold text-red-600">{errors.schedule}</p> : null}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Consultation Duration
                  <select value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))}>
                    {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}
                  </select>
                </label>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Buffer Between Clients
                    <select value={bufferMinutes} onChange={(e) => setBufferMinutes(Number(e.target.value))}>
                      {[0, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} minutes</option>)}
                    </select>
                  </label>
                  <p className="mt-1 text-[11px] text-muted">
                    Preparation time between consecutive consultations (e.g. case review, drafting notes).
                  </p>
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Break Start (Optional)
                  <input type="time" value={breakStart} onChange={(e) => setBreakStart(e.target.value)} />
                </label>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Break End (Optional)
                  <input type="time" value={breakEnd} onChange={(e) => setBreakEnd(e.target.value)} />
                </label>
              </div>

              <div className="space-y-2.5">
                {schedule.map((dayItem, dayIdx) => {
                  const label = WEEKDAYS.find((w) => w.key === dayItem.day)?.label || dayItem.day;
                  return (
                    <div key={dayItem.day} className="rounded-xl border border-line bg-[#f8fafc] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--navy)]">{label}</span>
                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--primary-button)]"
                            checked={dayItem.enabled}
                            onChange={(e) => {
                              const next = [...schedule];
                              next[dayIdx] = { ...next[dayIdx], enabled: e.target.checked };
                              setSchedule(next);
                            }}
                          />
                          Available
                        </label>
                      </div>
                      {dayItem.enabled ? (
                        <div className="space-y-2">
                          {dayItem.slots.map((slot, slotIdx) => (
                            <div key={slotIdx} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
                              <input
                                type="time"
                                value={slot.startTime}
                                onChange={(e) => {
                                  const next = [...schedule];
                                  const slots = [...next[dayIdx].slots];
                                  slots[slotIdx] = { ...slots[slotIdx], startTime: e.target.value };
                                  next[dayIdx] = { ...next[dayIdx], slots };
                                  setSchedule(next);
                                }}
                              />
                              <input
                                type="time"
                                value={slot.endTime}
                                onChange={(e) => {
                                  const next = [...schedule];
                                  const slots = [...next[dayIdx].slots];
                                  slots[slotIdx] = { ...slots[slotIdx], endTime: e.target.value };
                                  next[dayIdx] = { ...next[dayIdx], slots };
                                  setSchedule(next);
                                }}
                              />
                              <button
                                type="button"
                                disabled={dayItem.slots.length === 1}
                                onClick={() => {
                                  const next = [...schedule];
                                  next[dayIdx] = {
                                    ...next[dayIdx],
                                    slots: next[dayIdx].slots.filter((_, i) => i !== slotIdx),
                                  };
                                  setSchedule(next);
                                }}
                                className="btn-secondary text-xs text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...schedule];
                              next[dayIdx] = {
                                ...next[dayIdx],
                                slots: [...next[dayIdx].slots, { startTime: "15:00", endTime: "18:00" }],
                              };
                              setSchedule(next);
                            }}
                            className="btn-secondary text-xs font-semibold"
                          >
                            + Add Slot
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Blocked Dates
                  <input type="date" value={newBlockedDate} onChange={(e) => setNewBlockedDate(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="btn-secondary text-xs font-semibold"
                  onClick={() => {
                    if (newBlockedDate && !blockedDates.includes(newBlockedDate)) {
                      setBlockedDates((prev) => [...prev, newBlockedDate].sort());
                    }
                    setNewBlockedDate("");
                  }}
                >
                  Add Date
                </button>
              </div>
              {blockedDates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {blockedDates.map((d) => (
                    <span key={d} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700">
                      {d}
                      <button type="button" onClick={() => setBlockedDates((prev) => prev.filter((x) => x !== d))}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 6 – Consultation Fees</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {selectedModes.includes("IN_PERSON") ? (
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Consultation Fee / Offline Chamber (₹) *
                      <input type="number" min={0} value={feeInPerson} onChange={(e) => setFeeInPerson(e.target.value)} className={errors.feeInPerson ? "border-red-400" : ""} />
                    </label>
                    <p className="mt-1 text-xs text-muted">Fee per chamber consultation session (enter 0 for Pro Bono legal aid).</p>
                    {errors.feeInPerson ? <p className="mt-1 text-xs text-red-600">{errors.feeInPerson}</p> : null}
                  </div>
                ) : null}
                {selectedModes.includes("ONLINE") ? (
                  <div>
                    <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                      Video Call Fee (₹) *
                      <input type="number" min={0} value={feeOnline} onChange={(e) => setFeeOnline(e.target.value)} className={errors.feeOnline ? "border-red-400" : ""} />
                    </label>
                    <p className="mt-1 text-xs text-muted">Fee per online video consultation session.</p>
                    {errors.feeOnline ? <p className="mt-1 text-xs text-red-600">{errors.feeOnline}</p> : null}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 6 ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-[var(--navy)]">Step 7 – Payout &amp; Bank Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Official UPI ID (Optional)
                    <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="advocate@upi" className={errors.upiId ? "border-red-400" : ""} />
                  </label>
                  {errors.upiId ? <p className="mt-1 text-xs text-red-600">{errors.upiId}</p> : null}
                </div>
                <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                  Account Type *
                  <select value={accountType} onChange={(e) => setAccountType(e.target.value as "SAVINGS" | "CURRENT")}>
                    <option value="SAVINGS">Savings</option>
                    <option value="CURRENT">Current</option>
                  </select>
                </label>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Account Holder Name *
                    <input value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} className={errors.accountHolderName ? "border-red-400" : ""} />
                  </label>
                  {errors.accountHolderName ? <p className="mt-1 text-xs text-red-600">{errors.accountHolderName}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Bank Name *
                    <input value={bankName} onChange={(e) => setBankName(e.target.value)} className={errors.bankName ? "border-red-400" : ""} />
                  </label>
                  {errors.bankName ? <p className="mt-1 text-xs text-red-600">{errors.bankName}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Account Number {accountNumberMasked ? `(Saved: ${accountNumberMasked})` : "*"}
                    <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={errors.accountNumber ? "border-red-400" : ""} />
                  </label>
                  {errors.accountNumber ? <p className="mt-1 text-xs text-red-600">{errors.accountNumber}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Re-enter Account Number *
                    <input value={confirmAccountNumber} onChange={(e) => setConfirmAccountNumber(e.target.value)} className={errors.confirmAccountNumber ? "border-red-400" : ""} />
                  </label>
                  {errors.confirmAccountNumber ? <p className="mt-1 text-xs text-red-600">{errors.confirmAccountNumber}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    IFSC Code *
                    <input value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} placeholder="HDFC0001234" className={`uppercase ${errors.ifscCode ? "border-red-400" : ""}`} />
                  </label>
                  {errors.ifscCode ? <p className="mt-1 text-xs text-red-600">{errors.ifscCode}</p> : null}
                </div>
                <div>
                  <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
                    Branch Name *
                    <input value={branchName} onChange={(e) => setBranchName(e.target.value)} className={errors.branchName ? "border-red-400" : ""} />
                  </label>
                  {errors.branchName ? <p className="mt-1 text-xs text-red-600">{errors.branchName}</p> : null}
                </div>
              </div>

              <div className="border-t border-line pt-4 space-y-2 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={accurateInfo} onChange={(e) => setAccurateInfo(e.target.checked)} /> I confirm my Bar Council enrollment and credentials are accurate.</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={ownershipOfCredentials} onChange={(e) => setOwnershipOfCredentials(e.target.checked)} /> I confirm sole ownership of uploaded certificates.</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={agreeToPartnerTerms} onChange={(e) => setAgreeToPartnerTerms(e.target.checked)} /> I agree to Fight D Fear Legal Partner Terms.</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={advocateConductAgreement} onChange={(e) => setAdvocateConductAgreement(e.target.checked)} /> I comply with Bar Council Professional Conduct &amp; Etiquette.</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={clientConfidentialityAgreement} onChange={(e) => setClientConfidentialityAgreement(e.target.checked)} /> I adhere to Client Privilege &amp; Confidentiality.</label>
              </div>
            </div>
          ) : null}

          {/* Navigation Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            <div className="flex flex-wrap gap-2">
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    const errs = validateStep(step);
                    if (Object.keys(errs).length > 0) {
                      setErrors(errs);
                      push("Please fix the highlighted fields.", "err");
                      return;
                    }
                    setErrors({});
                    setStep((s) => Math.min(STEPS.length - 1, s + 1));
                  }}
                  className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveChanges()}
                    className="btn-secondary inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Changes</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmitForVerification()}
                    className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
                  >
                    <Send className="h-4 w-4" />
                    <span>{submitting ? "Submitting…" : "Submit for Verification"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Profile Completed Successfully Modal */}
      {reviewReadyModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-center text-xl font-bold text-[var(--navy)]">Profile Completed Successfully!</h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              Your professional profile has been completed successfully. Please review your details before submitting them for verification.
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => setReviewReadyModal(false)} className="btn-secondary flex-1 justify-center text-xs font-semibold">
                Review Profile
              </button>
              <button type="button" disabled={submitting} onClick={() => void handleSubmitForVerification()} className="bg-brand flex-1 justify-center text-xs font-bold">
                Submit for Verification
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Profile Submitted Successfully Modal */}
      {submittedModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-center text-xl font-bold text-[var(--navy)]">Profile Submitted Successfully!</h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">
              Your professional profile has been submitted successfully to our team for verification. You will receive an update once the verification process is completed.
            </p>
            <div className="mt-6">
              <button type="button" onClick={() => router.push("/lawyer/dashboard")} className="bg-brand w-full justify-center text-sm font-bold">
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Draft Saved Modal */}
      {savedModal ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="surface relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-center text-lg font-bold text-[var(--navy)]">Draft Saved</h2>
            <p className="mt-2 text-center text-sm text-[var(--text-gray)]">Your progress has been saved. You can continue anytime.</p>
            <div className="mt-5">
              <button type="button" onClick={() => setSavedModal(false)} className="bg-brand w-full justify-center text-sm font-bold">
                Continue Editing
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
