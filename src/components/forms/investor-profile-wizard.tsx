"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  MapPin,
  Pencil,
  Phone,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { InvestorVerificationStatusView } from "@/components/investor/investor-verification-status-view";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import { ENTREPRENEUR_INDIAN_STATES } from "@/lib/entrepreneur-profile";
import {
  COMMUNICATION_METHODS,
  INVESTMENT_APPROACHES,
  INVESTOR_BUSINESS_CATEGORIES,
  INVESTOR_BUSINESS_STAGES,
  INVESTOR_COUNTRIES,
  INVESTOR_TYPES,
  isOrganizationRequiredType,
} from "@/lib/investor-profile";
import { getDistricts } from "@/lib/locations";

type WorkspaceData = {
  user: { id: string; name: string; email: string; phone: string | null };
  profile: ReturnType<typeof import("@/lib/investor-profile").sanitizeInvestorProfileForClient>;
  assessment: ReturnType<typeof import("@/lib/investor-profile").assessInvestorProfile>;
  verification: {
    id: string | null;
    status: string;
    reviewNote: string | null;
    submittedAt: string | Date | null;
    reviewedAt: string | Date | null;
  };
};

const WIZARD_STEPS = [
  { step: 1, title: "Personal Information", icon: UserRound, required: true },
  { step: 2, title: "Organization & Background", icon: Building2, required: true },
  { step: 3, title: "Contact Information", icon: Phone, required: true },
  { step: 4, title: "Location Details", icon: MapPin, required: true },
  { step: 5, title: "Investment Preferences", icon: SlidersHorizontal, required: true },
  { step: 6, title: "Verification Documents", icon: FileText, required: true },
  { step: 7, title: "Review & Submit", icon: ShieldCheck, required: false },
] as const;

const INPUT_CLASS =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15 disabled:bg-slate-50 disabled:text-slate-400";

const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15";

