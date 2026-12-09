"use client";

import { useState } from "react";
import {
  AlertCircle,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserCircle2,
  X,
} from "lucide-react";

type ReviewProps = {
  portraitFileId: string;
  fullName: string;
  dob: string;
  designation: string;
  businessName: string;
  category: string;
  experienceYears: string;
  description: string;
  email: string;
  phone: string;
  whatsapp: string;
  country: string;
  state: string;
  city: string;
  customCity: string;
  pincode: string;
  streetAddress: string;
  latitude: number | null;
  longitude: number | null;
  googleMapsUrl: string;
  capitalRequiredInr: string;
  expectedMonthlyRevenueInr: string;
  upiId: string;
  bankName: string;
  accountHolderName: string;
  savedAccountMasked: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  savedAadhaarMasked: string;
  aadhaarNumber: string;
  panNumber: string;
  pitchDeckFileId: string;
  pitchDeckFileName: string;
  showcaseFileIds: string[];
  verificationStatus: string;
  assessment: {
    percentage: number;
    completedSections: string[];
    missing: string[];
  };
  isPendingReview: boolean;
  onNavigateStep: (step: number) => void;
};

const SECTION_STEP_MAP: Record<string, number> = {
  "Personal Information": 1,
  "Business Information": 2,
  "Contact Information": 3,
  "Business Location": 4,
  "Financial & Disbursement Information": 5,
  "Verification Documents & Showcase": 6,
};

function formatInr(raw: string): string {
  const num = Number(raw);
  if (!raw || Number.isNaN(num)) return "Not provided";
  return `₹${num.toLocaleString("en-IN")}`;
}

