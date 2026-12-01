"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Edit3,
  FileText,
  Save,
  Send,
  ShieldCheck,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  COMMUNICATION_METHODS,
  INVESTMENT_APPROACHES,
  INVESTOR_BUSINESS_CATEGORIES,
  INVESTOR_BUSINESS_STAGES,
  INVESTOR_COUNTRIES,
  INVESTOR_TYPES,
  isOrganizationRequiredType,
  type InvestorProfessionalData,
} from "@/lib/investor-profile";
import { useToasts } from "@/components/ui/toast";
import { StatusBadge } from "@/components/common/status-badge";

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

const STEPS = [
  { step: 1, title: "Personal Info" },
  { step: 2, title: "Organization" },
  { step: 3, title: "Contact" },
  { step: 4, title: "Location" },
  { step: 5, title: "Preferences" },
  { step: 6, title: "Documents" },
  { step: 7, title: "Preview & Submit" },
];

export function InvestorProfileWizard({ initial }: { initial: WorkspaceData }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [workspace, setWorkspace] = useState(initial);
  const [step, setStep] = useState<number>(initial.profile.currentStep || 1);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);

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
  const [submittedModalRef, setSubmittedModalRef] = useState<string | null>(null);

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
      if (field === "portrait") setPersonal((p) => ({ ...p, portraitFileId: fileId }));
      if (field === "identity") setDocuments((d) => ({ ...d, identityProofFileId: fileId }));
      if (field === "companyReg") setDocuments((d) => ({ ...d, companyRegistrationFileId: fileId }));
      if (field === "supporting") {
        setDocuments((d) => ({
          ...d,
          supportingDocFileIds: [...d.supportingDocFileIds, fileId].slice(0, 5),
        }));
      }
      push("File uploaded securely.");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Upload failed.";
      setStepError(msg);
      push(msg, "err");
    } finally {
      setUploadingField(null);
      e.target.value = "";
    }
  }

  async function saveDraft(targetStep = step) {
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
      push("Draft saved.");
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

  function validateCurrentStep(): string | null {
    if (step === 1) {
      if (!personal.portraitFileId) return "Please upload your profile photo.";
      if (personal.fullName.trim().length < 2) return "Full name is required.";
      if (!personal.dob) return "Date of birth is required.";
      if (!personal.gender) return "Gender is required.";
      if (personal.designation.trim().length < 2) return "Designation / professional role is required.";
    }
    if (step === 2) {
      if (!organization.investorType) return "Select an investor type.";
      if (isOrganizationRequiredType(organization.investorType) && organization.organizationName.trim().length < 2) {
        return "Organization / company name is required for the selected investor type.";
      }
      if (organization.introduction.trim().length < 10) return "Investor introduction must be at least 10 characters.";
    }
    if (step === 3) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.officialEmail.trim())) return "Valid official email is required.";
      if (contact.primaryMobile.replace(/\D/g, "").length < 10) return "Valid primary mobile number is required.";
      if (!contact.preferredCommunication) return "Preferred communication method is required.";
    }
    if (step === 4) {
      if (!location.country || !location.state || !location.city || !location.pincode.trim()) {
        return "Country, state, city, and pincode/ZIP are required.";
      }
      if (location.country === "India" && !/^\d{6}$/.test(location.pincode.trim())) {
        return "Indian Pincode must be exactly 6 numeric digits.";
      }
      if (location.streetAddress.trim().length < 3) return "Street address is required.";
    }
    if (step === 5) {
      if (!preferences.minInvestmentInr || preferences.minInvestmentInr < 1000) {
        return "Minimum investment must be at least ₹1,000.";
      }
      if (!preferences.maxInvestmentInr || preferences.maxInvestmentInr < preferences.minInvestmentInr) {
        return "Maximum investment must be greater than or equal to minimum investment.";
      }
      if (preferences.preferredCategories.length === 0) return "Select at least one preferred business category.";
      if (preferences.preferredLocations.length === 0) return "Add at least one preferred investment location.";
      if (preferences.preferredStages.length === 0) return "Select at least one preferred business stage.";
      if (preferences.investmentExperienceYears === null || preferences.investmentExperienceYears < 0) {
        return "Enter valid investment experience in years.";
      }
    }
    if (step === 6) {
      if (!documents.taxIdNumber.trim() && !workspace.profile.documents.hasTaxId) {
        return "PAN / Tax Identification Number is required.";
      }
      if (!documents.identityProofFileId) return "Identity proof document is required.";
      if (
        ["Venture Capital Firm", "Investment Company"].includes(organization.investorType) &&
        !documents.companyRegistrationFileId
      ) {
        return "Company registration proof is required for firms/companies.";
      }
    }
    return null;
  }

  async function handleNext() {
    const err = validateCurrentStep();
    if (err) {
      setStepError(err);
      return;
    }
    const nextStep = Math.min(7, step + 1);
    const ok = await saveDraft(nextStep);
    if (ok) setStep(nextStep);
  }

  async function handleSubmitVerification() {
    setSubmitting(true);
    setStepError(null);
    try {
      await api("/api/investor/profile/draft", {
        method: "POST",
        body: JSON.stringify({ currentStep: 7, personal, organization, contact, location, preferences, documents }),
      });
      const res = await api<{ verificationRef: string }>("/api/investor/profile/submit", { method: "POST" });
      setSubmittedModalRef(res.verificationRef);
      push("Investor profile submitted for admin verification!");
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Submission failed.";
      setStepError(msg);
      push(msg, "err");
    } finally {
      setSubmitting(false);
    }
  }

  function toggleArrayValue(list: string[], value: string): string[] {
    return list.includes(value) ? list.filter((i) => i !== value) : [...list, value];
  }

  const verStatus = workspace.verification.status;
  const isLockedReview = verStatus === "PENDING_REVIEW";

  return (
    <div className="space-y-5">
      {/* Status Banner */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#E91E63]">
                6-Step Investor Verification
              </span>
              <StatusBadge status={verStatus} />
            </div>
            <h1 className="mt-2 text-xl font-bold text-[#172033]">Investor Profile Completion</h1>
            <p className="text-xs text-[#64748B]">
              Complete all 6 sections and submit for Admin approval to unlock Explore Opportunities and investments.
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-[#E91E63]">{workspace.assessment.percentage}%</p>
            <p className="text-[11px] text-[#64748B]">
              {workspace.assessment.completedCount} / {workspace.assessment.totalSteps} sections complete
            </p>
          </div>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#E91E63] transition-all"
            style={{ width: `${workspace.assessment.percentage}%` }}
          />
        </div>

        {verStatus === "PENDING_REVIEW" && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5 text-xs text-[#92400e]">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Submitted &amp; Under Admin Review</p>
              <p className="mt-0.5">
                Verification Reference: <strong>{workspace.profile.verificationRef || "Pending"}</strong>. Full dashboard
                access unlocks automatically once approved.
              </p>
            </div>
          </div>
        )}

        {(verStatus === "CHANGES_REQUESTED" || verStatus === "REJECTED") && workspace.verification.reviewNote && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3.5 text-xs text-[#991b1b]">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {verStatus === "REJECTED" ? "Profile Rejected" : "Admin Requested Corrections"}
              </p>
              <p className="mt-0.5">{workspace.verification.reviewNote}</p>
            </div>
          </div>
        )}

        {verStatus === "APPROVED" && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-3.5 text-xs text-[#166534]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Investor Profile Approved</p>
              <p className="mt-0.5">Your profile is verified. All Investor Portal modules are unlocked.</p>
            </div>
          </div>
        )}
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STEPS.map((s) => {
          const active = step === s.step;
          const done = workspace.assessment.steps.find((st) => st.step === s.step)?.complete;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => setStep(s.step)}
              className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                active
                  ? "border-[#E91E63] bg-[#FFF1F5] font-bold text-[#E91E63]"
                  : done
                    ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]"
                    : "border-[#E8EAF0] bg-white text-[#64748B]"
              }`}
            >
              <div className="text-[10px] uppercase opacity-75">Step {s.step}</div>
              <div className="truncate">{s.title}</div>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        {stepError && (
          <div className="mb-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#DC2626]">
            {stepError}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 1 — Personal Information</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold">Profile Photo * (JPG, PNG, WEBP up to 10MB)</label>
              <div className="flex items-center gap-4">
                {personal.portraitFileId ? (
                  <img
                    src={`/api/files/${personal.portraitFileId}`}
                    alt="Profile"
                    className="h-16 w-16 rounded-2xl border border-[#E8EAF0] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#fecdd3] bg-[#FFF1F5] text-[#E91E63]">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isLockedReview || uploadingField === "portrait"}
                  onChange={(e) => handleFileUpload(e, "portrait")}
                  className="max-w-xs text-xs"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                <input
                  value={personal.fullName}
                  disabled={isLockedReview}
                  onChange={(e) => setPersonal({ ...personal, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Date of Birth *</label>
                <input
                  type="date"
                  value={personal.dob}
                  disabled={isLockedReview}
                  onChange={(e) => setPersonal({ ...personal, dob: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Gender *</label>
                <select
                  value={personal.gender}
                  disabled={isLockedReview}
                  onChange={(e) => setPersonal({ ...personal, gender: e.target.value })}
                >
                  <option value="">Select Gender</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Designation / Professional Role *</label>
                <input
                  value={personal.designation}
                  disabled={isLockedReview}
                  onChange={(e) => setPersonal({ ...personal, designation: e.target.value })}
                  placeholder="e.g. Managing Partner, Angel Investor"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 2 — Investor / Organization Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Investor Type *</label>
                <select
                  value={organization.investorType}
                  disabled={isLockedReview}
                  onChange={(e) => setOrganization({ ...organization, investorType: e.target.value })}
                >
                  <option value="">Select Investor Type</option>
                  {INVESTOR_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Organization / Company Name {isOrganizationRequiredType(organization.investorType) ? "*" : "(Optional)"}
                </label>
                <input
                  value={organization.organizationName}
                  disabled={isLockedReview}
                  onChange={(e) => setOrganization({ ...organization, organizationName: e.target.value })}
                  placeholder="Company or fund name"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Registration Number (If applicable)</label>
                <input
                  value={organization.registrationNumber}
                  disabled={isLockedReview}
                  onChange={(e) => setOrganization({ ...organization, registrationNumber: e.target.value })}
                  placeholder="CIN / SEBI / LLPIN"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Website (Optional)</label>
                <input
                  value={organization.website}
                  disabled={isLockedReview}
                  onChange={(e) => setOrganization({ ...organization, website: e.target.value })}
                  placeholder="https://example.com"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Investor Introduction * (10–2,000 characters)</label>
              <textarea
                rows={4}
                value={organization.introduction}
                disabled={isLockedReview}
                onChange={(e) => setOrganization({ ...organization, introduction: e.target.value })}
                placeholder="Describe your investment thesis, background, and how you support women founders."
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 3 — Contact Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Official Email *</label>
                <input
                  type="email"
                  value={contact.officialEmail}
                  disabled={isLockedReview}
                  onChange={(e) => setContact({ ...contact, officialEmail: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Primary Mobile Number *</label>
                <input
                  value={contact.primaryMobile}
                  disabled={isLockedReview}
                  onChange={(e) => setContact({ ...contact, primaryMobile: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">WhatsApp Number (Optional)</label>
                <input
                  value={contact.whatsappNumber}
                  disabled={isLockedReview}
                  onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Preferred Communication Method *</label>
                <select
                  value={contact.preferredCommunication}
                  disabled={isLockedReview}
                  onChange={(e) => setContact({ ...contact, preferredCommunication: e.target.value })}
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
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 4 — Location Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Country *</label>
                <select
                  value={location.country}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, country: e.target.value })}
                >
                  {INVESTOR_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">State / Province *</label>
                <input
                  value={location.state}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, state: e.target.value })}
                  placeholder="e.g. Karnataka"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">City / District *</label>
                <input
                  value={location.city}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, city: e.target.value })}
                  placeholder="e.g. Bengaluru"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Pincode / ZIP *</label>
                <input
                  value={location.pincode}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, pincode: e.target.value })}
                  placeholder={location.country === "India" ? "6-digit pincode" : "Postal code"}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Street Address *</label>
              <input
                value={location.streetAddress}
                disabled={isLockedReview}
                onChange={(e) => setLocation({ ...location, streetAddress: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Map Latitude (Optional)</label>
                <input
                  value={location.mapLat}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, mapLat: e.target.value })}
                  placeholder="e.g. 12.9716"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Map Longitude (Optional)</label>
                <input
                  value={location.mapLng}
                  disabled={isLockedReview}
                  onChange={(e) => setLocation({ ...location, mapLng: e.target.value })}
                  placeholder="e.g. 77.5946"
                />
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 5 — Investment Preferences</h2>
            <p className="text-xs text-[#64748B]">
              Note: Bank account details are not collected during profile completion. Payments are handled only through
              approved escrow or regulated settlement flows.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Minimum Investment Amount (₹) *</label>
                <input
                  type="number"
                  min={1000}
                  value={preferences.minInvestmentInr ?? ""}
                  disabled={isLockedReview}
                  onChange={(e) =>
                    setPreferences({ ...preferences, minInvestmentInr: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Maximum Investment Amount (₹) *</label>
                <input
                  type="number"
                  min={1000}
                  value={preferences.maxInvestmentInr ?? ""}
                  disabled={isLockedReview}
                  onChange={(e) =>
                    setPreferences({ ...preferences, maxInvestmentInr: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Investment Experience (Years) *</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={preferences.investmentExperienceYears ?? ""}
                  disabled={isLockedReview}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      investmentExperienceYears: e.target.value !== "" ? Number(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Investment Approach *</label>
                <select
                  value={preferences.investmentApproach}
                  disabled={isLockedReview}
                  onChange={(e) => setPreferences({ ...preferences, investmentApproach: e.target.value })}
                >
                  {INVESTMENT_APPROACHES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold">Preferred Business Categories *</label>
              <div className="grid gap-2 sm:grid-cols-2">
                {INVESTOR_BUSINESS_CATEGORIES.map((cat) => {
                  const checked = preferences.preferredCategories.includes(cat);
                  return (
                    <label
                      key={cat}
                      className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-normal ${
                        checked ? "border-[#E91E63] bg-[#FFF1F5] text-[#172033]" : "border-[#E8EAF0]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isLockedReview}
                        onChange={() =>
                          setPreferences({
                            ...preferences,
                            preferredCategories: toggleArrayValue(preferences.preferredCategories, cat),
                          })
                        }
                        className="h-4 w-4 accent-[#E91E63]"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold">Preferred Business Stage *</label>
              <div className="flex flex-wrap gap-2">
                {INVESTOR_BUSINESS_STAGES.map((st) => {
                  const active = preferences.preferredStages.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={isLockedReview}
                      onClick={() =>
                        setPreferences({
                          ...preferences,
                          preferredStages: toggleArrayValue(preferences.preferredStages, st),
                        })
                      }
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                        active
                          ? "border-[#E91E63] bg-[#E91E63] text-white"
                          : "border-[#E8EAF0] bg-white text-[#64748B]"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Preferred Investment Locations *</label>
              <div className="flex gap-2">
                <input
                  value={locationInput}
                  disabled={isLockedReview}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Add city/state or 'Pan India'"
                />
                <button
                  type="button"
                  disabled={isLockedReview || !locationInput.trim()}
                  onClick={() => {
                    const val = locationInput.trim();
                    if (val && !preferences.preferredLocations.includes(val)) {
                      setPreferences({
                        ...preferences,
                        preferredLocations: [...preferences.preferredLocations, val],
                      });
                    }
                    setLocationInput("");
                  }}
                  className="shrink-0 rounded-xl bg-[#172033] px-4 py-2 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {preferences.preferredLocations.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1 text-xs font-medium text-[#E91E63]"
                  >
                    {loc}
                    {!isLockedReview && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreferences({
                            ...preferences,
                            preferredLocations: preferences.preferredLocations.filter((l) => l !== loc),
                          })
                        }
                        className="font-bold"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Step 6 — Investor Verification Documents</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                PAN / Applicable Tax Identification Number *{" "}
                {workspace.profile.documents.hasTaxId && (
                  <span className="text-[#16A36A]">(Saved: {workspace.profile.documents.taxIdMasked})</span>
                )}
              </label>
              <input
                value={documents.taxIdNumber}
                disabled={isLockedReview}
                onChange={(e) => setDocuments({ ...documents, taxIdNumber: e.target.value.toUpperCase() })}
                placeholder={workspace.profile.documents.hasTaxId ? "Enter to replace saved Tax ID" : "e.g. ABCDE1234F"}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E8EAF0] p-4">
                <label className="block text-xs font-semibold">Identity Proof * (PDF, JPG, PNG)</label>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  disabled={isLockedReview || uploadingField === "identity"}
                  onChange={(e) => handleFileUpload(e, "identity")}
                  className="mt-2 text-xs"
                />
                {documents.identityProofFileId && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-[#16A36A]">
                    <FileText className="h-3.5 w-3.5" /> Uploaded ({documents.identityProofFileId.slice(0, 8)}…)
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#E8EAF0] p-4">
                <label className="block text-xs font-semibold">
                  Company Registration Proof{" "}
                  {["Venture Capital Firm", "Investment Company"].includes(organization.investorType) ? "*" : "(Optional)"}
                </label>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  disabled={isLockedReview || uploadingField === "companyReg"}
                  onChange={(e) => handleFileUpload(e, "companyReg")}
                  className="mt-2 text-xs"
                />
                {documents.companyRegistrationFileId && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-[#16A36A]">
                    <FileText className="h-3.5 w-3.5" /> Uploaded ({documents.companyRegistrationFileId.slice(0, 8)}…)
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E8EAF0] p-4">
              <label className="block text-xs font-semibold">Supporting Documents (Optional, up to 5)</label>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                disabled={isLockedReview || uploadingField === "supporting" || documents.supportingDocFileIds.length >= 5}
                onChange={(e) => handleFileUpload(e, "supporting")}
                className="mt-2 text-xs"
              />
              {documents.supportingDocFileIds.length > 0 && (
                <p className="mt-2 text-xs text-[#64748B]">
                  {documents.supportingDocFileIds.length} supporting document(s) attached.
                </p>
              )}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#172033]">Final Profile Preview</h2>
            <p className="text-xs text-[#64748B]">Review all six sections before submitting for Admin verification.</p>

            {[
              {
                s: 1,
                title: "1. Personal Information",
                rows: [
                  ["Full Name", personal.fullName],
                  ["Date of Birth", personal.dob],
                  ["Gender", personal.gender],
                  ["Designation", personal.designation],
                ],
              },
              {
                s: 2,
                title: "2. Investor / Organization",
                rows: [
                  ["Investor Type", organization.investorType],
                  ["Organization", organization.organizationName || "N/A"],
                  ["Registration No.", organization.registrationNumber || "N/A"],
                  ["Website", organization.website || "N/A"],
                ],
              },
              {
                s: 3,
                title: "3. Contact Information",
                rows: [
                  ["Official Email", contact.officialEmail],
                  ["Primary Mobile", contact.primaryMobile],
                  ["WhatsApp", contact.whatsappNumber || "N/A"],
                  ["Preferred Method", contact.preferredCommunication],
                ],
              },
              {
                s: 4,
                title: "4. Location",
                rows: [
                  ["Country / State", `${location.country} · ${location.state}`],
                  ["City / Pincode", `${location.city} — ${location.pincode}`],
                  ["Address", location.streetAddress],
                ],
              },
              {
                s: 5,
                title: "5. Investment Preferences",
                rows: [
                  ["Ticket Range", `₹${preferences.minInvestmentInr || 0} – ₹${preferences.maxInvestmentInr || 0}`],
                  ["Approach", preferences.investmentApproach],
                  ["Stages", preferences.preferredStages.join(", ")],
                  ["Categories", preferences.preferredCategories.join(", ")],
                ],
              },
              {
                s: 6,
                title: "6. Verification Documents",
                rows: [
                  ["PAN / Tax ID", documents.taxIdNumber ? "Entered" : workspace.profile.documents.taxIdMasked || "Missing"],
                  ["Identity Proof", documents.identityProofFileId ? "Uploaded" : "Missing"],
                  ["Company Proof", documents.companyRegistrationFileId ? "Uploaded" : "Not provided"],
                ],
              },
            ].map((sec) => (
              <div key={sec.s} className="rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#172033]">{sec.title}</h3>
                  <button
                    type="button"
                    onClick={() => setStep(sec.s)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E91E63] hover:underline"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <div className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                  {sec.rows.map(([k, v]) => (
                    <div key={k}>
                      <span className="text-[#64748B]">{k}: </span>
                      <span className="font-semibold text-[#172033]">{v || "—"}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EAF0] pt-4">
          <div className="flex gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="rounded-full border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033] hover:bg-slate-50"
              >
                Back
              </button>
            )}
            {!isLockedReview && (
              <button
                type="button"
                onClick={() => saveDraft(step)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-4 py-2 text-xs font-semibold text-[#E91E63] hover:bg-[#ffe4e6]"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save Draft"}
              </button>
            )}
          </div>

          <div>
            {step < 7 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={saving}
                className="rounded-full bg-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
              >
                Save &amp; Continue
              </button>
            ) : !isLockedReview ? (
              <button
                type="button"
                onClick={handleSubmitVerification}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Submitting..." : "Submit for Admin Verification"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {submittedModalRef && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 text-center shadow-xl">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#16A36A]" />
            <h3 className="mt-3 text-lg font-bold text-[#172033]">Profile Submitted for Verification</h3>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Reference: <strong className="text-[#172033]">{submittedModalRef}</strong>. Our admin team will review
              your documents and notify you once approved.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedModalRef(null);
                router.refresh();
              }}
              className="mt-5 w-full rounded-full bg-[#E91E63] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
