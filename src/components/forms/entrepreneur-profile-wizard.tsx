"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  GraduationCap,
  MapPin,
  Pencil,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { EntrepreneurVerificationStatusView } from "@/components/entrepreneur/entrepreneur-verification-status-view";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import {
  ENTREPRENEUR_COUNTRIES,
  ENTREPRENEUR_IDENTITY_PROOF_TYPES,
  ENTREPRENEUR_INDIAN_STATES,
  ENTREPRENEUR_QUALIFICATIONS,
  type EntrepreneurClientProfile,
  type EntrepreneurProfileAssessment,
} from "@/lib/entrepreneur-profile";
import { getDistricts } from "@/lib/locations";
import { formatWhen } from "@/lib/time";
import {
  entrepreneurStep1Schema,
  entrepreneurStep2Schema,
  entrepreneurStep3Schema,
  entrepreneurStep4Schema,
  entrepreneurStep5Schema,
  entrepreneurStep6Schema,
} from "@/validations/entrepreneur";

const WIZARD_STEPS = [
  { num: 1, title: "Personal Information", short: "Personal", icon: UserRound },
  { num: 2, title: "Education & Background", short: "Background", icon: GraduationCap },
  { num: 3, title: "Contact Information", short: "Contact", icon: Phone },
  { num: 4, title: "Location Information", short: "Location", icon: MapPin },
  { num: 5, title: "Identity & Documents", short: "Documents", icon: FileText },
  { num: 6, title: "Declarations & Review", short: "Review", icon: ShieldCheck },
] as const;

type VerificationInfo = {
  id: string | null;
  status: string;
  reviewNote: string | null;
  submittedAt: string | Date | null;
  reviewedAt: string | Date | null;
};

const INPUT_CLASS =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15 disabled:bg-slate-50 disabled:text-slate-400";

const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15";

