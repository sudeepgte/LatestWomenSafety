"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { EntrepreneurReviewSection } from "@/components/entrepreneur/entrepreneur-review-section";
import { EntrepreneurVerificationStatusView } from "@/components/entrepreneur/entrepreneur-verification-status-view";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import {
  ENTREPRENEUR_BANKS,
  ENTREPRENEUR_CATEGORIES,
  ENTREPRENEUR_COUNTRIES,
  ENTREPRENEUR_INDIAN_STATES,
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
  { num: 1, title: "Personal Information" },
  { num: 2, title: "Business Information" },
  { num: 3, title: "Contact Information" },
  { num: 4, title: "Business Location" },
  { num: 5, title: "Financial & Payout" },
  { num: 6, title: "Documents & Showcase" },
];

type VerificationInfo = {
  id: string | null;
  status: string;
  reviewNote: string | null;
  submittedAt: string | Date | null;
  reviewedAt: string | Date | null;
};

const INPUT_CLASS =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E8EAF0] bg-white px-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15 disabled:bg-slate-50 disabled:text-slate-400";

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
  const [step, setStep] = useState<number>(initialProfile.meta.currentStep || 1);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepError, setStepError] = useState<string | null>(null);

  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showSubmittedSuccess, setShowSubmittedSuccess] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sameAsPrimaryPhone, setSameAsPrimaryPhone] = useState(false);

  // Step 1
  const [portraitFileId, setPortraitFileId] = useState(initialProfile.personal.portraitFileId);
  const [fullName, setFullName] = useState(initialProfile.personal.fullName);
  const [dob, setDob] = useState(initialProfile.personal.dob);
  const [designation, setDesignation] = useState(initialProfile.personal.designation);

  // Step 2
  const [businessName, setBusinessName] = useState(initialProfile.business.businessName);
  const [category, setCategory] = useState(initialProfile.business.category);
  const [description, setDescription] = useState(initialProfile.business.description);
  const [experienceYears, setExperienceYears] = useState(
    initialProfile.business.experienceYears !== null ? String(initialProfile.business.experienceYears) : "",
  );

  // Step 3
  const [email, setEmail] = useState(initialProfile.contact.email);
  const [phone, setPhone] = useState(initialProfile.contact.phone);
  const [whatsapp, setWhatsapp] = useState(initialProfile.contact.whatsapp);

  // Step 4
  const [country, setCountry] = useState(initialProfile.location.country || "India");
  const [state, setState] = useState(initialProfile.location.state);
  const [city, setCity] = useState(initialProfile.location.city);
  const [customCity, setCustomCity] = useState(initialProfile.location.customCity);
  const [pincode, setPincode] = useState(initialProfile.location.pincode);
  const [latitude, setLatitude] = useState<number | null>(initialProfile.location.latitude);
  const [longitude, setLongitude] = useState<number | null>(initialProfile.location.longitude);
  const [googleMapsUrl, setGoogleMapsUrl] = useState(initialProfile.location.googleMapsUrl);
  const [streetAddress, setStreetAddress] = useState(initialProfile.location.streetAddress);

  // Step 5
  const [capitalRequiredInr, setCapitalRequiredInr] = useState(
    initialProfile.financial.capitalRequiredInr !== null ? String(initialProfile.financial.capitalRequiredInr) : "",
  );
  const [expectedMonthlyRevenueInr, setExpectedMonthlyRevenueInr] = useState(
    initialProfile.financial.expectedMonthlyRevenueInr !== null
      ? String(initialProfile.financial.expectedMonthlyRevenueInr)
      : "",
  );
  const [upiId, setUpiId] = useState(initialProfile.financial.upiId);
  const [bankName, setBankName] = useState(initialProfile.financial.bankName);
  const [accountHolderName, setAccountHolderName] = useState(initialProfile.financial.accountHolderName);
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [savedAccountMasked, setSavedAccountMasked] = useState(initialProfile.financial.accountNumberMasked);
  const [ifscCode, setIfscCode] = useState(initialProfile.financial.ifscCode);
  const [branchName, setBranchName] = useState(initialProfile.financial.branchName);

  // Step 6
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [savedAadhaarMasked, setSavedAadhaarMasked] = useState(initialProfile.documents.aadhaarMasked);
  const [panNumber, setPanNumber] = useState(initialProfile.documents.panNumber);
  const [pitchDeckFileId, setPitchDeckFileId] = useState(initialProfile.documents.pitchDeckFileId);
  const [pitchDeckFileName, setPitchDeckFileName] = useState(initialProfile.documents.pitchDeckFileName);
  const [pitchDeckMimeType, setPitchDeckMimeType] = useState(initialProfile.documents.pitchDeckMimeType);
  const [showcaseFileIds, setShowcaseFileIds] = useState<string[]>(initialProfile.documents.showcaseFileIds || []);

  const [assessment, setAssessment] = useState(initialAssessment);

  const cityOptions = country === "India" && state ? getDistricts("India", state) : [];

  function buildPayload(targetStep = step) {
    return {
      currentStep: targetStep,
      personal: {
        portraitFileId,
        fullName,
        dob,
        designation,
        gender: "Female",
      },
      business: {
        businessName,
        category,
        description,
        experienceYears: experienceYears === "" ? null : Number(experienceYears),
      },
      contact: {
        email,
        phone,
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
      financial: {
        capitalRequiredInr: capitalRequiredInr === "" ? null : Number(capitalRequiredInr),
        expectedMonthlyRevenueInr: expectedMonthlyRevenueInr === "" ? null : Number(expectedMonthlyRevenueInr),
        upiId,
        bankName,
        accountHolderName,
        accountNumber,
        confirmAccountNumber,
        ifscCode,
        branchName,
      },
      documents: {
        aadhaarNumber,
        panNumber,
        pitchDeckFileId,
        pitchDeckFileName,
        pitchDeckMimeType,
        showcaseFileIds,
      },
    };
  }

  function validateCurrentStep(targetStep: number): boolean {
    let result: { success: boolean; error?: { issues: Array<{ path: (string | number)[]; message: string }> } };

    if (targetStep === 1) {
      result = entrepreneurStep1Schema.safeParse({ portraitFileId, fullName, dob, designation, gender: "Female" });
    } else if (targetStep === 2) {
      result = entrepreneurStep2Schema.safeParse({
        businessName,
        category,
        description,
        experienceYears: experienceYears === "" ? -1 : Number(experienceYears),
      });
    } else if (targetStep === 3) {
      result = entrepreneurStep3Schema.safeParse({ email, phone, whatsapp });
    } else if (targetStep === 4) {
      result = entrepreneurStep4Schema.safeParse({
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
    } else if (targetStep === 5) {
      result = entrepreneurStep5Schema.safeParse({
        capitalRequiredInr: capitalRequiredInr === "" ? 0 : Number(capitalRequiredInr),
        expectedMonthlyRevenueInr: expectedMonthlyRevenueInr === "" ? 0 : Number(expectedMonthlyRevenueInr),
        upiId,
        bankName,
        accountHolderName,
        accountNumber,
        confirmAccountNumber,
        ifscCode,
        branchName,
        hasSavedAccountNumber: Boolean(savedAccountMasked),
      });
    } else if (targetStep === 6) {
      result = entrepreneurStep6Schema.safeParse({
        aadhaarNumber,
        hasSavedAadhaar: Boolean(savedAadhaarMasked),
        panNumber,
        pitchDeckFileId,
        pitchDeckFileName,
        pitchDeckMimeType,
        showcaseFileIds,
      });
    } else {
      return true;
    }

    if (result.success) {
      setFieldErrors({});
      setStepError(null);
      return true;
    }

    const errs: Record<string, string> = {};
    for (const issue of result.error?.issues || []) {
      const key = String(issue.path[0] || "form");
      if (!errs[key]) errs[key] = issue.message;
    }
    setFieldErrors(errs);
    setStepError(Object.values(errs)[0] || "Please fix the highlighted errors.");
    return false;
  }

  async function saveDraft(nextStep = step, quiet = false) {
    setSaving(true);
    try {
      const res = await api<{
        profile: EntrepreneurClientProfile;
        assessment: EntrepreneurProfileAssessment;
      }>("/api/entrepreneur/profile/draft", {
        method: "POST",
        body: JSON.stringify(buildPayload(nextStep)),
      });
      setAssessment(res.assessment);
      if (res.profile.financial.accountNumberMasked) {
        setSavedAccountMasked(res.profile.financial.accountNumberMasked);
        setAccountNumber("");
        setConfirmAccountNumber("");
      }
      if (res.profile.documents.aadhaarMasked) {
        setSavedAadhaarMasked(res.profile.documents.aadhaarMasked);
        setAadhaarNumber("");
      }
      if (!quiet) push("Draft saved successfully.", "ok");
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save draft.";
      setStepError(msg);
      push(msg, "err");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleNext() {
    if (!validateCurrentStep(step)) return;
    const nextStep = Math.min(7, step + 1);
    const saved = await saveDraft(nextStep, true);
    if (saved) setStep(nextStep);
  }

  async function uploadFile(file: File, purpose: string, maxMb: number, allowedMimes: string[]) {
    if (!allowedMimes.includes(file.type)) {
      throw new Error(`Unsupported file format (${file.type || "unknown"}).`);
    }
    if (file.size > maxMb * 1024 * 1024) {
      throw new Error(`File exceeds maximum size of ${maxMb} MB.`);
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("purpose", purpose);
    const res = await fetch("/api/uploads", {
      method: "POST",
      body: formData,
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message || "Upload failed.");
    }
    return json.data as { id: string; fileName: string; mimeType: string };
  }

  async function handleSubmitForVerification() {
    setSaving(true);
    try {
      if (isEditApprovedMode) {
        await api("/api/entrepreneur/profile/edit", {
          method: "POST",
          body: JSON.stringify(buildPayload(7)),
        });
      } else {
        await api("/api/entrepreneur/profile/draft", {
          method: "POST",
          body: JSON.stringify(buildPayload(7)),
        });
        await api("/api/entrepreneur/profile/submit", { method: "POST" });
      }
      setShowSubmitConfirm(false);
      setShowSubmittedSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Submission failed.";
      setStepError(msg);
      setShowSubmitConfirm(false);
      push(msg, "err");
    } finally {
      setSaving(false);
    }
  }

  if (isPendingReview && showSubmittedSummary) {
    const displayCity = city === "Other" ? customCity : city;
    const locationSummary = [displayCity, state, country].filter(Boolean).join(", ");
    const docsCount =
      (savedAadhaarMasked || aadhaarNumber ? 1 : 0) +
      (panNumber ? 1 : 0) +
      (pitchDeckFileId ? 1 : 0);

    return (
      <EntrepreneurVerificationStatusView
        portraitFileId={portraitFileId}
        fullName={fullName}
        designation={designation}
        businessName={businessName}
        category={category}
        experienceYears={experienceYears}
        locationSummary={locationSummary}
        completionPercentage={assessment.percentage}
        documentsCount={docsCount}
        galleryCount={showcaseFileIds.length}
        verificationStatus={verification.status}
        submittedAt={verification.submittedAt}
        onViewSubmittedProfile={() => {
          setStep(7);
          setShowSubmittedSummary(false);
        }}
      />
    );
  }

  const currentStepTitle = step <= 6 ? WIZARD_STEPS[step - 1].title : "Review Your Entrepreneur Profile";

  return (
    <div className="space-y-5">
      {isPendingReview && !showSubmittedSummary ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowSubmittedSummary(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-bold text-[#0F172A] shadow-2xs hover:bg-[#F8FAFC]"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Verification Status
          </button>
        </div>
      ) : null}

      {/* Glow-style Header & Progress Bar */}
      <header className="rounded-3xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] via-white to-[#fff5f7] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#fecdd3] bg-white px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#e11d48] uppercase">
              {isEditApprovedMode ? "Profile Edit" : "Founder Onboarding"}
            </div>
            <h1 className="truncate text-xl font-black tracking-tight text-[#0f172a] sm:text-2xl">
              {isEditApprovedMode ? "Edit Entrepreneur Profile" : "Complete Your Entrepreneur Profile"}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#64748b] sm:text-sm">
              Step {step} of 7 · {WIZARD_STEPS.find((s) => s.num === step)?.title ?? "Review & Submit"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3.5">
            <div className="text-right">
              <p className="text-[11px] font-bold tracking-wider text-[#64748b] uppercase">Completion</p>
              <p className="text-xl font-black text-[#e11d48]">{assessment.percentage}%</p>
            </div>
            <div className="w-28 sm:w-36">
              <div className="h-2.5 overflow-hidden rounded-full bg-[#ffe4e6]">
                <div
                  className="h-full rounded-full bg-[#f43f5e] transition-all duration-500"
                  style={{ width: `${assessment.percentage}%` }}
                />
              </div>
              <p className="mt-1 text-right text-[11px] font-semibold text-[#64748b]">
                {assessment.completedSections.length}/6 ready
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Rejection Feedback Banner */}
      {isRejected && verification.reviewNote ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          <div>
            <p className="font-bold">Admin Feedback — Profile Requires Changes</p>
            <p className="mt-1">{verification.reviewNote}</p>
          </div>
        </div>
      ) : null}

      {isEditApprovedMode ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
          <div>
            <p className="font-bold">Editing Verified Profile</p>
            <p className="mt-1">
              Saving and submitting changes to your verified profile will send it to the admin team for re-verification.
            </p>
          </div>
        </div>
      ) : null}

      {stepError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#DC2626]">
          {stepError}
        </div>
      ) : null}

      {/* Mobile Compact Collapsible Step Navigator */}
      <div className="rounded-2xl border border-[#fecdd3] bg-white p-3.5 shadow-xs md:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          aria-expanded={mobileNavOpen}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-left"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#f43f5e] text-xs font-black text-white">
              {step}
            </span>
            <span className="truncate text-sm font-bold text-[#0f172a]">
              {WIZARD_STEPS.find((s) => s.num === step)?.title ?? "Review & Submit"}
            </span>
          </div>
          <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-black text-[#e11d48]">
            {assessment.percentage}%
          </span>
        </button>

        {mobileNavOpen ? (
          <nav aria-label="Mobile profile sections" className="mt-3 grid gap-1.5 border-t border-[#f1f5f9] pt-3 sm:grid-cols-2">
            {WIZARD_STEPS.map((s) => {
              const active = step === s.num;
              const completed = assessment.completedSections.includes(
                s.num === 1
                  ? "Personal Information"
                  : s.num === 2
                    ? "Business Information"
                    : s.num === 3
                      ? "Contact Information"
                      : s.num === 4
                        ? "Business Location"
                        : s.num === 5
                          ? "Financial & Disbursement Information"
                          : "Verification Documents & Showcase",
              );
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={isPendingReview}
                  onClick={() => {
                    setStepError(null);
                    setFieldErrors({});
                    setStep(s.num);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                    active
                      ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48]"
                      : completed
                        ? "border-emerald-200 bg-emerald-50/70 text-[#0f172a]"
                        : "border-[#e2e8f0] bg-white text-[#334155]"
                  }`}
                >
                  <span>
                    {s.num}. {s.title}
                  </span>
                  {completed ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" /> : null}
                </button>
              );
            })}
            <button
              type="button"
              disabled={isPendingReview}
              onClick={() => {
                setStepError(null);
                setFieldErrors({});
                setStep(7);
                setMobileNavOpen(false);
              }}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                step === 7 ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48]" : "border-[#e2e8f0] bg-white text-[#334155]"
              }`}
            >
              <span>7. Review &amp; Submit</span>
            </button>
          </nav>
        ) : null}
      </div>

      {/* Main Split Stepper + Active Section Canvas */}
      <div className="grid items-start gap-5 md:grid-cols-[248px_minmax(0,1fr)] lg:gap-6">
        <aside className="hidden md:block rounded-3xl border border-[#e2e8f0] bg-white p-3.5 shadow-xs md:sticky md:top-20 self-start max-h-[calc(100vh-6rem)] overflow-y-auto">
          <p className="px-2 pb-2 text-[10px] font-extrabold tracking-wider text-[#64748b] uppercase">
            Profile Sections
          </p>
          <nav aria-label="Profile sections" className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
            {WIZARD_STEPS.map((s) => {
              const active = step === s.num;
              const completed = assessment.completedSections.includes(
                s.num === 1
                  ? "Personal Information"
                  : s.num === 2
                    ? "Business Information"
                    : s.num === 3
                      ? "Contact Information"
                      : s.num === 4
                        ? "Business Location"
                        : s.num === 5
                          ? "Financial & Disbursement Information"
                          : "Verification Documents & Showcase",
              );
              return (
                <button
                  key={s.num}
                  type="button"
                  disabled={isPendingReview}
                  onClick={() => {
                    setStepError(null);
                    setFieldErrors({});
                    setStep(s.num);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                    active
                      ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48] shadow-2xs"
                      : completed
                        ? "border-emerald-200/80 bg-emerald-50/50 text-[#0f172a] hover:bg-emerald-50"
                        : "border-transparent bg-transparent text-[#475569] hover:bg-[#f8fafc]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-black ${
                        active
                          ? "bg-[#f43f5e] text-white"
                          : completed
                            ? "bg-[#059669] text-white"
                            : "bg-slate-100 text-[#64748b]"
                      }`}
                    >
                      {completed ? "✓" : s.num}
                    </span>
                    <span className="leading-snug">{s.title}</span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              disabled={isPendingReview}
              onClick={() => {
                setStepError(null);
                setFieldErrors({});
                setStep(7);
              }}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                step === 7
                  ? "border-[#f43f5e] bg-[#fff1f2] text-[#e11d48] shadow-2xs"
                  : "border-transparent bg-transparent text-[#475569] hover:bg-[#f8fafc]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[11px] font-black ${
                    step === 7 ? "bg-[#f43f5e] text-white" : "bg-slate-100 text-[#64748b]"
                  }`}
                >
                  7
                </span>
                <span className="leading-snug">Review &amp; Submit</span>
              </span>
            </button>
          </nav>
        </aside>

        {/* Form Content Card */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E8EAF0] pb-3.5">
          <h2 className="text-base font-bold text-[#172033] sm:text-lg">
            {step <= 6 ? `Step ${step}: ${currentStepTitle}` : "Review Your Entrepreneur Profile"}
          </h2>
          <span className="text-xs font-semibold text-[#64748B]">Step {Math.min(step, 6)} of 6</span>
        </div>

        {/* STEP 1: PERSONAL INFORMATION */}
        {step === 1 ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172033]">
                    Founder Portrait / Venture Logo <span className="text-[#DC2626]">*</span>
                  </label>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Upload a clear photo or logo. Crucial for investor trust. (JPG, PNG, WEBP · Max 10MB)
                  </p>
                </div>
                {portraitFileId ? (
                  <button
                    type="button"
                    onClick={() => setPortraitFileId("")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {portraitFileId ? (
                  <img
                    src={`/api/files/${portraitFileId}`}
                    alt="Founder portrait or venture logo"
                    className="h-20 w-20 rounded-2xl border border-[#E8EAF0] object-cover bg-white"
                  />
                ) : null}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#fecdd3] bg-white px-4 py-2.5 text-xs font-semibold text-[#E91E63] hover:bg-[#FFF1F5]">
                  <Upload className="h-4 w-4" />
                  {uploadingKey === "portrait"
                    ? "Uploading..."
                    : portraitFileId
                      ? "Replace Image"
                      : "Upload Portrait / Logo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingKey("portrait");
                      try {
                        const uploaded = await uploadFile(file, "entrepreneur_logo", 10, [
                          "image/jpeg",
                          "image/png",
                          "image/webp",
                        ]);
                        setPortraitFileId(uploaded.id);
                        setFieldErrors((p) => ({ ...p, portraitFileId: "" }));
                        push("Portrait / logo uploaded.", "ok");
                      } catch (err) {
                        const msg = err instanceof Error ? err.message : "Upload failed.";
                        setFieldErrors((p) => ({ ...p, portraitFileId: msg }));
                        push(msg, "err");
                      } finally {
                        setUploadingKey(null);
                      }
                    }}
                  />
                </label>
              </div>
              {fieldErrors.portraitFileId ? (
                <p className="text-xs font-medium text-[#DC2626]">{fieldErrors.portraitFileId}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Full Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  value={fullName}
                  maxLength={80}
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => setFullName((v) => v.trim())}
                  className={INPUT_CLASS}
                  placeholder="Enter full name"
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Enter your name as it appears on your professional records.
                </p>
                {fieldErrors.fullName ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.fullName}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Date of Birth <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().split("T")[0]}
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Must be at least 18 years old. Future dates are disabled.
                </p>
                {fieldErrors.dob ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.dob}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Designation / Role in Venture
                </label>
                <input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Founder & CEO"
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Optional title displayed on your public pitch desk.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">Gender</label>
                <input value="Female" readOnly disabled className={INPUT_CLASS} />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Fight D Fear is exclusively for women entrepreneurs.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 2: BUSINESS INFORMATION */}
        {step === 2 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172033]">
                Business / Venture Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                value={businessName}
                maxLength={120}
                onChange={(e) => setBusinessName(e.target.value)}
                onBlur={() => setBusinessName((v) => v.trim())}
                placeholder="e.g. Aarohi Artisanal Crafts"
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Enter your registered or trading venture name.
              </p>
              {fieldErrors.businessName ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.businessName}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033]">
                Business Category <span className="text-[#DC2626]">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">-- Select Category --</option>
                {ENTREPRENEUR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.category}</p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#172033]">
                  Business Description &amp; Pitch Vision <span className="text-[#DC2626]">*</span>
                </label>
                <span className={`text-xs font-semibold ${description.trim().length < 10 ? "text-amber-600" : "text-[#16A36A]"}`}>
                  {description.trim().length}/4000 characters
                </span>
              </div>
              <textarea
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your product/service, market opportunity, and vision..."
                className="mt-1.5 w-full rounded-xl border border-[#E8EAF0] bg-white p-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Briefly describe your business, products, and objectives (minimum 10 characters).
              </p>
              {fieldErrors.description ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.description}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033]">
                Business Experience (Years) <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value.replace(/\D/g, "").slice(0, 2))}
                placeholder="0 - 60"
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Enter whole years of business experience (0–60).
              </p>
              {fieldErrors.experienceYears ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.experienceYears}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* STEP 3: CONTACT INFORMATION */}
        {step === 3 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-[#172033]">
                  Official / Account Email <span className="text-[#DC2626]">*</span>
                </label>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#16A36A] border border-emerald-200">
                  Verified Account Email
                </span>
              </div>
              <input
                type="email"
                value={email}
                readOnly
                disabled
                className={`${INPUT_CLASS} bg-slate-50 text-slate-500 cursor-not-allowed`}
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Registered account email is read-only to preserve verification integrity.
              </p>
              {fieldErrors.email ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033]">
                Primary Mobile Number <span className="text-[#DC2626]">*</span>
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
              <p className="mt-1 text-[11px] text-[#64748B]">
                Enter your valid 10-digit Indian mobile number.
              </p>
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-[#172033]">
                  WhatsApp Helpline / Communication Number
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#E91E63]">
                  <input
                    type="checkbox"
                    checked={sameAsPrimaryPhone}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSameAsPrimaryPhone(checked);
                      if (checked) setWhatsapp(phone);
                    }}
                    className="h-3.5 w-3.5 accent-[#E91E63]"
                  />
                  Same as Primary
                </label>
              </div>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={whatsapp}
                onChange={(e) => {
                  setSameAsPrimaryPhone(false);
                  setWhatsapp(e.target.value.replace(/\D/g, "").slice(0, 10));
                }}
                placeholder="Optional 10-digit WhatsApp number"
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Used for instant notifications and investor outreach.
              </p>
              {fieldErrors.whatsapp ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.whatsapp}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* STEP 4: BUSINESS LOCATION */}
        {step === 4 ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Country <span className="text-[#DC2626]">*</span>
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
                {fieldErrors.country ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.country}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                  State / Province / UT <span className="text-[#DC2626]">*</span>
                </label>
                {country === "India" ? (
                  <SearchableSelect
                    id="ent-state"
                    value={state}
                    options={ENTREPRENEUR_INDIAN_STATES.map((st) => ({ value: st, label: st }))}
                    placeholder="Select State / UT"
                    searchPlaceholder="Search state or UT..."
                    onChange={(val) => {
                      setState(val);
                      setCity("");
                    }}
                  />
                ) : (
                  <input
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Enter state or province"
                    className={INPUT_CLASS}
                  />
                )}
                {fieldErrors.state ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.state}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                  City / District <span className="text-[#DC2626]">*</span>
                </label>
                {country === "India" ? (
                  <SearchableSelect
                    id="ent-city"
                    value={city}
                    options={[...cityOptions.map((ct) => ({ value: ct, label: ct })), { value: "Other", label: "Other" }]}
                    placeholder={state ? "Select City / District" : "Select State first"}
                    searchPlaceholder="Search city or district..."
                    disabled={!state}
                    onChange={(val) => setCity(val)}
                  />
                ) : (
                  <input
                    value={city}
                    disabled={!state}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={state ? "Enter city" : "Select state first"}
                    className={INPUT_CLASS}
                  />
                )}
                {fieldErrors.city ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.city}</p>
                ) : null}
              </div>

              {city === "Other" ? (
                <div>
                  <label className="block text-xs font-semibold text-[#172033]">
                    Custom City / Town Name <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.customCity ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.customCity}</p>
                  ) : null}
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Postal Pincode / ZIP <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  inputMode={country === "India" ? "numeric" : "text"}
                  maxLength={country === "India" ? 6 : 12}
                  value={pincode}
                  onChange={(e) => {
                    const val =
                      country === "India"
                        ? e.target.value.replace(/\D/g, "").slice(0, 6)
                        : e.target.value.slice(0, 12);
                    setPincode(val);
                  }}
                  placeholder={country === "India" ? "6-digit pincode" : "Postal / ZIP code"}
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {country === "India" ? "Enter your valid 6-digit Indian PIN code." : "Enter your postal / ZIP code."}
                </p>
                {fieldErrors.pincode ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.pincode}</p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#172033]">
                  Street Address / Shop No / Landmark <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="Shop / Office No., Building, Landmark"
                  className={INPUT_CLASS}
                />
                {fieldErrors.streetAddress ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.streetAddress}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-3 border-t border-[#E8EAF0] pt-4">
              <div>
                <p className="text-xs font-semibold text-[#172033]">Map Location Coordinates</p>
                <p className="text-[11px] text-[#64748B]">
                  Pinning your venture on Google Maps helps local investors find your business.
                </p>
              </div>
              <ClinicMapPicker
                title="Select Venture Location on Map"
                emptyLabel="No venture location pinned yet."
                latitude={latitude}
                longitude={longitude}
                mapAddress={streetAddress}
                googleMapsUrl={googleMapsUrl}
                onSelect={(loc) => {
                  setLatitude(loc.latitude);
                  setLongitude(loc.longitude);
                  setGoogleMapsUrl(loc.googleMapsUrl);
                  if (!streetAddress.trim()) setStreetAddress(loc.mapAddress);
                }}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B]">Latitude</label>
                  <input
                    value={latitude !== null ? String(latitude) : ""}
                    readOnly
                    className={INPUT_CLASS}
                    placeholder="Auto-filled from map"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B]">Longitude</label>
                  <input
                    value={longitude !== null ? String(longitude) : ""}
                    readOnly
                    className={INPUT_CLASS}
                    placeholder="Auto-filled from map"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 5: FINANCIAL & DISBURSEMENT INFORMATION */}
        {step === 5 ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Investment / Capital Required (₹) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={capitalRequiredInr}
                  onChange={(e) => setCapitalRequiredInr(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="Minimum ₹1,000"
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Enter the total funding your business requires in INR (minimum ₹1,000).
                </p>
                {fieldErrors.capitalRequiredInr ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.capitalRequiredInr}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Expected Monthly Revenue (₹) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={expectedMonthlyRevenueInr}
                  onChange={(e) => setExpectedMonthlyRevenueInr(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="Minimum ₹100"
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Enter your estimated monthly business revenue in INR (minimum ₹100).
                </p>
                {fieldErrors.expectedMonthlyRevenueInr ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.expectedMonthlyRevenueInr}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4">
              <div>
                <h3 className="text-sm font-bold text-[#172033]">
                  Payout &amp; Settlement Account <span className="text-[#DC2626]">*</span>
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Enter either an active UPI ID or complete Bank Details to receive released funds.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  UPI ID (For Instant Direct Payouts)
                </label>
                <input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. founder@okaxis"
                  className={INPUT_CLASS}
                />
                {fieldErrors.upiId ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.upiId}</p>
                ) : null}
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E8EAF0]" />
                <span className="mx-3 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  OR BANK ACCOUNT
                </span>
                <div className="flex-grow border-t border-[#E8EAF0]" />
              </div>

              {savedAccountMasked ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
                  <span>
                    Saved Bank Account: <strong>{savedAccountMasked}</strong> (Encrypted at rest. Enter a new account number only if updating.)
                  </span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172033]">Bank Name</label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">-- Select Bank --</option>
                    {ENTREPRENEUR_BANKS.map((bank) => (
                      <option key={bank} value={bank}>
                        {bank}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.bankName ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.bankName}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033]">Account Holder Name</label>
                  <input
                    value={accountHolderName}
                    onChange={(e) => setAccountHolderName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.accountHolderName ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.accountHolderName}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033]">Account Number</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder={savedAccountMasked ? "Leave blank to keep existing" : "Enter account number"}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.accountNumber ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.accountNumber}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033]">Confirm Account Number</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={confirmAccountNumber}
                    onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="Re-enter account number"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.confirmAccountNumber ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.confirmAccountNumber}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033]">IFSC Code</label>
                  <input
                    maxLength={11}
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))}
                    placeholder="e.g. SBIN0001234"
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Enter the 11-character IFSC code of your bank branch (e.g. SBIN0001234).
                  </p>
                  {fieldErrors.ifscCode ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.ifscCode}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033]">Branch Name</label>
                  <input
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="Branch name"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.branchName ? (
                    <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.branchName}</p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 6: VERIFICATION DOCUMENTS & SHOWCASE */}
        {step === 6 ? (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Aadhaar Number <span className="text-[#DC2626]">*</span>
                </label>
                {savedAadhaarMasked ? (
                  <p className="mt-1 text-xs font-semibold text-[#16A36A]">
                    Saved Aadhaar: {savedAadhaarMasked} (Enter 12 digits only to replace)
                  </p>
                ) : null}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder={savedAadhaarMasked ? "Saved & encrypted" : "12-digit Aadhaar number"}
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Securely stored and verified by platform admin only.
                </p>
                {fieldErrors.aadhaarNumber ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.aadhaarNumber}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  PAN / Tax Credential
                </label>
                <input
                  value={panNumber}
                  onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                  placeholder="Optional (e.g. ABCDE1234F)"
                  maxLength={10}
                  className={INPUT_CLASS}
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Optional tax credential for corporate or larger fundings.
                </p>
                {fieldErrors.panNumber ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.panNumber}</p>
                ) : null}
              </div>
            </div>

            {/* Pitch Deck Upload */}
            <div className="rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#172033]">Pitch Deck Document</p>
                  <p className="text-[11px] text-[#64748B]">PDF / PPT / PPTX / Image · Maximum size: 50MB</p>
                </div>
                {pitchDeckFileId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPitchDeckFileId("");
                      setPitchDeckFileName("");
                      setPitchDeckMimeType("");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                ) : null}
              </div>

              {pitchDeckFileId ? (
                <div className="flex items-center gap-3 rounded-xl border border-[#E8EAF0] bg-white p-3">
                  <FileText className="h-5 w-5 shrink-0 text-[#E91E63]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#172033]">
                      {pitchDeckFileName || "Pitch Deck"}
                    </p>
                    <a
                      href={`/api/files/${pitchDeckFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-[#E91E63] hover:underline"
                    >
                      Open / Preview Document
                    </a>
                  </div>
                </div>
              ) : null}

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#fecdd3] bg-white px-4 py-2.5 text-xs font-semibold text-[#E91E63] hover:bg-[#FFF1F5]">
                <Upload className="h-4 w-4" />
                {uploadingKey === "pitchDeck"
                  ? "Uploading..."
                  : pitchDeckFileId
                    ? "Replace Pitch Deck"
                    : "Upload Pitch Deck"}
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingKey("pitchDeck");
                    try {
                      const uploaded = await uploadFile(file, "entrepreneur_pitch_deck", 50, [
                        "application/pdf",
                        "application/vnd.ms-powerpoint",
                        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                        "image/jpeg",
                        "image/png",
                        "image/webp",
                      ]);
                      setPitchDeckFileId(uploaded.id);
                      setPitchDeckFileName(uploaded.fileName);
                      setPitchDeckMimeType(uploaded.mimeType);
                      push("Pitch deck uploaded.", "ok");
                    } catch (err) {
                      push(err instanceof Error ? err.message : "Upload failed.", "err");
                    } finally {
                      setUploadingKey(null);
                    }
                  }}
                />
              </label>
            </div>

            {/* Showcase Gallery Photos */}
            <div className="rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#172033]">Showcase Gallery Photos</p>
                  <p className="text-[11px] text-[#64748B]">
                    Maximum 5 images · Max 10MB per image (JPG, PNG, WEBP)
                  </p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#E91E63] border border-[#fecdd3]">
                  {showcaseFileIds.length}/5
                </span>
              </div>

              {showcaseFileIds.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {showcaseFileIds.map((fileId, idx) => (
                    <div key={fileId} className="group relative overflow-hidden rounded-xl border border-[#E8EAF0] bg-white">
                      <img
                        src={`/api/files/${fileId}`}
                        alt={`Showcase photo ${idx + 1}`}
                        className="h-24 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setShowcaseFileIds((prev) => prev.filter((id) => id !== fileId))}
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-[#DC2626] shadow-xs hover:bg-white"
                        aria-label="Remove showcase photo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {showcaseFileIds.length < 5 ? (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#fecdd3] bg-white px-4 py-2.5 text-xs font-semibold text-[#E91E63] hover:bg-[#FFF1F5]">
                  <Upload className="h-4 w-4" />
                  {uploadingKey === "showcase" ? "Uploading..." : "Add Showcase Photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (showcaseFileIds.length >= 5) return;
                      setUploadingKey("showcase");
                      try {
                        const uploaded = await uploadFile(file, "entrepreneur_showcase", 10, [
                          "image/jpeg",
                          "image/png",
                          "image/webp",
                        ]);
                        setShowcaseFileIds((prev) => [...prev, uploaded.id].slice(0, 5));
                        push("Showcase photo added.", "ok");
                      } catch (err) {
                        push(err instanceof Error ? err.message : "Upload failed.", "err");
                      } finally {
                        setUploadingKey(null);
                      }
                    }}
                  />
                </label>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* STEP 7: PROFILE COMPLETION REVIEW */}
        {step === 7 ? (
          <EntrepreneurReviewSection
            portraitFileId={portraitFileId}
            fullName={fullName}
            dob={dob}
            designation={designation}
            businessName={businessName}
            category={category}
            experienceYears={experienceYears}
            description={description}
            email={email}
            phone={phone}
            whatsapp={whatsapp}
            country={country}
            state={state}
            city={city}
            customCity={customCity}
            pincode={pincode}
            streetAddress={streetAddress}
            latitude={latitude}
            longitude={longitude}
            googleMapsUrl={googleMapsUrl}
            capitalRequiredInr={capitalRequiredInr}
            expectedMonthlyRevenueInr={expectedMonthlyRevenueInr}
            upiId={upiId}
            bankName={bankName}
            accountHolderName={accountHolderName}
            savedAccountMasked={savedAccountMasked}
            accountNumber={accountNumber}
            ifscCode={ifscCode}
            branchName={branchName}
            savedAadhaarMasked={savedAadhaarMasked}
            aadhaarNumber={aadhaarNumber}
            panNumber={panNumber}
            pitchDeckFileId={pitchDeckFileId}
            pitchDeckFileName={pitchDeckFileName}
            showcaseFileIds={showcaseFileIds}
            verificationStatus={verification.status}
            assessment={assessment}
            isPendingReview={isPendingReview}
            onNavigateStep={(targetStep) => {
              setStepError(null);
              setFieldErrors({});
              setStep(targetStep);
            }}
          />
        ) : null}

        {/* Wizard Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAF0] pt-5">
          <button
            type="button"
            disabled={step === 1 || saving}
            onClick={() => {
              setStepError(null);
              setFieldErrors({});
              setStep((s) => Math.max(1, s - 1));
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!isPendingReview ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveDraft(step, false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
              >
                <Save className="h-4 w-4 text-[#64748B]" /> Save Draft
              </button>
            ) : null}

            {step < 7 ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleNext}
                className="inline-flex items-center gap-1 rounded-full bg-[#E91E63] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d81b60]"
              >
                {step === 6 ? "Review Profile" : "Next"} <ChevronRight className="h-4 w-4" />
              </button>
            ) : !isPendingReview ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d81b60]"
              >
                <Send className="h-4 w-4" />
                {isEditApprovedMode ? "Submit Changes for Re-Verification" : "Submit for Verification"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      </div>

      {/* Submit Confirmation Popup */}
      {showSubmitConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Submit Profile for Verification?</h2>
            <p className="text-xs leading-relaxed text-[#64748B]">
              Please review your information carefully. Your entrepreneur profile will be sent to the admin team for verification.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowSubmitConfirm(false)}
                className="rounded-xl border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSubmitForVerification}
                className="rounded-xl bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d81b60] disabled:opacity-60"
              >
                {saving ? "Submitting..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Post-Submission Success Popup */}
      {showSubmittedSuccess ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-[#16A36A]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#172033]">Profile Submitted Successfully!</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your profile status is now Pending Verification. You will be notified once the admin team reviews your submission.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSubmittedSuccess(false);
                setShowSubmittedSummary(true);
                router.refresh();
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#E91E63] px-5 text-xs font-semibold text-white hover:bg-[#d81b60]"
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