export function InvestorProfileWizard({ initial }: { initial: WorkspaceData }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [workspace, setWorkspace] = useState(initial);
  const [showStatusSummary, setShowStatusSummary] = useState(
    initial.verification.status === "PENDING_REVIEW",
  );
  const [step, setStep] = useState<number>(Math.min(7, Math.max(1, initial.profile.currentStep || 1)));
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ fileId: string; title: string } | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);

  const [personal, setPersonal] = useState(initial.profile.personal);
  const [organization, setOrganization] = useState(initial.profile.organization);
  const [contact, setContact] = useState(initial.profile.contact);
  const [location, setLocation] = useState(initial.profile.location);
  const [preferences, setPreferences] = useState(initial.profile.preferences);
  const [documents, setDocuments] = useState({
    taxIdNumber: "",
    identityProofFileId: initial.profile.documents.identityProofFileId,
    companyRegistrationFileId: initial.profile.documents.companyRegistrationFileId,
    supportingDocFileIds: initial.profile.documents.supportingDocFileIds || [],
  });
  const [locationInput, setLocationInput] = useState("");

  const isIndia = location.country === "India";
  const cityOptions = isIndia && location.state ? [...getDistricts("India", location.state), "Other"] : [];

  async function uploadFile(file: File, kind: string, purpose = "verification"): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("purpose", purpose);
    formData.append("kind", kind);
    formData.append("visibility", "PRIVATE");
    const res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "x-fdf-requested-with": "fdf" },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok || data.success === false) throw new Error(data.error || "File upload failed.");
    return (data.data?.id ?? data.id) as string;
  }

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "portrait" | "identity" | "companyReg" | "supporting",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    setStepError(null);
    try {
      const purpose = field === "portrait" ? "entrepreneur_logo" : "verification";
      const fileId = await uploadFile(file, `INVESTOR_${field.toUpperCase()}`, purpose);
      if (field === "portrait") {
        setPersonal((p) => ({ ...p, portraitFileId: fileId }));
        setFieldErrors((prev) => ({ ...prev, portraitFileId: "" }));
      }
      if (field === "identity") {
        setDocuments((d) => ({ ...d, identityProofFileId: fileId }));
        setFieldErrors((prev) => ({ ...prev, identityProofFileId: "" }));
      }
      if (field === "companyReg") {
        setDocuments((d) => ({ ...d, companyRegistrationFileId: fileId }));
        setFieldErrors((prev) => ({ ...prev, companyRegistrationFileId: "" }));
      }
      if (field === "supporting") {
        setDocuments((d) => ({
          ...d,
          supportingDocFileIds: [...d.supportingDocFileIds, fileId].slice(0, 5),
        }));
      }
      push("File uploaded securely.", "ok");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Upload failed.";
      setStepError(msg);
      push(msg, "err");
    } finally {
      setUploadingField(null);
      e.target.value = "";
    }
  }

  function validateStep(targetStep: number): { error: string | null; fields: Record<string, string> } {
    const fields: Record<string, string> = {};
    if (targetStep === 1) {
      if (!personal.portraitFileId) fields.portraitFileId = "Profile photograph is required.";
      if (personal.fullName.trim().length < 2) fields.fullName = "Full name is required (min 2 characters).";
      if (!personal.dob) {
        fields.dob = "Date of birth is required.";
      } else {
        const d = new Date(personal.dob);
        const now = new Date();
        const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
        if (Number.isNaN(d.getTime()) || d > now || age < 18) {
          fields.dob = "Enter a valid past date of birth (must be at least 18 years old).";
        }
      }
      if (!personal.gender) fields.gender = "Select your gender.";
      if (personal.designation.trim().length < 2) fields.designation = "Professional designation is required.";
    } else if (targetStep === 2) {
      if (!organization.investorType) fields.investorType = "Select an Investor type.";
      if (isOrganizationRequiredType(organization.investorType) && organization.organizationName.trim().length < 2) {
        fields.organizationName = "Organization / Company name is required for the selected type.";
      }
      if (organization.website && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(organization.website.trim())) {
        fields.website = "Enter a valid URL starting with http:// or https://.";
      }
      if (organization.introduction.trim().length < 10) {
        fields.introduction = "Investor introduction must be at least 10 characters.";
      }
    } else if (targetStep === 3) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.officialEmail.trim())) {
        fields.officialEmail = "Enter a valid email address.";
      }
      const digits = contact.primaryMobile.replace(/\D/g, "");
      if (isIndia ? digits.length !== 10 && digits.length !== 12 : digits.length < 7) {
        fields.primaryMobile = isIndia
          ? "Enter a valid 10-digit Indian mobile number."
          : "Enter a valid mobile number.";
      }
      if (!contact.preferredCommunication) fields.preferredCommunication = "Select preferred communication.";
    } else if (targetStep === 4) {
      if (!location.country) fields.country = "Select a country.";
      if (!location.state.trim()) fields.state = "State / Province is required.";
      if (!location.city.trim()) fields.city = "City / District is required.";
      if (isIndia) {
        if (!/^\d{6}$/.test(location.pincode.trim())) {
          fields.pincode = "Indian postal PIN code must be exactly 6 digits.";
        }
      } else if (location.pincode.trim().length < 3) {
        fields.pincode = "Postal PIN / ZIP code is required.";
      }
      if (location.streetAddress.trim().length < 3) fields.streetAddress = "Street address is required.";
    } else if (targetStep === 5) {
      if (!preferences.minInvestmentInr || preferences.minInvestmentInr < 1000) {
        fields.minInvestmentInr = "Minimum investment must be at least ₹1,000.";
      }
      if (
        !preferences.maxInvestmentInr ||
        preferences.maxInvestmentInr < (preferences.minInvestmentInr || 0)
      ) {
        fields.maxInvestmentInr = "Maximum investment must be greater than or equal to minimum.";
      }
      if (preferences.preferredCategories.length === 0) {
        fields.preferredCategories = "Select at least one preferred business category.";
      }
      if (preferences.preferredLocations.length === 0) {
        fields.preferredLocations = "Add at least one preferred geographical location.";
      }
      if (preferences.preferredStages.length === 0) {
        fields.preferredStages = "Select at least one preferred business stage.";
      }
      if (preferences.investmentExperienceYears === null || preferences.investmentExperienceYears < 0) {
        fields.investmentExperienceYears = "Investment experience cannot be negative.";
      }
    } else if (targetStep === 6) {
      if (!documents.taxIdNumber.trim() && !workspace.profile.documents.hasTaxId) {
        fields.taxIdNumber = "PAN / Tax identification number is required.";
      }
      if (!documents.identityProofFileId) {
        fields.identityProofFileId = "Government-issued identity proof document is required.";
      }
      if (
        ["Venture Capital Firm", "Investment Company"].includes(organization.investorType) &&
        !documents.companyRegistrationFileId
      ) {
        fields.companyRegistrationFileId = "Company registration proof is required for firms/companies.";
      }
    }
    const firstMsg = Object.values(fields)[0] || null;
    return { error: firstMsg, fields };
  }

  async function saveDraft(targetStep = step, silent = false) {
    setSaving(true);
    setStepError(null);
    try {
      const res = await api<WorkspaceData>("/api/investor/profile/draft", {
        method: "POST",
        body: JSON.stringify({
          currentStep: targetStep,
          personal,
          organization,
          contact,
          location,
          preferences,
          documents,
        }),
      });
      setWorkspace(res);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("investor:profile-updated", {
            detail: {
              completionPercentage: res.assessment?.percentage,
              verificationStatus: res.verification?.status,
              name: res.profile?.personal?.fullName || res.user?.name,
              avatarUrl: res.profile?.personal?.portraitFileId ? `/api/files/${res.profile.personal.portraitFileId}` : null,
            },
          }),
        );
      }
      setLastSavedLabel("Draft saved");
      if (!silent) push("Draft saved successfully.", "ok");
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not save draft.";
      setStepError(msg);
      push(msg, "err");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndContinue() {
    const { error, fields } = validateStep(step);
    if (error) {
      setFieldErrors(fields);
      setStepError(error);
      return;
    }
    setFieldErrors({});
    setStepError(null);
    const nextStep = Math.min(7, step + 1);
    const ok = await saveDraft(nextStep, true);
    if (!ok) return;
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmitProfile() {
    if (submitting) return;
    for (let s = 1; s <= 6; s++) {
      const { error, fields } = validateStep(s);
      if (error) {
        setStep(s);
        setFieldErrors(fields);
        setStepError(error);
        setShowSubmitConfirm(false);
        return;
      }
    }
    setSubmitting(true);
    setStepError(null);
    try {
      const savedOk = await saveDraft(7, true);
      if (!savedOk) {
        setSubmitting(false);
        setShowSubmitConfirm(false);
        return;
      }
      const res = await api<{ verification?: WorkspaceData["verification"] }>("/api/investor/profile/submit", {
        method: "POST",
      });
      setShowSubmitConfirm(false);
      if (res?.verification) {
        setWorkspace((prev) => ({ ...prev, verification: res.verification! }));
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("investor:profile-updated", {
              detail: {
                verificationStatus: res.verification.status,
              },
            }),
          );
        }
      }
      setShowStatusSummary(true);
      push("Investor profile submitted for Admin verification!", "ok");
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not submit profile.";
      setStepError(msg);
      push(msg, "err");
      setShowSubmitConfirm(false);
    } finally {
      setSubmitting(false);
    }
  }

  if (showStatusSummary) {
    const docsCount = [
      documents.identityProofFileId,
      documents.companyRegistrationFileId,
      ...documents.supportingDocFileIds,
    ].filter(Boolean).length;
    const locSummary = [location.city, location.state, location.country].filter(Boolean).join(", ");
    return (
      <InvestorVerificationStatusView
        portraitFileId={personal.portraitFileId}
        fullName={personal.fullName || workspace.user.name}
        designation={personal.designation}
        investorType={organization.investorType}
        organizationName={organization.organizationName}
        locationSummary={locSummary}
        completionPercentage={workspace.assessment.percentage}
        documentsCount={docsCount}
        verificationStatus={workspace.verification.status}
        submittedAt={workspace.verification.submittedAt}
        onViewSubmittedProfile={() => {
          setShowStatusSummary(false);
          setStep(7);
        }}
      />
    );
  }

  const currentStepMeta = WIZARD_STEPS[step - 1] || WIZARD_STEPS[0];
  const initials = (personal.fullName || workspace.user.name || "I").slice(0, 2).toUpperCase();
  const isRejectedOrChanges =
    workspace.verification.status === "REJECTED" || workspace.verification.status === "CHANGES_REQUESTED";
  const isApproved = workspace.verification.status === "APPROVED";

  return (
    <div className="space-y-6">
      {/* 1. Compact Onboarding Header + Subtle Rose-to-White Summary */}
      <section className="rounded-2xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2]/70 via-white to-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
              Complete Your Professional Profile
            </h1>
            <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
              Complete your Investor profile and submit it for administrative verification to access approved business opportunities.
            </p>
          </div>
          {lastSavedLabel ? (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? "Saving..." : lastSavedLabel}
            </span>
          ) : null}
        </div>

        {/* Welcome Summary Row */}
        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            {personal.portraitFileId ? (
              <img
                src={`/api/files/${personal.portraitFileId}`}
                alt={personal.fullName || workspace.user.name}
                className="h-12 w-12 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
              />
            ) : (
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-sm font-bold text-[#F43F5E]">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-bold text-[#0F172A]">
                  {personal.fullName || workspace.user.name}
                </p>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    isApproved
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : isRejectedOrChanges
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                  }`}
                >
                  {workspace.verification.status.replaceAll("_", " ")}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Current Section: <strong className="text-[#0F172A]">{currentStepMeta.title}</strong> ·{" "}
                {workspace.assessment.completedCount} of {workspace.assessment.totalSteps} required sections completed
              </p>
            </div>
          </div>

          <div className="shrink-0 sm:min-w-[210px]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#334155]">
              <span>Completion</span>
              <span className="font-bold text-[#F43F5E]">{workspace.assessment.percentage}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#F43F5E] transition-all duration-300"
                style={{ width: `${workspace.assessment.percentage}%` }}
              />
            </div>
          </div>
        </div>

        {isRejectedOrChanges && workspace.verification.reviewNote ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                {workspace.verification.status === "REJECTED" ? "Application Rejected" : "Changes Requested by Admin"}
              </p>
              <p className="mt-0.5">{workspace.verification.reviewNote}</p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Mobile Compact Step Navigator */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs font-bold text-[#0F172A] shadow-2xs"
        >
          <span>
            Stage {step} of 7: {currentStepMeta.title}
          </span>
          <ChevronDown className={`h-4 w-4 text-[#64748B] transition-transform ${mobileNavOpen ? "rotate-180" : ""}`} />
        </button>
        {mobileNavOpen ? (
          <div className="mt-2 space-y-1 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-sm">
            {WIZARD_STEPS.map((s) => {
              const Icon = s.icon;
              const isDone = s.step <= 6 && workspace.assessment.steps[s.step - 1]?.complete;
              const isCurrent = step === s.step;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => {
                    setStep(s.step);
                    setMobileNavOpen(false);
                    setStepError(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                    isCurrent ? "bg-[#FFF1F2] text-[#E11D48]" : "text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {s.step}. {s.title}
                  </span>
                  {isDone ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* 2. Two-Column Onboarding Workspace (Sticky Checklist Left + Form Right) */}
      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Sticky Vertical Profile Checklist */}
        <aside className="hidden lg:block lg:sticky lg:top-20">
          <div className="max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-1.5">
            <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              6 Required Sections + Review
            </p>
            {WIZARD_STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.step;
              const isDone = s.step <= 6 && workspace.assessment.steps[s.step - 1]?.complete;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => {
                    setStep(s.step);
                    setStepError(null);
                    setFieldErrors({});
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                    isCurrent
                      ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                      : "border-transparent text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${
                        isCurrent
                          ? "bg-[#F43F5E] text-white"
                          : isDone
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-slate-100 text-[#64748B]"
                      }`}
                    >
                      {isDone && !isCurrent ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        {s.step}. {s.title}
                      </p>
                      <p className="text-[10px] text-[#64748B]">
                        {s.step === 7
                          ? "Final submission"
                          : isDone
                            ? "Completed"
                            : isCurrent
                              ? "In progress"
                              : "Incomplete"}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Form Container */}
        <div className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 space-y-5">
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
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <UserRound className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">1. Personal Information</h2>
                  <p className="text-xs text-[#64748B]">
                    Provide your personal identity details and professional photograph.
                  </p>
                </div>
              </div>

              {/* Premium Profile Photo Upload */}
              <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white grid place-items-center">
                  {personal.portraitFileId ? (
                    <img
                      src={`/api/files/${personal.portraitFileId}`}
                      alt="Profile photograph"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-bold text-[#F43F5E]">{initials}</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">
                      Profile Photograph <span className="text-[#F43F5E]">*</span>
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      JPG, PNG or WEBP up to 10 MB. Displayed on your verified Investor profile.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] transition">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {uploadingField === "portrait"
                          ? "Uploading..."
                          : personal.portraitFileId
                            ? "Change Photo"
                            : "Upload Photo"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingField === "portrait"}
                        onChange={(e) => handleFileUpload(e, "portrait")}
                      />
                    </label>
                    {personal.portraitFileId ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({ fileId: personal.portraitFileId, title: "Profile Photograph" })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setPersonal((p) => ({ ...p, portraitFileId: "" }))}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </>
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
                    maxLength={100}
                    value={personal.fullName}
                    onChange={(e) => setPersonal({ ...personal, fullName: e.target.value })}
                    placeholder="Enter your full name"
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
                    value={personal.dob}
                    onChange={(e) => setPersonal({ ...personal, dob: e.target.value })}
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.dob ? <p className="mt-1 text-xs text-red-600">{fieldErrors.dob}</p> : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Gender <span className="text-[#F43F5E]">*</span>
                  </label>
                  <select
                    value={personal.gender}
                    onChange={(e) => setPersonal({ ...personal, gender: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                  {fieldErrors.gender ? <p className="mt-1 text-xs text-red-600">{fieldErrors.gender}</p> : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Professional Designation <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={personal.designation}
                    onChange={(e) => setPersonal({ ...personal, designation: e.target.value })}
                    placeholder="e.g. Managing Partner, Angel Investor"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.designation ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.designation}</p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 2 — ORGANIZATION & PROFESSIONAL BACKGROUND */}
          {step === 2 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">2. Organization &amp; Professional Background</h2>
                  <p className="text-xs text-[#64748B]">
                    Share your Investor profile type and background. Individual Investors do not need an organization name.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Investor Type <span className="text-[#F43F5E]">*</span>
                  </label>
                  <select
                    value={organization.investorType}
                    onChange={(e) => setOrganization({ ...organization, investorType: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select investor type</option>
                    {INVESTOR_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.investorType ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.investorType}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Organization / Fund Name{" "}
                    {isOrganizationRequiredType(organization.investorType) ? (
                      <span className="text-[#F43F5E]">*</span>
                    ) : (
                      <span className="text-[#94A3B8]">(Optional)</span>
                    )}
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={organization.organizationName}
                    onChange={(e) => setOrganization({ ...organization, organizationName: e.target.value })}
                    placeholder="Firm, syndicate, or company name"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.organizationName ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.organizationName}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Registration / CIN / SEBI Number <span className="text-[#94A3B8]">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={organization.registrationNumber}
                    onChange={(e) => setOrganization({ ...organization, registrationNumber: e.target.value })}
                    placeholder="If applicable"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Website / LinkedIn URL <span className="text-[#94A3B8]">(Optional)</span>
                  </label>
                  <input
                    type="url"
                    value={organization.website}
                    onChange={(e) => setOrganization({ ...organization, website: e.target.value })}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.website ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.website}</p>
                  ) : null}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  Investor Introduction &amp; Background <span className="text-[#F43F5E]">*</span>
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={organization.introduction}
                  onChange={(e) => setOrganization({ ...organization, introduction: e.target.value })}
                  placeholder="Describe your investment background, focus areas, and mentoring interest..."
                  className={TEXTAREA_CLASS}
                />
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>
                    {fieldErrors.introduction ? (
                      <span className="text-red-600">{fieldErrors.introduction}</span>
                    ) : (
                      "Minimum 10 characters."
                    )}
                  </span>
                  <span>{organization.introduction.length}/2000</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 3 — CONTACT INFORMATION */}
          {step === 3 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">3. Contact Information</h2>
                  <p className="text-xs text-[#64748B]">
                    Your contact information remains strictly private and is used only by Fight D Fear administrators.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Official Email Address <span className="text-[#F43F5E]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={contact.officialEmail}
                      onChange={(e) => setContact({ ...contact, officialEmail: e.target.value })}
                      className={`${INPUT_CLASS} pr-24`}
                    />
                    <span className="absolute right-2.5 top-[calc(50%+3px)] -translate-y-1/2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </span>
                  </div>
                  {fieldErrors.officialEmail ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.officialEmail}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Primary Mobile Number <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={isIndia ? 13 : 16}
                    value={contact.primaryMobile}
                    onChange={(e) => setContact({ ...contact, primaryMobile: e.target.value })}
                    placeholder="10-digit mobile number"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.primaryMobile ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.primaryMobile}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    WhatsApp Number <span className="text-[#94A3B8]">(Optional)</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={16}
                    value={contact.whatsappNumber}
                    onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })}
                    placeholder="Optional WhatsApp number"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Preferred Communication <span className="text-[#F43F5E]">*</span>
                  </label>
                  <select
                    value={contact.preferredCommunication}
                    onChange={(e) => setContact({ ...contact, preferredCommunication: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {COMMUNICATION_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 4 — LOCATION DETAILS */}
          {step === 4 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">4. Location Details</h2>
                  <p className="text-xs text-[#64748B]">
                    Provide your primary operating address for regional verification.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Country <span className="text-[#F43F5E]">*</span>
                  </label>
                  <select
                    value={location.country}
                    onChange={(e) => setLocation({ ...location, country: e.target.value, state: "", city: "" })}
                    className={INPUT_CLASS}
                  >
                    {INVESTOR_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    State / Province <span className="text-[#F43F5E]">*</span>
                  </label>
                  {isIndia ? (
                    <SearchableSelect
                      options={ENTREPRENEUR_INDIAN_STATES.map((s) => ({ value: s, label: s }))}
                      value={location.state}
                      onChange={(val) => setLocation({ ...location, state: val, city: "" })}
                      placeholder="Select state or UT"
                    />
                  ) : (
                    <input
                      type="text"
                      value={location.state}
                      onChange={(e) => setLocation({ ...location, state: e.target.value })}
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
                  {isIndia && cityOptions.length > 0 ? (
                    <SearchableSelect
                      options={cityOptions.map((c) => ({ value: c, label: c }))}
                      value={location.city}
                      onChange={(val) => setLocation({ ...location, city: val })}
                      placeholder="Select city or district"
                    />
                  ) : (
                    <input
                      type="text"
                      value={location.city}
                      onChange={(e) => setLocation({ ...location, city: e.target.value })}
                      placeholder="City or district"
                      className={INPUT_CLASS}
                    />
                  )}
                  {fieldErrors.city ? <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p> : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Postal PIN / ZIP Code <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode={isIndia ? "numeric" : "text"}
                    maxLength={isIndia ? 6 : 16}
                    value={location.pincode}
                    onChange={(e) =>
                      setLocation({
                        ...location,
                        pincode: isIndia ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value,
                      })
                    }
                    placeholder={isIndia ? "6-digit PIN code" : "Postal / ZIP code"}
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
                  maxLength={300}
                  value={location.streetAddress}
                  onChange={(e) => setLocation({ ...location, streetAddress: e.target.value })}
                  placeholder="Office or residential street address"
                  className={TEXTAREA_CLASS}
                />
                {fieldErrors.streetAddress ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.streetAddress}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STEP 5 — INVESTMENT PREFERENCES */}
          {step === 5 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">5. Investment Preferences</h2>
                  <p className="text-xs text-[#64748B]">
                    Help organize relevant Entrepreneur proposals. Preferences do not authorize financial transactions.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Minimum Investment Range (₹) <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1000}
                    value={preferences.minInvestmentInr ?? ""}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        minInvestmentInr: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                      })
                    }
                    placeholder="e.g. 50000"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.minInvestmentInr ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.minInvestmentInr}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Maximum Investment Range (₹) <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="number"
                    min={1000}
                    value={preferences.maxInvestmentInr ?? ""}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        maxInvestmentInr: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                      })
                    }
                    placeholder="e.g. 1000000"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.maxInvestmentInr ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.maxInvestmentInr}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Investment Experience (Years) <span className="text-[#F43F5E]">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={preferences.investmentExperienceYears ?? ""}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        investmentExperienceYears:
                          e.target.value === "" ? null : Math.max(0, Math.min(60, Number(e.target.value))),
                      })
                    }
                    placeholder="e.g. 5"
                    className={INPUT_CLASS}
                  />
                  {fieldErrors.investmentExperienceYears ? (
                    <p className="mt-1 text-xs text-red-600">{fieldErrors.investmentExperienceYears}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Preferred Funding Approach <span className="text-[#F43F5E]">*</span>
                  </label>
                  <select
                    value={preferences.investmentApproach}
                    onChange={(e) => setPreferences({ ...preferences, investmentApproach: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    {INVESTMENT_APPROACHES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Preferred Business Categories */}
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  Preferred Business Categories <span className="text-[#F43F5E]">*</span>
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INVESTOR_BUSINESS_CATEGORIES.map((cat) => {
                    const active = preferences.preferredCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setPreferences({
                            ...preferences,
                            preferredCategories: active
                              ? preferences.preferredCategories.filter((c) => c !== cat)
                              : [...preferences.preferredCategories, cat],
                          })
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                            : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.preferredCategories ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.preferredCategories}</p>
                ) : null}
              </div>

              {/* Preferred Business Stages */}
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  Preferred Business Stages <span className="text-[#F43F5E]">*</span>
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {INVESTOR_BUSINESS_STAGES.map((stg) => {
                    const active = preferences.preferredStages.includes(stg);
                    return (
                      <button
                        key={stg}
                        type="button"
                        onClick={() =>
                          setPreferences({
                            ...preferences,
                            preferredStages: active
                              ? preferences.preferredStages.filter((s) => s !== stg)
                              : [...preferences.preferredStages, stg],
                          })
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                            : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        {stg}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.preferredStages ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.preferredStages}</p>
                ) : null}
              </div>

              {/* Preferred Geographical Regions */}
              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  Preferred Geographical Regions <span className="text-[#F43F5E]">*</span>
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = locationInput.trim();
                        if (val.length >= 2 && !preferences.preferredLocations.includes(val)) {
                          setPreferences({
                            ...preferences,
                            preferredLocations: [...preferences.preferredLocations, val],
                          });
                          setLocationInput("");
                        }
                      }
                    }}
                    placeholder="e.g. Bengaluru, Maharashtra, Pan-India"
                    className="h-11 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = locationInput.trim();
                      if (val.length >= 2 && !preferences.preferredLocations.includes(val)) {
                        setPreferences({
                          ...preferences,
                          preferredLocations: [...preferences.preferredLocations, val],
                        });
                        setLocationInput("");
                      }
                    }}
                    className="h-11 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6]"
                  >
                    Add Region
                  </button>
                </div>
                {preferences.preferredLocations.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {preferences.preferredLocations.map((loc) => (
                      <span
                        key={loc}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#334155]"
                      >
                        {loc}
                        <button
                          type="button"
                          onClick={() =>
                            setPreferences({
                              ...preferences,
                              preferredLocations: preferences.preferredLocations.filter((x) => x !== loc),
                            })
                          }
                          className="text-[#94A3B8] hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                {fieldErrors.preferredLocations ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.preferredLocations}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STEP 6 — VERIFICATION DOCUMENTS */}
          {step === 6 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">6. Verification Documents</h2>
                  <p className="text-xs text-[#64748B]">
                    Upload your identity document for private administrator verification. Documents remain strictly confidential.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155]">
                  PAN / Tax Identification Number <span className="text-[#F43F5E]">*</span>
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={documents.taxIdNumber}
                  onChange={(e) => setDocuments({ ...documents, taxIdNumber: e.target.value.toUpperCase() })}
                  placeholder={
                    workspace.profile.documents.hasTaxId
                      ? `Saved (${workspace.profile.documents.taxIdMasked}) — enter to update`
                      : "e.g. ABCDE1234F"
                  }
                  className={INPUT_CLASS}
                />
                {fieldErrors.taxIdNumber ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.taxIdNumber}</p>
                ) : null}
              </div>

              {/* Required Identity Proof */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">
                    Government Identity Proof <span className="text-[#F43F5E]">*</span>
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {documents.identityProofFileId
                      ? "Uploaded and stored securely (PDF/Image)"
                      : "Upload PAN, Passport, Aadhaar, or Driving License (PDF/JPG/PNG, max 5 MB)"}
                  </p>
                  {fieldErrors.identityProofFileId ? (
                    <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.identityProofFileId}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {documents.identityProofFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({ fileId: documents.identityProofFileId, title: "Identity Proof" })
                      }
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                  ) : null}
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-semibold text-white hover:bg-[#E11D48] transition">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingField === "identity"
                        ? "Uploading..."
                        : documents.identityProofFileId
                          ? "Replace"
                          : "Upload ID"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      className="hidden"
                      disabled={uploadingField === "identity"}
                      onChange={(e) => handleFileUpload(e, "identity")}
                    />
                  </label>
                </div>
              </div>

              {/* Company Registration Proof */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">
                    Company Registration Proof{" "}
                    {["Venture Capital Firm", "Investment Company"].includes(organization.investorType) ? (
                      <span className="text-[#F43F5E]">*</span>
                    ) : (
                      <span className="text-[#94A3B8]">(Optional)</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {documents.companyRegistrationFileId ? "Uploaded (PDF/Image)" : "Certificate of incorporation or firm proof"}
                  </p>
                  {fieldErrors.companyRegistrationFileId ? (
                    <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.companyRegistrationFileId}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {documents.companyRegistrationFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          fileId: documents.companyRegistrationFileId,
                          title: "Company Registration Proof",
                        })
                      }
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                  ) : null}
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingField === "companyReg"
                        ? "Uploading..."
                        : documents.companyRegistrationFileId
                          ? "Replace"
                          : "Upload"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      className="hidden"
                      disabled={uploadingField === "companyReg"}
                      onChange={(e) => handleFileUpload(e, "companyReg")}
                    />
                  </label>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 7 — REVIEW & SUBMIT (Application Dossier) */}
          {step === 7 ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">7. Review &amp; Submit</h2>
                  <p className="text-xs text-[#64748B]">
                    Review your complete Investor application dossier before submitting for administrator verification.
                  </p>
                </div>
              </div>

              {/* Investor Summary Header */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    {personal.portraitFileId ? (
                      <img
                        src={`/api/files/${personal.portraitFileId}`}
                        alt={personal.fullName}
                        className="h-14 w-14 rounded-2xl border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF1F2] text-base font-bold text-[#F43F5E]">
                        {initials}
                      </div>
                    )}
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A]">{personal.fullName || "Not Provided"}</h3>
                      <p className="text-xs text-[#64748B]">
                        {personal.designation || "Investor"} · {organization.investorType || "Not set"}
                        {organization.organizationName ? ` · ${organization.organizationName}` : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                  >
                    <Pencil className="h-3 w-3" /> Edit Personal
                  </button>
                </div>
                {organization.introduction ? (
                  <div className="mt-3 border-t border-[#E2E8F0] pt-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Investor Introduction
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#334155] whitespace-pre-line">
                      {organization.introduction}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Structured Grids */}
              <div className="grid gap-4 sm:grid-cols-2">
                <DossierCard title="Organization & Background" onEdit={() => setStep(2)}>
                  <DossierRow label="Investor Type" value={organization.investorType} />
                  <DossierRow label="Organization" value={organization.organizationName} />
                  <DossierRow label="Registration No." value={organization.registrationNumber} />
                  <DossierRow label="Website" value={organization.website} />
                </DossierCard>

                <DossierCard title="Contact Information" onEdit={() => setStep(3)}>
                  <DossierRow label="Official Email" value={contact.officialEmail} />
                  <DossierRow label="Primary Mobile" value={contact.primaryMobile} />
                  <DossierRow label="WhatsApp" value={contact.whatsappNumber} />
                  <DossierRow label="Preferred Method" value={contact.preferredCommunication} />
                </DossierCard>

                <DossierCard title="Location Details" onEdit={() => setStep(4)}>
                  <DossierRow
                    label="City, State, Country"
                    value={[location.city, location.state, location.country].filter(Boolean).join(", ")}
                  />
                  <DossierRow label="Postal Code" value={location.pincode} />
                  <DossierRow label="Address" value={location.streetAddress} />
                </DossierCard>

                <DossierCard title="Investment Preferences" onEdit={() => setStep(5)}>
                  <DossierRow
                    label="Investment Range"
                    value={
                      preferences.minInvestmentInr && preferences.maxInvestmentInr
                        ? `₹${preferences.minInvestmentInr.toLocaleString("en-IN")} – ₹${preferences.maxInvestmentInr.toLocaleString("en-IN")}`
                        : "Not Provided"
                    }
                  />
                  <DossierRow label="Approach" value={preferences.investmentApproach} />
                  <DossierRow
                    label="Experience"
                    value={
                      preferences.investmentExperienceYears !== null
                        ? `${preferences.investmentExperienceYears} years`
                        : "Not Provided"
                    }
                  />
                  <DossierRow label="Categories" value={preferences.preferredCategories.join(", ")} />
                  <DossierRow label="Stages" value={preferences.preferredStages.join(", ")} />
                  <DossierRow label="Regions" value={preferences.preferredLocations.join(", ")} />
                </DossierCard>
              </div>

              {/* Documents Card */}
              <DossierCard title="Verification Documents" onEdit={() => setStep(6)}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[#334155]">
                    PAN / Tax ID:{" "}
                    <strong className="font-mono">
                      {documents.taxIdNumber
                        ? `****${documents.taxIdNumber.slice(-4)}`
                        : workspace.profile.documents.taxIdMasked || "Not Provided"}
                    </strong>
                  </span>
                  {documents.identityProofFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({ fileId: documents.identityProofFileId, title: "Identity Proof" })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-xs font-semibold text-[#E11D48]"
                    >
                      <Eye className="h-3 w-3" /> Preview Identity Proof
                    </button>
                  ) : null}
                  {documents.companyRegistrationFileId ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          fileId: documents.companyRegistrationFileId,
                          title: "Company Registration",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#334155]"
                    >
                      <Eye className="h-3 w-3" /> Preview Registration
                    </button>
                  ) : null}
                </div>
              </DossierCard>
            </div>
          ) : null}

          {/* Form Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <button
                  type="button"
                  disabled={saving || submitting}
                  onClick={() => {
                    setStep((s) => Math.max(1, s - 1));
                    setStepError(null);
                    setFieldErrors({});
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
              ) : null}
              <button
                type="button"
                disabled={saving || submitting}
                onClick={() => saveDraft(step)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Draft"}
              </button>
            </div>

            <div>
              {step < 7 ? (
                <button
                  type="button"
                  disabled={saving || submitting}
                  onClick={handleSaveAndContinue}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save & Continue"} <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || submitting || workspace.verification.status === "APPROVED"}
                  onClick={() => setShowSubmitConfirm(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {workspace.verification.status === "APPROVED" ? "Profile Approved" : "Submit for Verification"}
                </button>
              )}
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
              <div className="flex items-center gap-2">
                <a
                  href={`/api/files/${previewDoc.fileId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                >
                  Open in New Tab
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4">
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
                <h3 className="text-base font-bold text-[#0F172A]">Submit Investor Profile?</h3>
                <p className="text-xs text-[#64748B]">
                  Our administration team will review your profile and documents before activating private proposal discovery.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitConfirm(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitProfile}
                className="rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DossierCard({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <h4 className="text-xs font-bold text-[#0F172A]">{title}</h4>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function DossierRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="text-xs">
      <p className="text-[11px] text-[#64748B]">{label}</p>
      <p className="font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
        {value?.trim() ? value : "Not Provided"}
      </p>
    </div>
  );
}
