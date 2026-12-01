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
  Pencil,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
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
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#F59E0B] shadow-2xs">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 border border-amber-200">
                  Pending Admin Verification
                </span>
                <h1 className="mt-2 text-xl font-bold text-[#172033]">Profile Submitted Successfully</h1>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  Your entrepreneur profile has been submitted and is currently under review by the Fight D Fear admin team.
                  Proposal creation and investor discovery will unlock automatically once approved.
                </p>
                {verification.submittedAt ? (
                  <p className="mt-2 text-xs font-semibold text-amber-800">
                    Submitted on: {formatWhen(verification.submittedAt)}
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep(7);
                setShowSubmittedSummary(false);
              }}
              className="shrink-0 rounded-full bg-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
            >
              View Submitted Profile
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentStepTitle = step <= 6 ? WIZARD_STEPS[step - 1].title : "Review Your Entrepreneur Profile";

  return (
    <div className="space-y-5">
      {/* Header & Progress Bar */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#172033] sm:text-2xl">
              {isEditApprovedMode ? "Edit Entrepreneur Profile" : "Complete Your Entrepreneur Profile"}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B] sm:text-sm">
              Complete all 6 sections so our admin team can verify your identity, venture, and payout details.
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <span className="text-xs font-semibold text-[#64748B]">Overall Completion</span>
            <p className="text-lg font-bold text-[#E91E63]">
              {assessment.percentage}% ({assessment.completedSections.length}/6)
            </p>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F43F5E] to-[#E91E63] transition-all duration-300"
            style={{ width: `${assessment.percentage}%` }}
          />
        </div>

        {/* 6-step navigation indicator */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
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
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  active
                    ? "border-[#E91E63] bg-[#FFF1F5] font-semibold text-[#E91E63]"
                    : completed
                      ? "border-emerald-200 bg-emerald-50/70 font-medium text-[#172033]"
                      : "border-[#E8EAF0] bg-white font-medium text-[#64748B] hover:bg-[#F8FAFC]"
                }`}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    active
                      ? "bg-[#E91E63] text-white"
                      : completed
                        ? "bg-[#16A36A] text-white"
                        : "bg-slate-100 text-[#64748B]"
                  }`}
                >
                  {completed ? "✓" : s.num}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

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
                  onChange={(e) => setFullName(e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="Enter full name"
                />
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
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={INPUT_CLASS}
                />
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
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Aarohi Artisanal Crafts"
                className={INPUT_CLASS}
              />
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
                  {description.trim().length} characters
                </span>
              </div>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your product/service, market opportunity, and vision..."
                className="mt-1.5 w-full rounded-xl border border-[#E8EAF0] bg-white p-3.5 text-sm text-[#172033] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Investors review this description before participating in funding.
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
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                placeholder="0 - 60"
                className={INPUT_CLASS}
              />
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
              <label className="block text-xs font-semibold text-[#172033]">
                Official / Account Email <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={INPUT_CLASS}
              />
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className={INPUT_CLASS}
              />
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.phone}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033]">
                WhatsApp Helpline / Communication Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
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
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder={country === "India" ? "6-digit pincode" : "Postal / ZIP code"}
                  className={INPUT_CLASS}
                />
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
                  type="number"
                  min={1000}
                  value={capitalRequiredInr}
                  onChange={(e) => setCapitalRequiredInr(e.target.value)}
                  placeholder="Minimum ₹1,000"
                  className={INPUT_CLASS}
                />
                {fieldErrors.capitalRequiredInr ? (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{fieldErrors.capitalRequiredInr}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033]">
                  Expected Monthly Revenue (₹) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="number"
                  min={100}
                  value={expectedMonthlyRevenueInr}
                  onChange={(e) => setExpectedMonthlyRevenueInr(e.target.value)}
                  placeholder="Minimum ₹100"
                  className={INPUT_CLASS}
                />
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
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className={INPUT_CLASS}
                  />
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
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#16A36A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {assessment.percentage === 100
                  ? "100% – All Required Sections Completed."
                  : `${assessment.percentage}% Completed. Review your details below.`}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <ReviewCard
                title="1. Personal Information"
                onEdit={isPendingReview ? undefined : () => setStep(1)}
                rows={[
                  ["Full Name", fullName || "—"],
                  ["Date of Birth", dob || "—"],
                  ["Designation", designation || "—"],
                  ["Gender", "Female"],
                ]}
              />
              <ReviewCard
                title="2. Business Information"
                onEdit={isPendingReview ? undefined : () => setStep(2)}
                rows={[
                  ["Business Name", businessName || "—"],
                  ["Category", category || "—"],
                  ["Experience", experienceYears !== "" ? `${experienceYears} years` : "—"],
                  ["Description", description || "—"],
                ]}
              />
              <ReviewCard
                title="3. Contact Information"
                onEdit={isPendingReview ? undefined : () => setStep(3)}
                rows={[
                  ["Official Email", email || "—"],
                  ["Primary Mobile", phone || "—"],
                  ["WhatsApp", whatsapp || "—"],
                ]}
              />
              <ReviewCard
                title="4. Business Location"
                onEdit={isPendingReview ? undefined : () => setStep(4)}
                rows={[
                  ["Country", country || "—"],
                  ["State / UT", state || "—"],
                  ["City / District", (city === "Other" ? customCity : city) || "—"],
                  ["Pincode", pincode || "—"],
                  ["Street Address", streetAddress || "—"],
                  ["Coordinates", latitude !== null && longitude !== null ? `${latitude}, ${longitude}` : "—"],
                ]}
              />
              <ReviewCard
                title="5. Financial & Disbursement Information"
                onEdit={isPendingReview ? undefined : () => setStep(5)}
                rows={[
                  ["Capital Required", capitalRequiredInr ? `₹${capitalRequiredInr}` : "—"],
                  ["Expected Monthly Revenue", expectedMonthlyRevenueInr ? `₹${expectedMonthlyRevenueInr}` : "—"],
                  ["UPI ID", upiId || "—"],
                  ["Bank Name", bankName || "—"],
                  ["Account Number", savedAccountMasked || (accountNumber ? "Entered (will be encrypted)" : "—")],
                  ["IFSC / Branch", ifscCode ? `${ifscCode} · ${branchName}` : "—"],
                ]}
              />
              <ReviewCard
                title="6. Verification Documents & Showcase"
                onEdit={isPendingReview ? undefined : () => setStep(6)}
                rows={[
                  ["Aadhaar Number", savedAadhaarMasked || (aadhaarNumber ? "Entered (will be encrypted)" : "—")],
                  ["PAN / Tax Credential", panNumber || "—"],
                  ["Pitch Deck", pitchDeckFileName || (pitchDeckFileId ? "Uploaded" : "—")],
                  ["Showcase Gallery", `${showcaseFileIds.length}/5 photos`],
                ]}
              />
            </div>
          </div>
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

function ReviewCard({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: Array<[string, string]>;
  onEdit?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-[#E8EAF0] pb-2">
        <h3 className="text-xs font-bold text-[#172033]">{title}</h3>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#E91E63] hover:underline"
          >
            <Pencil className="h-3 w-3" /> Edit
          </button>
        ) : null}
      </div>
      <dl className="space-y-1.5 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3">
            <dt className="text-[#64748B] shrink-0">{label}</dt>
            <dd className="text-right font-medium text-[#172033] break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