export function EntrepreneurProfileWizard({
  initialProfile,
  initialAssessment,
  verification,
  isEditApprovedMode = false,
}: {
  initialProfile: EntrepreneurClientProfile;
  initialAssessment: EntrepreneurProfileAssessment;
  verification: VerificationInfo;
  isEditApprovedMode?: boolean;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const isPendingReview = verification.status === "PENDING_REVIEW" && !isEditApprovedMode;
  const isRejected = verification.status === "REJECTED" || verification.status === "CHANGES_REQUESTED";

  const [showSubmittedSummary, setShowSubmittedSummary] = useState(isPendingReview);
  const [step, setStep] = useState<number>(Math.min(6, Math.max(1, initialProfile.meta.currentStep || 1)));
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepError, setStepError] = useState<string | null>(null);

  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showSubmittedSuccess, setShowSubmittedSuccess] = useState(false);
  const [showEditSavedSuccess, setShowEditSavedSuccess] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sameAsPrimaryPhone, setSameAsPrimaryPhone] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ fileId: string; title: string } | null>(null);

  // Step 1 — Personal Information
  const [portraitFileId, setPortraitFileId] = useState(initialProfile.personal.portraitFileId);
  const [fullName, setFullName] = useState(initialProfile.personal.fullName);
  const [dob, setDob] = useState(initialProfile.personal.dob);
  const [gender, setGender] = useState(initialProfile.personal.gender || "Female");
  const [designation, setDesignation] = useState(initialProfile.personal.designation);
  const [introduction, setIntroduction] = useState(initialProfile.personal.introduction || "");

  // Step 2 — Education & Professional Background
  const [highestQualification, setHighestQualification] = useState(
    initialProfile.background.highestQualification || "",
  );
  const [customQualification, setCustomQualification] = useState(
    initialProfile.background.customQualification || "",
  );
  const [degreeOrCourse, setDegreeOrCourse] = useState(initialProfile.background.degreeOrCourse || "");
  const [institutionName, setInstitutionName] = useState(initialProfile.background.institutionName || "");
  const [graduationYear, setGraduationYear] = useState(initialProfile.background.graduationYear || "");
  const [experienceYears, setExperienceYears] = useState(
    initialProfile.background.experienceYears !== null
      ? String(initialProfile.background.experienceYears)
      : initialProfile.business.experienceYears !== null
        ? String(initialProfile.business.experienceYears)
        : "",
  );
  const [skills, setSkills] = useState(initialProfile.background.skills || "");
  const [industryExperience, setIndustryExperience] = useState(
    initialProfile.background.industryExperience || "",
  );
  const [previousEntrepreneurialExperience, setPreviousEntrepreneurialExperience] = useState(
    initialProfile.background.previousEntrepreneurialExperience || "",
  );

  // Step 3 — Contact Information
  const [email, setEmail] = useState(initialProfile.contact.email);
  const [phone, setPhone] = useState(initialProfile.contact.phone);
  const [alternatePhone, setAlternatePhone] = useState(initialProfile.contact.alternatePhone || "");
  const [whatsapp, setWhatsapp] = useState(initialProfile.contact.whatsapp);

  // Step 4 — Location Information
  const [country, setCountry] = useState(initialProfile.location.country || "India");
  const [state, setState] = useState(initialProfile.location.state);
  const [city, setCity] = useState(initialProfile.location.city);
  const [customCity, setCustomCity] = useState(initialProfile.location.customCity);
  const [pincode, setPincode] = useState(initialProfile.location.pincode);
  const [latitude, setLatitude] = useState<number | null>(initialProfile.location.latitude);
  const [longitude, setLongitude] = useState<number | null>(initialProfile.location.longitude);
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialProfile.location.googleMapsUrl);
  const [streetAddress, setStreetAddress] = useState(initialProfile.location.streetAddress);
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Step 5 — Identity & Professional Verification Documents
  const [identityProofType, setIdentityProofType] = useState(
    initialProfile.documents.identityProofType || "Aadhaar Card",
  );
  const [identityProofFileId, setIdentityProofFileId] = useState(
    initialProfile.documents.identityProofFileId || "",
  );
  const [educationCertFileId, setEducationCertFileId] = useState(
    initialProfile.documents.educationCertFileId || "",
  );
  const [experienceCertFileId, setExperienceCertFileId] = useState(
    initialProfile.documents.experienceCertFileId || "",
  );
  const [certificationFileId, setCertificationFileId] = useState(
    initialProfile.documents.certificationFileId || "",
  );
  const hasLegacyIdentity = Boolean(initialProfile.documents.aadhaarMasked);

  // Step 6 — Declarations
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(
    Boolean(initialProfile.declarations?.accuracyConfirmed),
  );
  const [documentsAuthentic, setDocumentsAuthentic] = useState(
    Boolean(initialProfile.declarations?.documentsAuthentic),
  );
  const [termsAccepted, setTermsAccepted] = useState(Boolean(initialProfile.declarations?.termsAccepted));
  const [privacyAccepted, setPrivacyAccepted] = useState(Boolean(initialProfile.declarations?.privacyAccepted));

  const [assessment, setAssessment] = useState<EntrepreneurProfileAssessment>(initialAssessment);

  const cityOptions = country === "India" && state ? [...getDistricts(country, state), "Other"] : [];

  function buildPayload(nextStep = step) {
    return {
      currentStep: nextStep,
      personal: {
        portraitFileId,
        fullName,
        dob,
        gender,
        designation,
        introduction,
      },
      background: {
        highestQualification,
        customQualification,
        degreeOrCourse,
        institutionName,
        graduationYear,
        experienceYears: experienceYears === "" ? null : Number(experienceYears),
        skills,
        industryExperience,
        previousEntrepreneurialExperience,
      },
      contact: {
        email,
        phone,
        alternatePhone,
        whatsapp,
      },
      location: {
        country,
        state,
        city,
        customCity,
        pincode,
        latitude,
        longitude,
        googleMapsUrl,
        streetAddress,
      },
      documents: {
        identityProofType,
        identityProofFileId,
        educationCertFileId,
        experienceCertFileId,
        certificationFileId,
      },
      declarations: {
        accuracyConfirmed,
        documentsAuthentic,
        termsAccepted,
        privacyAccepted,
      },
    };
  }

  function validateStep(stepNum: number): boolean {
    setFieldErrors({});
    setStepError(null);

    let parsed;
    if (stepNum === 1) {
      parsed = entrepreneurStep1Schema.safeParse({
        portraitFileId,
        fullName,
        dob,
        gender,
        designation,
        introduction,
      });
    } else if (stepNum === 2) {
      parsed = entrepreneurStep2Schema.safeParse({
        highestQualification,
        customQualification,
        degreeOrCourse,
        institutionName,
        graduationYear,
        experienceYears: experienceYears === "" ? -1 : Number(experienceYears),
        skills,
        industryExperience,
        previousEntrepreneurialExperience,
      });
    } else if (stepNum === 3) {
      parsed = entrepreneurStep3Schema.safeParse({
        email,
        phone,
        alternatePhone,
        whatsapp,
      });
    } else if (stepNum === 4) {
      parsed = entrepreneurStep4Schema.safeParse({
        country,
        state,
        city,
        customCity,
        pincode,
        latitude,
        longitude,
        googleMapsUrl,
        streetAddress,
      });
    } else if (stepNum === 5) {
      parsed = entrepreneurStep5Schema.safeParse({
        identityProofType,
        identityProofFileId,
        educationCertFileId,
        experienceCertFileId,
        certificationFileId,
        hasLegacyIdentity,
      });
    } else {
      parsed = entrepreneurStep6Schema.safeParse({
        accuracyConfirmed,
        documentsAuthentic,
        termsAccepted,
        privacyAccepted,
      });
    }

    if (parsed.success) return true;

    const errs: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] || "form");
      if (!errs[k]) errs[k] = issue.message;
    }
    setFieldErrors(errs);
    setStepError(parsed.error.issues[0]?.message || "Please fix the highlighted fields.");
    return false;
  }

  async function persistDraft(nextStep = step, submitReverification = false) {
    setSaving(true);
    try {
      const res = await api<{
        assessment: EntrepreneurProfileAssessment;
      }>("/api/entrepreneur/profile/draft", {
        method: "PUT",
        body: JSON.stringify({
          ...buildPayload(nextStep),
          submitReverification,
        }),
      });
      if (res?.assessment) setAssessment(res.assessment);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save draft.";
      setStepError(message);
      push(message, "err");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDraft() {
    const ok = await persistDraft(step);
    if (ok) push("Draft saved successfully.", "ok");
  }

  async function handleSaveAndContinue() {
    if (!validateStep(step)) return;
    const nextStep = Math.min(6, step + 1);
    const ok = await persistDraft(nextStep);
    if (!ok) return;
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleApprovedEditSave() {
    if (!validateStep(6)) return;
    // Only trigger re-verification if identity details (name, dob, identity doc) changed
    const identityChanged =
      fullName.trim() !== initialProfile.personal.fullName.trim() ||
      dob !== initialProfile.personal.dob ||
      identityProofFileId !== initialProfile.documents.identityProofFileId;

    const ok = await persistDraft(6, identityChanged);
    if (!ok) return;
    setShowEditSavedSuccess(true);
    router.refresh();
  }

  async function handleFinalSubmit() {
    for (let s = 1; s <= 6; s++) {
      if (!validateStep(s)) {
        setStep(s);
        setShowSubmitConfirm(false);
        return;
      }
    }
    setSaving(true);
    try {
      const draftOk = await persistDraft(6);
      if (!draftOk) return;
      await api("/api/entrepreneur/profile/submit", { method: "POST" });
      setShowSubmitConfirm(false);
      setShowSubmittedSuccess(true);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Submission failed.";
      setStepError(message);
      push(message, "err");
      setShowSubmitConfirm(false);
    } finally {
      setSaving(false);
    }
  }

  async function uploadFile(file: File, target: "portrait" | "identity" | "education" | "experience" | "certification") {
    setUploadingKey(target);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", target === "portrait" ? "entrepreneur_logo" : "verification");
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      const fileId = String(data.data?.id || data.id || "");
      if (!fileId) throw new Error("Upload succeeded but file ID was missing.");

      if (target === "portrait") {
        setPortraitFileId(fileId);
        setFieldErrors((prev) => ({ ...prev, portraitFileId: "" }));
      } else if (target === "identity") {
        setIdentityProofFileId(fileId);
        setFieldErrors((prev) => ({ ...prev, identityProofFileId: "" }));
      } else if (target === "education") {
        setEducationCertFileId(fileId);
      } else if (target === "experience") {
        setExperienceCertFileId(fileId);
      } else if (target === "certification") {
        setCertificationFileId(fileId);
      }
      push("File uploaded successfully.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Upload failed.", "err");
    } finally {
      setUploadingKey(null);
    }
  }

  if (showSubmittedSummary) {
    const locParts = [city === "Other" ? customCity : city, state, country].filter(Boolean);
    const docsCount = [
      identityProofFileId || (hasLegacyIdentity ? "legacy" : ""),
      educationCertFileId,
      experienceCertFileId,
      certificationFileId,
    ].filter(Boolean).length;

    return (
      <EntrepreneurVerificationStatusView
        portraitFileId={portraitFileId}
        fullName={fullName}
        designation={designation}
        businessName={highestQualification === "Other" ? customQualification : highestQualification}
        category={skills.split(",")[0]?.trim() || "Entrepreneur"}
        experienceYears={experienceYears}
        locationSummary={locParts.join(", ")}
        completionPercentage={assessment.percentage}
        documentsCount={docsCount}
        galleryCount={0}
        verificationStatus={verification.status}
        submittedAt={verification.submittedAt}
        onViewSubmittedProfile={() => {
          setShowSubmittedSummary(false);
          setStep(6);
        }}
      />
    );
  }

  const resolvedQualification =
    highestQualification === "Other" ? customQualification || "Other" : highestQualification || "Not Provided";
  const resolvedCity = (city === "Other" ? customCity : city) || "Not Provided";

  return (
    <div className="space-y-5">
      {/* Compact Welcome Header */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {isEditApprovedMode
                  ? "EDIT VERIFIED PROFILE"
                  : isRejected
                    ? "RESUBMIT PROFILE FOR VERIFICATION"
                    : "ENTREPRENEUR VERIFICATION WIZARD"}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-[#0F172A] sm:text-2xl">
              {isEditApprovedMode ? "Update Your Professional Profile" : "Complete Your Entrepreneur Profile"}
            </h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Verify your personal identity and background first. Business proposals and pitch decks are created after approval.
            </p>
          </div>
          <div className="shrink-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:min-w-[200px]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#334155]">
              <span>Profile Completion</span>
              <span className="font-bold text-[#F43F5E]">{assessment.percentage}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#F43F5E] transition-all duration-300"
                style={{ width: `${assessment.percentage}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#64748B]">
              Section {step} of {WIZARD_STEPS.length}
            </p>
          </div>
        </div>

        {/* Admin Feedback Alert if Rejected / Changes Requested */}
        {isRejected && verification.reviewNote ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                {verification.status === "REJECTED" ? "Application Rejected" : "Changes Requested by Admin"}
              </p>
              <p className="mt-0.5 leading-relaxed">{verification.reviewNote}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Mobile Compact Section Navigation */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs font-bold text-[#0F172A] shadow-2xs"
        >
          <span>
            Step {step} of 6: {WIZARD_STEPS[step - 1]?.title}
          </span>
          <ChevronDown className={`h-4 w-4 text-[#64748B] transition-transform ${mobileNavOpen ? "rotate-180" : ""}`} />
        </button>
        {mobileNavOpen ? (
          <div className="mt-2 space-y-1 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-sm">
            {WIZARD_STEPS.map((s) => {
              const isDone = assessment.completedSections.includes(s.title) || step > s.num;
              const isCurrent = step === s.num;
              const Icon = s.icon;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setStep(s.num);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                    isCurrent
                      ? "bg-[#FFF1F2] text-[#E11D48]"
                      : "text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {s.num}. {s.title}
                  </span>
                  {isDone ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Desktop 2-Column Layout: Sticky Checklist Left + Scrollable Form Right */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Sticky Section Checklist */}
        <aside className="hidden lg:col-span-4 lg:block lg:sticky lg:top-20">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-2">
            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Application Sections
            </p>
            {WIZARD_STEPS.map((s) => {
              const isCurrent = step === s.num;
              const isDone =
                s.num === 1
                  ? assessment.completedSections.includes("Personal Information")
                  : s.num === 2
                    ? assessment.completedSections.includes("Education & Professional Background")
                    : s.num === 3
                      ? assessment.completedSections.includes("Contact Information")
                      : s.num === 4
                        ? assessment.completedSections.includes("Location Information")
                        : s.num === 5
                          ? assessment.completedSections.includes("Identity & Verification Documents")
                          : assessment.completedSections.includes("Declarations & Review");
              const Icon = s.icon;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setStep(s.num);
                    setStepError(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                    isCurrent
                      ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                      : "border-transparent text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${
                        isCurrent
                          ? "bg-[#F43F5E] text-white"
                          : isDone
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-slate-100 text-[#64748B]"
                      }`}
                    >
                      {isDone && !isCurrent ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{s.title}</p>
                      <p className="text-[10px] text-[#64748B]">
                        {isCurrent ? "Currently editing" : isDone ? "Completed" : "Pending"}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Form Area */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 space-y-5">
            {stepError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{stepError}</span>
              </div>
            ) : null}

            {/* STEP 1 — PERSONAL INFORMATION */}
            {step === 1 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">1. Personal Information</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Provide your personal identity details as an individual Entrepreneur.
                  </p>
                </div>

                {/* Profile Photograph */}
                <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white grid place-items-center">
                    {portraitFileId ? (
                      <img
                        src={`/api/files/${portraitFileId}`}
                        alt="Profile photograph"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserRound className="h-8 w-8 text-[#94A3B8]" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Profile Photograph <span className="text-[#F43F5E]">*</span>
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Upload a clear, recent photograph (JPG, PNG or WEBP, max 10 MB).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] transition">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {uploadingKey === "portrait"
                            ? "Uploading..."
                            : portraitFileId
                              ? "Replace Photo"
                              : "Upload Photo"}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          disabled={uploadingKey === "portrait"}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, "portrait");
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {portraitFileId ? (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc({ fileId: portraitFileId, title: "Profile Photograph" })}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                      ) : null}
                    </div>
                    {fieldErrors.portraitFileId ? (
                      <p className="text-xs font-medium text-red-600">{fieldErrors.portraitFileId}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Full Name <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full legal name"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.fullName ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
                    ) : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Date of Birth <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.dob ? <p className="mt-1 text-xs text-red-600">{fieldErrors.dob}</p> : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Gender <span className="text-[#F43F5E]">*</span>
                    </label>
                    <select value={gender} onChange={(e) => setGender(e.target.value)} className={INPUT_CLASS}>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Current Professional Designation <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Founder, Independent Consultant, Artisanal Maker"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.designation ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.designation}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Short Professional Introduction <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={introduction}
                    onChange={(e) => setIntroduction(e.target.value)}
                    placeholder="Introduce yourself, your professional journey, and areas of expertise..."
                    className={TEXTAREA_CLASS}
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B]">
                    <span>{fieldErrors.introduction ? <span className="text-red-600">{fieldErrors.introduction}</span> : "Minimum 10 characters."}</span>
                    <span>{introduction.length}/2000</span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 2 — EDUCATION & PROFESSIONAL BACKGROUND */}
            {step === 2 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">2. Education &amp; Professional Background</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Share your educational background and professional skills. Formal degrees are not mandatory.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Highest Educational Qualification <span className="text-[#F43F5E]">*</span>
                    </label>
                    <select
                      value={highestQualification}
                      onChange={(e) => setHighestQualification(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select qualification</option>
                      {ENTREPRENEUR_QUALIFICATIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.highestQualification ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.highestQualification}</p>
                    ) : null}
                  </div>

                  {highestQualification === "Other" ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#334155]">
                        Specify Qualification <span className="text-[#F43F5E]">*</span>
                      </label>
                      <input
                        type="text"
                        value={customQualification}
                        onChange={(e) => setCustomQualification(e.target.value)}
                        placeholder="Enter your qualification"
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.customQualification ? (
                        <p className="mt-1 text-xs text-red-600">{fieldErrors.customQualification}</p>
                      ) : null}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-[#334155]">
                        Degree or Course Name <span className="text-[#94A3B8]">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={degreeOrCourse}
                        onChange={(e) => setDegreeOrCourse(e.target.value)}
                        placeholder="e.g. B.Com, Culinary Arts Diploma"
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      College or Institution Name <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder="University, college, or training institute"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Graduation Year <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="e.g. 2019"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.graduationYear ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.graduationYear}</p>
                    ) : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Total Professional Experience (Years) <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      placeholder="e.g. 3"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.experienceYears ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.experienceYears}</p>
                    ) : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Professional Skills <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={skills}
                      onChange={(e) => setSkills(e.target.value)}
                      placeholder="e.g. Tailoring, Retail Management, Digital Marketing"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.skills ? <p className="mt-1 text-xs text-red-600">{fieldErrors.skills}</p> : null}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Relevant Industry Experience <span className="text-[#94A3B8]">(Optional)</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={industryExperience}
                    onChange={(e) => setIndustryExperience(e.target.value)}
                    placeholder="Describe your work or domain background..."
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Previous Entrepreneurial Experience <span className="text-[#94A3B8]">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={previousEntrepreneurialExperience}
                    onChange={(e) => setPreviousEntrepreneurialExperience(e.target.value)}
                    placeholder="Any prior ventures, freelance work, or community initiatives..."
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </div>
            ) : null}

            {/* STEP 3 — CONTACT INFORMATION */}
            {step === 3 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">3. Contact Information</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Your verified contact details are kept private and used only for platform verification and admin coordination.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Registered Email Address <span className="text-[#F43F5E]">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        value={email}
                        readOnly
                        className={`${INPUT_CLASS} bg-slate-50 pr-24 text-[#64748B]`}
                      />
                      <span className="absolute right-2.5 top-[calc(50%+3px)] -translate-y-1/2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> Verified
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Primary Mobile Number <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                        setPhone(digits);
                        if (sameAsPrimaryPhone) setWhatsapp(digits);
                      }}
                      placeholder="10-digit mobile number"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.phone ? <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p> : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Alternate Mobile Number <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={alternatePhone}
                      onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit alternate number"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.alternatePhone ? (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.alternatePhone}</p>
                    ) : null}
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-[#334155]">
                        WhatsApp Number <span className="text-[#94A3B8]">(Optional)</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameAsPrimaryPhone}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSameAsPrimaryPhone(checked);
                            if (checked) setWhatsapp(phone);
                          }}
                          className="h-3.5 w-3.5 accent-[#F43F5E]"
                        />
                        Same as primary
                      </label>
                    </div>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={whatsapp}
                      disabled={sameAsPrimaryPhone}
                      onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="10-digit WhatsApp number"
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.whatsapp ? <p className="mt-1 text-xs text-red-600">{fieldErrors.whatsapp}</p> : null}
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 4 — LOCATION INFORMATION */}
            {step === 4 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">4. Location Information</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Enter your residential or primary operating address for regional verification.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Country <span className="text-[#F43F5E]">*</span>
                    </label>
                    <select
                      value={country}
                      onChange={(e) => {
                        setCountry(e.target.value);
                        setState("");
                        setCity("");
                      }}
                      className={INPUT_CLASS}
                    >
                      {ENTREPRENEUR_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      State / Union Territory <span className="text-[#F43F5E]">*</span>
                    </label>
                    {country === "India" ? (
                      <SearchableSelect
                        options={ENTREPRENEUR_INDIAN_STATES.map((s) => ({ value: s, label: s }))}
                        value={state}
                        onChange={(val) => {
                          setState(val);
                          setCity("");
                        }}
                        placeholder="Select state or UT"
                      />
                    ) : (
                      <input
                        type="text"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="State / Province"
                        className={INPUT_CLASS}
                      />
                    )}
                    {fieldErrors.state ? <p className="mt-1 text-xs text-red-600">{fieldErrors.state}</p> : null}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      City / District <span className="text-[#F43F5E]">*</span>
                    </label>
                    {country === "India" && cityOptions.length > 0 ? (
                      <SearchableSelect
                        options={cityOptions.map((c) => ({ value: c, label: c }))}
                        value={city}
                        onChange={(val) => setCity(val)}
                        placeholder="Select city or district"
                      />
                    ) : (
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City or district"
                        className={INPUT_CLASS}
                      />
                    )}
                    {fieldErrors.city ? <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p> : null}
                  </div>

                  {city === "Other" ? (
                    <div>
                      <label className="block text-xs font-semibold text-[#334155]">
                        Specify City / Town <span className="text-[#F43F5E]">*</span>
                      </label>
                      <input
                        type="text"
                        value={customCity}
                        onChange={(e) => setCustomCity(e.target.value)}
                        placeholder="Enter city or town name"
                        className={INPUT_CLASS}
                      />
                      {fieldErrors.customCity ? (
                        <p className="mt-1 text-xs text-red-600">{fieldErrors.customCity}</p>
                      ) : null}
                    </div>
                  ) : null}

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Postal PIN / ZIP Code <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode={country === "India" ? "numeric" : "text"}
                      maxLength={country === "India" ? 6 : 12}
                      value={pincode}
                      onChange={(e) => {
                        const val =
                          country === "India" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value;
                        setPincode(val);
                      }}
                      placeholder={country === "India" ? "6-digit PIN code" : "Postal code"}
                      className={INPUT_CLASS}
                    />
                    {fieldErrors.pincode ? <p className="mt-1 text-xs text-red-600">{fieldErrors.pincode}</p> : null}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Street Address <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="House/Flat no., Street, Locality"
                    className={TEXTAREA_CLASS}
                  />
                  {fieldErrors.streetAddress ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.streetAddress}</p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#334155]">
                        Pin Location on Map <span className="text-[#94A3B8]">(Optional)</span>
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0)
                          ? `Pinned: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                          : "Optional for personal profile verification."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMapPicker((v) => !v)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      {showMapPicker ? "Hide Map" : "Select on Map"}
                    </button>
                  </div>
                  {showMapPicker ? (
                    <div className="mt-3">
                      <ClinicMapPicker
                        latitude={latitude}
                        longitude={longitude}
                        mapAddress={streetAddress}
                        googleMapsUrl={googleMapsUrl}
                        onSelect={(loc) => {
                          setLatitude(loc.latitude);
                          setLongitude(loc.longitude);
                          if (loc.googleMapsUrl) setGoogleMapsUrl(loc.googleMapsUrl);
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* STEP 5 — IDENTITY & PROFESSIONAL VERIFICATION DOCUMENTS */}
            {step === 5 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">
                    5. Identity &amp; Professional Verification Documents
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Upload one government-issued ID to verify your identity. Pitch decks and bank details are not collected here.
                  </p>
                </div>

                {/* Required Government ID */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Government-Issued Identity Proof <span className="text-[#F43F5E]">*</span>
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Accepted formats: PDF, JPG, PNG (max 5 MB). Stored in private encrypted storage.
                      </p>
                    </div>
                    {identityProofFileId || hasLegacyIdentity ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Uploaded
                      </span>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155]">Document Type</label>
                      <select
                        value={identityProofType}
                        onChange={(e) => setIdentityProofType(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        {ENTREPRENEUR_IDENTITY_PROOF_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-end gap-2">
                      <label className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {uploadingKey === "identity"
                            ? "Uploading..."
                            : identityProofFileId
                              ? "Replace Document"
                              : "Upload ID Proof"}
                        </span>
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg"
                          className="hidden"
                          disabled={uploadingKey === "identity"}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, "identity");
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {identityProofFileId ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({
                                fileId: identityProofFileId,
                                title: `Identity Proof (${identityProofType})`,
                              })
                            }
                            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => setIdentityProofFileId("")}
                            className="inline-flex h-11 items-center justify-center rounded-xl border border-red-200 bg-white px-3 text-red-600 hover:bg-red-50"
                            aria-label="Remove identity document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {hasLegacyIdentity && !identityProofFileId ? (
                    <p className="text-[11px] text-emerald-700">
                      Legacy verified identity record on file ({initialProfile.documents.aadhaarMasked}). You may also upload a document copy above.
                    </p>
                  ) : null}
                  {fieldErrors.identityProofFileId ? (
                    <p className="text-xs font-medium text-red-600">{fieldErrors.identityProofFileId}</p>
                  ) : null}
                </div>

                {/* Optional Supporting Certificates */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#334155]">
                    Optional Supporting Documents
                  </p>
                  {(
                    [
                      {
                        key: "education" as const,
                        label: "Educational Qualification Certificate",
                        fileId: educationCertFileId,
                        clear: () => setEducationCertFileId(""),
                      },
                      {
                        key: "experience" as const,
                        label: "Professional Experience Certificate",
                        fileId: experienceCertFileId,
                        clear: () => setExperienceCertFileId(""),
                      },
                      {
                        key: "certification" as const,
                        label: "Relevant Professional Certification",
                        fileId: certificationFileId,
                        clear: () => setCertificationFileId(""),
                      },
                    ] as const
                  ).map((doc) => (
                    <div
                      key={doc.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-[#64748B]" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A]">{doc.label}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {doc.fileId ? "Uploaded (PDF/Image)" : "Optional · Not uploaded"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {doc.fileId ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setPreviewDoc({ fileId: doc.fileId, title: doc.label })}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" /> Preview
                            </button>
                            <button
                              type="button"
                              onClick={doc.clear}
                              className="inline-flex items-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                              aria-label={`Remove ${doc.label}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : null}
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingKey === doc.key ? "Uploading..." : doc.fileId ? "Replace" : "Upload"}</span>
                          <input
                            type="file"
                            accept="application/pdf,image/png,image/jpeg"
                            className="hidden"
                            disabled={uploadingKey === doc.key}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) uploadFile(f, doc.key);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* STEP 6 — DECLARATIONS, REVIEW & SUBMIT */}
            {step === 6 ? (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">6. Declarations, Review &amp; Submit</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Review your application dossier carefully and accept the mandatory declarations before submitting.
                  </p>
                </div>

                {/* Application Dossier Preview */}
                <div className="space-y-4">
                  {/* Personal Summary Header */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {portraitFileId ? (
                          <img
                            src={`/api/files/${portraitFileId}`}
                            alt={fullName}
                            className="h-14 w-14 rounded-2xl border border-[#E2E8F0] object-cover"
                          />
                        ) : (
                          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF1F2] text-base font-bold text-[#F43F5E]">
                            {(fullName || "E").slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="text-base font-bold text-[#0F172A]">{fullName || "Not Provided"}</h3>
                          <p className="text-xs text-[#64748B]">
                            {designation || "Entrepreneur"} · DOB: {dob || "Not Provided"} · {gender}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    </div>
                    {introduction ? (
                      <div className="mt-3 border-t border-[#E2E8F0] pt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          Professional Introduction
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">
                          {introduction}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {/* Education & Background Summary */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                        <GraduationCap className="h-4 w-4 text-[#F43F5E]" /> Education &amp; Background
                      </h4>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                      <div>
                        <p className="text-[11px] text-[#64748B]">Highest Qualification</p>
                        <p className="font-semibold text-[#0F172A]">{resolvedQualification}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Degree / Course</p>
                        <p className="font-semibold text-[#0F172A]">{degreeOrCourse || "Not Provided"}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Institution</p>
                        <p className="font-semibold text-[#0F172A]">
                          {institutionName ? `${institutionName}${graduationYear ? ` (${graduationYear})` : ""}` : "Not Provided"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#64748B]">Professional Experience</p>
                        <p className="font-semibold text-[#0F172A]">
                          {experienceYears !== "" ? `${experienceYears} years` : "Not Provided"}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-[11px] text-[#64748B]">Skills</p>
                        <p className="font-semibold text-[#0F172A]">{skills || "Not Provided"}</p>
                      </div>
                    </div>
                  </div>

                  {/* Contact & Location Grids */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                          <Phone className="h-4 w-4 text-[#F43F5E]" /> Contact
                        </h4>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <div className="mt-3 space-y-2 text-xs">
                        <div>
                          <p className="text-[11px] text-[#64748B]">Registered Email</p>
                          <p className="font-semibold text-[#0F172A] break-all">{email}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#64748B]">Primary Mobile</p>
                          <p className="font-semibold text-[#0F172A]">{phone || "Not Provided"}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#64748B]">WhatsApp / Alternate</p>
                          <p className="font-semibold text-[#0F172A]">
                            {whatsapp || alternatePhone || "Not Provided"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                          <MapPin className="h-4 w-4 text-[#F43F5E]" /> Location
                        </h4>
                        <button
                          type="button"
                          onClick={() => setStep(4)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </div>
                      <div className="mt-3 space-y-2 text-xs">
                        <div>
                          <p className="text-[11px] text-[#64748B]">City, State, Country</p>
                          <p className="font-semibold text-[#0F172A]">
                            {[resolvedCity, state, country].filter((v) => v && v !== "Not Provided").join(", ") || "Not Provided"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#64748B]">PIN Code</p>
                          <p className="font-semibold text-[#0F172A]">{pincode || "Not Provided"}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#64748B]">Street Address</p>
                          <p className="font-semibold text-[#0F172A]">{streetAddress || "Not Provided"}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Documents Summary */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                        <FileText className="h-4 w-4 text-[#F43F5E]" /> Verification Documents
                      </h4>
                      <button
                        type="button"
                        onClick={() => setStep(5)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {identityProofFileId ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              fileId: identityProofFileId,
                              title: `Identity Proof (${identityProofType})`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-semibold text-[#E11D48]"
                        >
                          <Eye className="h-3.5 w-3.5" /> {identityProofType}
                        </button>
                      ) : hasLegacyIdentity ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          Legacy Identity On File
                        </span>
                      ) : (
                        <span className="text-xs text-red-600">No Identity Proof Uploaded</span>
                      )}
                      {educationCertFileId ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({ fileId: educationCertFileId, title: "Education Certificate" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Education Cert
                        </button>
                      ) : null}
                      {experienceCertFileId ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({ fileId: experienceCertFileId, title: "Experience Certificate" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Experience Cert
                        </button>
                      ) : null}
                      {certificationFileId ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({ fileId: certificationFileId, title: "Professional Certification" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155]"
                        >
                          <Eye className="h-3.5 w-3.5" /> Certification
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Mandatory Declarations */}
                <div className="space-y-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-4">
                  <p className="text-xs font-bold text-[#0F172A]">Mandatory Declarations</p>
                  {(
                    [
                      {
                        checked: accuracyConfirmed,
                        set: setAccuracyConfirmed,
                        label: "I confirm that all personal, educational, and contact information submitted is true and accurate.",
                      },
                      {
                        checked: documentsAuthentic,
                        set: setDocumentsAuthentic,
                        label: "I confirm that the uploaded identity and supporting documents are authentic and belong to me.",
                      },
                      {
                        checked: termsAccepted,
                        set: setTermsAccepted,
                        label: "I agree to the Fight D Fear Entrepreneur Partner Terms.",
                      },
                      {
                        checked: privacyAccepted,
                        set: setPrivacyAccepted,
                        label: "I agree to the Fight D Fear Privacy and Verification Policies.",
                      },
                    ] as const
                  ).map((item, idx) => (
                    <label key={idx} className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#F43F5E]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center gap-2">
                {step > 1 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setStep((s) => Math.max(1, s - 1));
                      setStepError(null);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Draft"}
                </button>
              </div>

              <div>
                {step < 6 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveAndContinue}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save & Continue"} <ChevronRight className="h-4 w-4" />
                  </button>
                ) : isEditApprovedMode ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleApprovedEditSave}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Profile Changes"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (!validateStep(6)) return;
                      setShowSubmitConfirm(true);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" /> Submit Application
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Document Preview Modal */}
      {previewDoc ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#0F172A]">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4 text-center">
              <iframe
                src={`/api/files/${previewDoc.fileId}`}
                title={previewDoc.title}
                className="h-[65vh] w-full rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Submit Profile for Verification?</h3>
                <p className="text-xs text-[#64748B]">Our administration team will review your personal identity and credentials.</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowSubmitConfirm(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinalSubmit}
                className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
              >
                {saving ? "Submitting..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Submission Success Popup */}
      {showSubmittedSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Application Submitted!</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your Entrepreneur profile has been submitted for administrator verification. You will be notified once reviewed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSubmittedSuccess(false);
                setShowSubmittedSummary(true);
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              View Verification Journey
            </button>
          </div>
        </div>
      ) : null}

      {/* Approved Edit Success Popup */}
      {showEditSavedSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Profile Updated!</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your profile changes have been saved successfully.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowEditSavedSuccess(false);
                router.push("/entrepreneur/profile");
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              Return to My Profile
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