function maskUpi(upi: string): string {
  if (!upi) return "Not provided";
  const parts = upi.split("@");
  if (parts.length !== 2) return upi;
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || "*"}***@${domain}`;
  return `${local.slice(0, 2)}${"*".repeat(Math.min(local.length - 2, 5))}@${domain}`;
}

function maskId(raw: string, visibleEnd = 4): string {
  if (!raw) return "Not provided";
  if (raw.length <= visibleEnd) return raw;
  return `${"*".repeat(raw.length - visibleEnd)}${raw.slice(-visibleEnd)}`;
}

export function EntrepreneurReviewSection(props: ReviewProps) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [previewImageId, setPreviewImageId] = useState<string | null>(null);

  const {
    portraitFileId,
    fullName,
    dob,
    designation,
    businessName,
    category,
    experienceYears,
    description,
    email,
    phone,
    whatsapp,
    country,
    state,
    city,
    customCity,
    pincode,
    streetAddress,
    latitude,
    longitude,
    googleMapsUrl,
    capitalRequiredInr,
    expectedMonthlyRevenueInr,
    upiId,
    bankName,
    accountHolderName,
    savedAccountMasked,
    accountNumber,
    ifscCode,
    branchName,
    savedAadhaarMasked,
    aadhaarNumber,
    panNumber,
    pitchDeckFileId,
    pitchDeckFileName,
    showcaseFileIds,
    verificationStatus,
    assessment,
    isPendingReview,
    onNavigateStep,
  } = props;

  const displayCity = city === "Other" ? customCity : city;
  const locationSummary = [displayCity, state, country].filter(Boolean).join(", ");
  const hasValidCoords =
    latitude !== null && longitude !== null && !(latitude === 0 && longitude === 0);
  const initials = (fullName || businessName || "E").slice(0, 2).toUpperCase();
  const isComplete = assessment.percentage === 100;
  const firstIncompleteStep =
    assessment.missing.length > 0
      ? SECTION_STEP_MAP[assessment.missing[0]] || 1
      : 1;

  const isSectionDone = (name: string) => assessment.completedSections.includes(name);
  const isLongDesc = description.trim().length > 240;

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {/* 1. Premium Business Identity Summary Card */}
      <article className="rounded-3xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2] via-white to-[#FFF5F7] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            {portraitFileId ? (
              <img
                src={`/api/files/${portraitFileId}`}
                alt={fullName || "Founder portrait"}
                className="h-20 w-20 shrink-0 rounded-2xl border border-[#FECDD3] bg-white object-cover shadow-sm sm:h-24 sm:w-24"
              />
            ) : (
              <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-white text-2xl font-black text-[#E11D48] shadow-xs sm:h-24 sm:w-24">
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl [overflow-wrap:anywhere]">
                  {businessName || fullName || "Entrepreneur Profile"}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    verificationStatus === "APPROVED"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : verificationStatus === "PENDING_REVIEW"
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-[#FECDD3] bg-white text-[#E11D48]"
                  }`}
                >
                  {verificationStatus === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {verificationStatus.replaceAll("_", " ")}
                </span>
              </div>

              <p className="text-sm font-semibold text-[#E11D48]">
                {fullName || "Founder"}
                {designation ? ` · ${designation}` : ""}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                {category ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>{category}</span>
                  </span>
                ) : null}
                {experienceYears !== "" ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>{experienceYears} years experience</span>
                  </span>
                ) : null}
                {locationSummary ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span>{locationSummary}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {!isPendingReview ? (
            <button
              type="button"
              onClick={() => onNavigateStep(1)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#FECDD3] bg-white px-3.5 text-xs font-bold text-[#E11D48] shadow-2xs hover:bg-[#FFF1F2] transition"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </button>
          ) : null}
        </div>
      </article>

      {/* 2. Profile Readiness Card */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          isComplete
            ? "border-emerald-200 bg-emerald-50/70"
            : "border-amber-200 bg-amber-50/70"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            {isComplete ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div>
              <h4 className="text-sm font-bold text-[#0F172A]">
                Profile Readiness — {assessment.percentage}% Complete
              </h4>
              <p className="mt-0.5 text-xs text-[#334155]">
                {isComplete
                  ? "All 6 required sections are complete and ready for administrator verification."
                  : `Complete the remaining ${assessment.missing.length} section(s) before submitting: ${assessment.missing.join(", ")}.`}
              </p>
            </div>
          </div>

          {!isComplete && !isPendingReview ? (
            <button
              type="button"
              onClick={() => onNavigateStep(firstIncompleteStep)}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#E11D48] transition"
            >
              Complete Remaining Sections
            </button>
          ) : null}
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/80">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isComplete ? "bg-[#059669]" : "bg-[#F43F5E]"
            }`}
            style={{ width: `${assessment.percentage}%` }}
          />
        </div>
      </div>

      {/* 3. Personal & Business Information (Balanced Columns, Independent Heights) */}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <InfoCard
          icon={<UserCircle2 className="h-4 w-4 text-[#F43F5E]" />}
          title="Personal Information"
          complete={isSectionDone("Personal Information")}
          onEdit={isPendingReview ? undefined : () => onNavigateStep(1)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldItem label="Full Name" value={fullName || "Required"} missing={!fullName} />
            <FieldItem label="Date of Birth" value={dob || "Required"} missing={!dob} />
            <FieldItem label="Designation" value={designation || "Not provided"} />
            <FieldItem label="Gender" value="Female" />
          </div>
        </InfoCard>

        <InfoCard
          icon={<Building2 className="h-4 w-4 text-[#F43F5E]" />}
          title="Business Information"
          complete={isSectionDone("Business Information")}
          onEdit={isPendingReview ? undefined : () => onNavigateStep(2)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldItem label="Business Name" value={businessName || "Required"} missing={!businessName} />
            <FieldItem label="Business Category" value={category || "Required"} missing={!category} />
            <FieldItem
              label="Experience"
              value={experienceYears !== "" ? `${experienceYears} Years` : "Required"}
              missing={experienceYears === ""}
            />
          </div>
        </InfoCard>
      </div>

      {/* 4. About the Business (Full Width, Left-Aligned) */}
      <InfoCard
        icon={<FileText className="h-4 w-4 text-[#F43F5E]" />}
        title="About the Business"
        complete={description.trim().length >= 10}
        onEdit={isPendingReview ? undefined : () => onNavigateStep(2)}
      >
        {description.trim() ? (
          <div className="space-y-2">
            <p className="min-w-0 max-w-full text-sm leading-relaxed text-[#334155] whitespace-pre-wrap [overflow-wrap:anywhere]">
              {isLongDesc && !descExpanded ? `${description.slice(0, 240)}...` : description}
            </p>
            {isLongDesc ? (
              <button
                type="button"
                onClick={() => setDescExpanded((prev) => !prev)}
                className="text-xs font-bold text-[#E11D48] hover:underline"
              >
                {descExpanded ? "Read Less" : "Read More"}
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-xs font-medium text-amber-700">Business description is required.</p>
        )}
      </InfoCard>

      {/* 5. Contact & Business Location */}
      <div className="grid items-start gap-4 md:grid-cols-2">
        <InfoCard
          icon={<Phone className="h-4 w-4 text-[#F43F5E]" />}
          title="Contact Information"
          complete={isSectionDone("Contact Information")}
          onEdit={isPendingReview ? undefined : () => onNavigateStep(3)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold text-[#64748B]">Registered Email</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#64748B]" />
                <span className="text-sm font-semibold text-[#0F172A] [overflow-wrap:anywhere]">
                  {email || "Required"}
                </span>
                {email ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                    Verified
                  </span>
                ) : null}
              </div>
            </div>
            <FieldItem label="Primary Mobile" value={phone || "Required"} missing={!phone} />
            <FieldItem label="WhatsApp Number" value={whatsapp || "Not provided"} />
          </div>
        </InfoCard>

        <InfoCard
          icon={<MapPin className="h-4 w-4 text-[#F43F5E]" />}
          title="Business Location"
          complete={isSectionDone("Business Location")}
          onEdit={isPendingReview ? undefined : () => onNavigateStep(4)}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldItem label="Country" value={country || "Required"} missing={!country} />
            <FieldItem label="State / UT" value={state || "Required"} missing={!state} />
            <FieldItem label="City / District" value={displayCity || "Required"} missing={!displayCity} />
            <FieldItem label="PIN Code" value={pincode || "Required"} missing={!pincode} />
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold text-[#64748B]">Complete Street Address</p>
              <p className="mt-0.5 text-sm font-medium text-[#0F172A] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {streetAddress || "Required"}
              </p>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-xs text-[#64748B]">
                {hasValidCoords ? `Coordinates: ${latitude}, ${longitude}` : "Location not selected"}
              </span>
              {hasValidCoords && googleMapsUrl ? (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#E11D48] hover:underline"
                >
                  View Location <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          </div>
        </InfoCard>
      </div>

      {/* 6. Financial & Disbursement Information */}
      <InfoCard
        icon={<Landmark className="h-4 w-4 text-[#F43F5E]" />}
        title="Financial & Disbursement Information"
        complete={isSectionDone("Financial & Disbursement Information")}
        onEdit={isPendingReview ? undefined : () => onNavigateStep(5)}
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-xs font-bold text-[#0F172A]">Business Financial Information</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldItem
                label="Capital Required"
                value={formatInr(capitalRequiredInr)}
                missing={!capitalRequiredInr}
              />
              <FieldItem
                label="Expected Monthly Revenue"
                value={formatInr(expectedMonthlyRevenueInr)}
                missing={!expectedMonthlyRevenueInr}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Lock className="h-3.5 w-3.5 text-[#E11D48]" />
                Payout Information — Private
              </p>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#64748B] border border-[#E2E8F0]">
                Encrypted
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldItem label="UPI ID" value={maskUpi(upiId)} />
              <FieldItem label="Bank Name" value={bankName || "Not provided"} />
              <FieldItem label="Account Holder" value={accountHolderName || "Not provided"} />
              <FieldItem
                label="Account Number"
                value={savedAccountMasked || (accountNumber ? maskId(accountNumber) : "Not provided")}
              />
              <FieldItem label="IFSC Code" value={ifscCode || "Not provided"} />
              <FieldItem label="Branch Name" value={branchName || "Not provided"} />
            </div>
          </div>
        </div>
      </InfoCard>

      {/* 7. Verification Documents */}
      <InfoCard
        icon={<ShieldCheck className="h-4 w-4 text-[#F43F5E]" />}
        title="Verification Documents"
        complete={Boolean(savedAadhaarMasked || aadhaarNumber)}
        onEdit={isPendingReview ? undefined : () => onNavigateStep(6)}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <p className="text-xs font-bold text-[#0F172A]">Aadhaar Identity (Required)</p>
            <p className="font-mono text-xs text-[#334155]">
              {savedAadhaarMasked || (aadhaarNumber ? maskId(aadhaarNumber) : "Not Uploaded")}
            </p>
            <span
              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                savedAadhaarMasked || aadhaarNumber
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {savedAadhaarMasked || aadhaarNumber ? "Provided (Encrypted)" : "Required"}
            </span>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <p className="text-xs font-bold text-[#0F172A]">PAN Credential (Optional)</p>
            <p className="font-mono text-xs text-[#334155]">
              {panNumber ? maskId(panNumber) : "Not Provided"}
            </p>
            <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
              {panNumber ? "Provided" : "Optional"}
            </span>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
            <p className="text-xs font-bold text-[#0F172A]">Pitch Deck (Optional)</p>
            <p className="truncate text-xs text-[#334155]">
              {pitchDeckFileName || (pitchDeckFileId ? "Pitch Deck Uploaded" : "Not Uploaded")}
            </p>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  pitchDeckFileId ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                }`}
              >
                {pitchDeckFileId ? "Uploaded" : "Not Uploaded"}
              </span>
              {pitchDeckFileId ? (
                <a
                  href={`/api/files/${pitchDeckFileId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-[#E11D48] hover:underline"
                >
                  Preview
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </InfoCard>

      {/* 8. Business Showcase Gallery */}
      <InfoCard
        icon={<ImageIcon className="h-4 w-4 text-[#F43F5E]" />}
        title={`Business Showcase Gallery (${showcaseFileIds.length}/5)`}
        complete={showcaseFileIds.length > 0}
        onEdit={isPendingReview ? undefined : () => onNavigateStep(6)}
      >
        {showcaseFileIds.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {showcaseFileIds.map((fileId, idx) => (
              <button
                key={fileId}
                type="button"
                onClick={() => setPreviewImageId(fileId)}
                className="group relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-slate-50 aspect-[4/3]"
              >
                <img
                  src={`/api/files/${fileId}`}
                  alt={`Business showcase ${idx + 1}`}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#FECDD3] bg-[#FFF1F2]/50 p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#0F172A]">Showcase your business</p>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Add photographs of your products, workspace, or business activities to strengthen your professional profile.
            </p>
            {!isPendingReview ? (
              <button
                type="button"
                onClick={() => onNavigateStep(6)}
                className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48] transition"
              >
                Add Showcase Photos
              </button>
            ) : null}
          </div>
        )}
      </InfoCard>

      {/* Image Enlargement Modal */}
      {previewImageId ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-xs"
          onClick={() => setPreviewImageId(null)}
        >
          <div className="relative max-w-2xl w-full rounded-3xl bg-white p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageId(null)}
              className="absolute right-4 top-4 rounded-full bg-white/90 p-1.5 text-[#0F172A] shadow-sm hover:bg-white"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={`/api/files/${previewImageId}`}
              alt="Showcase preview"
              className="max-h-[75vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function InfoCard({
  icon,
  title,
  complete,
  onEdit,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  complete: boolean;
  onEdit?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF1F2]">{icon}</span>
          <div>
            <h4 className="text-sm font-bold text-[#0F172A] sm:text-base">{title}</h4>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              complete ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {complete ? "Complete" : "Incomplete"}
          </span>
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#E11D48] hover:bg-[#FFF1F2] transition"
            >
              <Pencil className="h-3 w-3" /> Edit
            </button>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function FieldItem({
  label,
  value,
  missing,
}: {
  label: string;
  value: string;
  missing?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-[#64748B]">{label}</p>
      <p
        className={`mt-0.5 text-sm font-semibold [overflow-wrap:anywhere] ${
          missing ? "text-amber-700" : "text-[#0F172A]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
