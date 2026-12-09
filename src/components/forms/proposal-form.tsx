"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  IndianRupee,
  Lightbulb,
  Pencil,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  ENTREPRENEUR_CATEGORIES,
  FUNDING_PURPOSES,
  PROPOSAL_BUSINESS_STAGES,
} from "@/lib/entrepreneur-profile";
import { INVESTMENT_APPROACHES } from "@/lib/investor-profile";
import { useToasts } from "@/components/ui/toast";

export type ProposalInitial = {
  id?: string;
  title?: string;
  businessName?: string;
  category?: string;
  summary?: string;
  overview?: string;
  problem?: string;
  solution?: string;
  productService?: string;
  targetMarket?: string;
  businessModel?: string;
  stage?: string;
  fundingMinor?: number;
  currentRevenueMinor?: number;
  expectedMonthlyRevenueMinor?: number;
  useOfFunds?: string;
  projections?: string;
  revenueModel?: string;
  investmentApproach?: string;
  allowMultipleInvestors?: boolean;
  team?: string;
  pitchDeckFileId?: string;
  supportingDocIds?: string[];
  imageFileIds?: string[];
  videoUrl?: string;
  visibility?: "PUBLIC" | "RESTRICTED";
};

type EntrepreneurSummary = {
  fullName: string;
  email: string;
  portraitFileId: string | null;
  designation: string;
  qualification: string;
  experienceYears: number | null;
};

const PROPOSAL_STEPS = [
  { num: 1, title: "Business Information", icon: BriefcaseBusiness },
  { num: 2, title: "Concept & Opportunity", icon: Lightbulb },
  { num: 3, title: "Funding Requirements", icon: IndianRupee },
  { num: 4, title: "Pitch Deck & Review", icon: FileText },
] as const;

const INPUT_CLASS =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15";
const TEXTAREA_CLASS =
  "mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15";

export function ProposalForm({
  initial,
  entrepreneurSummary,
  defaultBusinessName = "",
  defaultCategory = "",
  defaultDescription = "",
  defaultPitchDeckFileId = "",
  defaultLocation = "",
}: {
  initial?: ProposalInitial;
  entrepreneurSummary?: EntrepreneurSummary;
  defaultBusinessName?: string;
  defaultCategory?: string;
  defaultDescription?: string;
  defaultPitchDeckFileId?: string;
  defaultLocation?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [step, setStep] = useState(1);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ fileId: string; title: string } | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const initialCat = initial?.category || defaultCategory || ENTREPRENEUR_CATEGORIES[0];
  const isPredefinedCategory = (ENTREPRENEUR_CATEGORIES as readonly string[]).includes(initialCat);

  const [form, setForm] = useState({
    id: initial?.id,
    businessName: initial?.businessName || defaultBusinessName,
    categorySelect: isPredefinedCategory ? initialCat : "Other",
    customCategory: isPredefinedCategory ? "" : initialCat,
    title: initial?.title || "",
    summary: initial?.summary || defaultDescription,
    stage: initial?.stage || "Startup",
    businessLocation: defaultLocation || "India",
    yearEstablished: "",
    website: "",
    teamSize: "",

    problem: initial?.problem || "",
    solution: initial?.solution || "",
    targetMarket: initial?.targetMarket || "",
    businessModel: initial?.businessModel || "",
    overview: initial?.overview || "",
    projections: initial?.projections || "",

    fundingInr: initial?.fundingMinor ? String(Math.round(initial.fundingMinor / 100)) : "",
    fundingPurposes: [] as string[],
    customPurpose: "",
    useOfFunds: initial?.useOfFunds || "",
    currentRevenueInr: initial?.currentRevenueMinor ? String(Math.round(initial.currentRevenueMinor / 100)) : "0",
    expectedMonthlyRevenueInr: initial?.expectedMonthlyRevenueMinor
      ? String(Math.round(initial.expectedMonthlyRevenueMinor / 100))
      : "",
    existingInvestmentInr: "0",
    investmentApproach: initial?.investmentApproach || "Equity",

    pitchDeckFileId: initial?.pitchDeckFileId || defaultPitchDeckFileId || "",
    supportingDocIds: initial?.supportingDocIds || [],
    imageFileIds: initial?.imageFileIds || [],
  });

  const resolvedCategory =
    form.categorySelect === "Other" ? form.customCategory.trim() : form.categorySelect;

  async function uploadFile(file: File, target: "pitchDeck" | "supporting" | "image") {
    const fd = new FormData();
    const purpose =
      target === "pitchDeck"
        ? "entrepreneur_pitch_deck"
        : target === "image"
          ? "entrepreneur_showcase"
          : "verification";
    fd.append("file", file);
    fd.append("purpose", purpose);
    setUploading(target);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      const fileId = String(data.data?.id || data.id || "");
      if (!fileId) throw new Error("Upload succeeded but file ID was missing.");

      if (target === "pitchDeck") {
        setForm((f) => ({ ...f, pitchDeckFileId: fileId }));
      } else if (target === "supporting") {
        setForm((f) => ({ ...f, supportingDocIds: [...f.supportingDocIds, fileId].slice(0, 10) }));
      } else {
        setForm((f) => ({ ...f, imageFileIds: [...f.imageFileIds, fileId].slice(0, 5) }));
      }
      push("File uploaded successfully.", "ok");
    } catch (err) {
      push(err instanceof Error ? err.message : "Upload failed.", "err");
    } finally {
      setUploading(null);
    }
  }

  function validateStep(stepNum: number): string | null {
    if (stepNum === 1) {
      if (form.businessName.trim().length < 2) return "Enter your Business or Venture Name.";
      if (!resolvedCategory || resolvedCategory.length < 2) return "Select or enter a valid Business Category.";
      if (form.title.trim().length < 5) return "Proposal Title must be at least 5 characters.";
      if (form.summary.trim().length < 10) return "Business Description must be at least 10 characters.";
      if (!form.businessLocation.trim()) return "Enter your Business Location.";
    }
    if (stepNum === 2) {
      if (form.problem.trim().length < 10) return "Describe the problem being addressed (at least 10 characters).";
      if (form.solution.trim().length < 10) return "Describe your proposed product or solution (at least 10 characters).";
      if (form.targetMarket.trim().length < 5) return "Describe your target customers (at least 5 characters).";
      if (form.businessModel.trim().length < 2) return "Enter your revenue or business model.";
    }
    if (stepNum === 3) {
      const amt = Number(form.fundingInr);
      if (!Number.isFinite(amt) || amt < 1000) return "Funding Amount Required must be at least ₹1,000.";
      if (form.fundingPurposes.length === 0 && !form.customPurpose.trim()) {
        return "Select at least one Purpose of Funding.";
      }
      if (form.useOfFunds.trim().length < 10) return "Describe how you plan to utilize the funds (at least 10 characters).";
      if (Number(form.currentRevenueInr) < 0) return "Current monthly revenue cannot be negative.";
    }
    if (stepNum === 4) {
      if (!form.pitchDeckFileId.trim()) return "Please upload your Business Pitch Deck before submitting.";
    }
    return null;
  }

  async function saveOrSubmit(submit: boolean) {
    if (pending) return;
    setError(null);

    if (submit) {
      for (let s = 1; s <= 4; s++) {
        const msg = validateStep(s);
        if (msg) {
          setStep(s);
          setError(msg);
          return;
        }
      }
    } else {
      const msg = validateStep(1);
      if (msg) {
        setStep(1);
        setError(msg);
        return;
      }
    }

    const purposes = [
      ...form.fundingPurposes.filter((p) => p !== "Other"),
      ...(form.fundingPurposes.includes("Other") && form.customPurpose.trim()
        ? [form.customPurpose.trim()]
        : []),
    ];

    setPending(true);
    try {
      const res = await api<{ id: string }>("/api/entrepreneur/proposals", {
        method: "POST",
        body: JSON.stringify({
          id: form.id,
          title: form.title.trim(),
          businessName: form.businessName.trim(),
          category: resolvedCategory,
          summary: form.summary.trim(),
          overview: form.overview.trim(),
          problem: form.problem.trim() || "To be detailed in pitch deck",
          solution: form.solution.trim() || "To be detailed in pitch deck",
          targetMarket: form.targetMarket.trim() || "Target customers",
          businessModel: form.businessModel.trim() || "Direct sales / service model",
          stage: form.stage,
          businessLocation: form.businessLocation.trim(),
          yearEstablished: form.yearEstablished.trim(),
          website: form.website.trim(),
          teamSize: form.teamSize.trim(),
          fundingInr: Number(form.fundingInr || 1000),
          fundingPurposes: purposes,
          currentRevenueInr: Number(form.currentRevenueInr || 0),
          expectedMonthlyRevenueInr: Number(form.expectedMonthlyRevenueInr || 0),
          existingInvestmentInr: Number(form.existingInvestmentInr || 0),
          useOfFunds: form.useOfFunds.trim() || "Business setup and operations",
          projections: form.projections.trim(),
          investmentApproach: form.investmentApproach,
          pitchDeckFileId: form.pitchDeckFileId,
          supportingDocIds: form.supportingDocIds,
          imageFileIds: form.imageFileIds,
          submit,
        }),
      });
      if (res?.id && !form.id) {
        setForm((f) => ({ ...f, id: res.id }));
      }
      if (submit) {
        setSubmittedSuccess(true);
        router.refresh();
      } else {
        push("Proposal draft saved.", "ok");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save proposal.";
      setError(msg);
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Automatically Retrieved Verified Entrepreneur Identity */}
      {entrepreneurSummary ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-3">
            {entrepreneurSummary.portraitFileId ? (
              <img
                src={`/api/files/${entrepreneurSummary.portraitFileId}`}
                alt={entrepreneurSummary.fullName}
                className="h-11 w-11 rounded-xl border border-[#E2E8F0] object-cover"
              />
            ) : (
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                {entrepreneurSummary.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-[#0F172A]">{entrepreneurSummary.fullName}</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="h-2.5 w-2.5" /> Verified Identity
                </span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                {entrepreneurSummary.designation} · {entrepreneurSummary.qualification}
                {entrepreneurSummary.experienceYears !== null
                  ? ` · ${entrepreneurSummary.experienceYears} yrs exp`
                  : ""}{" "}
                · {entrepreneurSummary.email}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-[#64748B]">
            Auto-linked from your verified profile
          </span>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Sticky 4-Step Checklist */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-2">
            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Proposal Steps (4)
            </p>
            {PROPOSAL_STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    setStep(s.num);
                    setError(null);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    isCurrent
                      ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                      : "border-transparent text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${
                      isCurrent
                        ? "bg-[#F43F5E] text-white"
                        : isDone
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-slate-100 text-[#64748B]"
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">
                      {s.num}. {s.title}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {isCurrent ? "Current step" : isDone ? "Completed" : "Upcoming"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Form Panel */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 space-y-5">
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* STEP 1 — BUSINESS INFORMATION */}
            {step === 1 ? (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">1. Business Information</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Provide the core details of the venture or business for this proposal.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Business or Venture Name <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.businessName}
                      onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
                      placeholder="e.g. Bloom Artisan Bakery"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Business Category <span className="text-[#F43F5E]">*</span>
                    </label>
                    <select
                      value={form.categorySelect}
                      onChange={(e) => setForm((f) => ({ ...f, categorySelect: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      {ENTREPRENEUR_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="Other">Other (Custom Category)</option>
                    </select>
                  </div>

                  {form.categorySelect === "Other" ? (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#334155]">
                        Custom Business Category <span className="text-[#F43F5E]">*</span>
                      </label>
                      <input
                        type="text"
                        value={form.customCategory}
                        onChange={(e) => setForm((f) => ({ ...f, customCategory: e.target.value }))}
                        placeholder="e.g. Sustainable Packaging, Handicrafts"
                        className={INPUT_CLASS}
                      />
                    </div>
                  ) : null}

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#334155]">
                      Proposal Title <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="e.g. Expanding Organic Cold-Pressed Oils Production Unit"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Current Business Stage <span className="text-[#F43F5E]">*</span>
                    </label>
                    <select
                      value={form.stage}
                      onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      {PROPOSAL_BUSINESS_STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Business Location <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.businessLocation}
                      onChange={(e) => setForm((f) => ({ ...f, businessLocation: e.target.value }))}
                      placeholder="City, State"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Business Description <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    maxLength={3000}
                    value={form.summary}
                    onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                    placeholder="Clearly explain what your business does, who it serves, and what makes it unique..."
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Year Established <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.yearEstablished}
                      onChange={(e) => setForm((f) => ({ ...f, yearEstablished: e.target.value }))}
                      placeholder="e.g. 2023"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Website / Social <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="url"
                      value={form.website}
                      onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                      placeholder="https://..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Team Size <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={form.teamSize}
                      onChange={(e) => setForm((f) => ({ ...f, teamSize: e.target.value }))}
                      placeholder="e.g. 4 members"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 2 — BUSINESS CONCEPT & OPPORTUNITY */}
            {step === 2 ? (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">2. Business Concept &amp; Opportunity</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Concisely describe the market need, your product or service, and how it generates value.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Problem Being Addressed <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.problem}
                    onChange={(e) => setForm((f) => ({ ...f, problem: e.target.value }))}
                    placeholder="What customer pain point or market gap does your business solve?"
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Proposed Product or Solution <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.solution}
                    onChange={(e) => setForm((f) => ({ ...f, solution: e.target.value }))}
                    placeholder="Describe your product or service offering..."
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Target Customers <span className="text-[#F43F5E]">*</span>
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={form.targetMarket}
                      onChange={(e) => setForm((f) => ({ ...f, targetMarket: e.target.value }))}
                      placeholder="Who are your primary customers or buyer segments?"
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Revenue or Business Model <span className="text-[#F43F5E]">*</span>
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={form.businessModel}
                      onChange={(e) => setForm((f) => ({ ...f, businessModel: e.target.value }))}
                      placeholder="How does the business earn revenue (e.g. direct sales, subscriptions, B2B)?"
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Current Business Progress <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={form.overview}
                      onChange={(e) => setForm((f) => ({ ...f, overview: e.target.value }))}
                      placeholder="Any milestones, pilot customers, or traction achieved so far..."
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Growth Plans <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={form.projections}
                      onChange={(e) => setForm((f) => ({ ...f, projections: e.target.value }))}
                      placeholder="Key growth goals for the next 12-24 months..."
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 3 — FUNDING REQUIREMENTS */}
            {step === 3 ? (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">3. Funding Requirements</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Specify your capital requirement and how the funds will be utilized. Bank details are not required here.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Funding Amount Required (₹) <span className="text-[#F43F5E]">*</span>
                    </label>
                    <input
                      type="number"
                      min={1000}
                      value={form.fundingInr}
                      onChange={(e) => setForm((f) => ({ ...f, fundingInr: e.target.value }))}
                      placeholder="e.g. 250000"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Preferred Funding Arrangement
                    </label>
                    <select
                      value={form.investmentApproach}
                      onChange={(e) => setForm((f) => ({ ...f, investmentApproach: e.target.value }))}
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

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Purpose of Funding <span className="text-[#F43F5E]">*</span>
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {FUNDING_PURPOSES.map((purpose) => {
                      const active = form.fundingPurposes.includes(purpose);
                      return (
                        <button
                          key={purpose}
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              fundingPurposes: active
                                ? f.fundingPurposes.filter((p) => p !== purpose)
                                : [...f.fundingPurposes, purpose],
                            }))
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                              : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                          }`}
                        >
                          {purpose}
                        </button>
                      );
                    })}
                  </div>
                  {form.fundingPurposes.includes("Other") ? (
                    <input
                      type="text"
                      value={form.customPurpose}
                      onChange={(e) => setForm((f) => ({ ...f, customPurpose: e.target.value }))}
                      placeholder="Specify custom funding purpose"
                      className={INPUT_CLASS}
                    />
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155]">
                    Proposed Fund Utilization <span className="text-[#F43F5E]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.useOfFunds}
                    onChange={(e) => setForm((f) => ({ ...f, useOfFunds: e.target.value }))}
                    placeholder="Break down how the requested funding will be allocated..."
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Current Monthly Revenue (₹) <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.currentRevenueInr}
                      onChange={(e) => setForm((f) => ({ ...f, currentRevenueInr: e.target.value }))}
                      placeholder="0 for pre-revenue"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Expected Monthly Revenue (₹) <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.expectedMonthlyRevenueInr}
                      onChange={(e) => setForm((f) => ({ ...f, expectedMonthlyRevenueInr: e.target.value }))}
                      placeholder="e.g. 50000"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155]">
                      Existing Capital (₹) <span className="text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.existingInvestmentInr}
                      onChange={(e) => setForm((f) => ({ ...f, existingInvestmentInr: e.target.value }))}
                      placeholder="0"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* STEP 4 — PITCH DECK, SUPPORTING DOCUMENTS & REVIEW */}
            {step === 4 ? (
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#0F172A]">4. Pitch Deck, Documents &amp; Review</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Upload your Business Pitch Deck and review your complete proposal before submitting for Admin review.
                  </p>
                </div>

                {/* Pitch Deck Upload */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Business Pitch Deck <span className="text-[#F43F5E]">*</span>
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        PDF, PPT, PPTX or image slides (max 50 MB). Reviewed by Admin and eligible verified Investors.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {form.pitchDeckFileId ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc({ fileId: form.pitchDeckFileId, title: "Business Pitch Deck" })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, pitchDeckFileId: "" }))}
                            className="inline-flex items-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                            aria-label="Remove pitch deck"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : null}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] transition">
                        <UploadCloud className="h-3.5 w-3.5" />
                        <span>
                          {uploading === "pitchDeck"
                            ? "Uploading..."
                            : form.pitchDeckFileId
                              ? "Replace Pitch Deck"
                              : "Upload Pitch Deck"}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.ppt,.pptx,image/png,image/jpeg,image/webp"
                          className="hidden"
                          disabled={uploading === "pitchDeck"}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, "pitchDeck");
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Optional Supporting Docs & Showcase Photos */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">Supporting Documents (Optional)</p>
                      <label className="cursor-pointer text-xs font-semibold text-[#F43F5E] hover:underline">
                        {uploading === "supporting" ? "Uploading..." : "+ Add Document"}
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg"
                          className="hidden"
                          disabled={uploading === "supporting"}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, "supporting");
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Registration certificate, GST, product catalogue, or licenses (only if applicable).
                    </p>
                    {form.supportingDocIds.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {form.supportingDocIds.map((fid, idx) => (
                          <div
                            key={fid}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#334155]"
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewDoc({ fileId: fid, title: `Supporting Doc ${idx + 1}` })}
                              className="hover:text-[#F43F5E]"
                            >
                              Doc #{idx + 1}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  supportingDocIds: f.supportingDocIds.filter((x) => x !== fid),
                                }))
                              }
                              className="text-[#94A3B8] hover:text-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">Business Showcase Photos (Optional)</p>
                      <label className="cursor-pointer text-xs font-semibold text-[#F43F5E] hover:underline">
                        {uploading === "image" ? "Uploading..." : "+ Add Photo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          disabled={uploading === "image" || form.imageFileIds.length >= 5}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadFile(f, "image");
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#64748B]">Up to 5 product or venture photos.</p>
                    {form.imageFileIds.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {form.imageFileIds.map((fid) => (
                          <div key={fid} className="relative h-14 w-14 overflow-hidden rounded-lg border border-[#E2E8F0]">
                            <img src={`/api/files/${fid}`} alt="Showcase" className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  imageFileIds: f.imageFileIds.filter((x) => x !== fid),
                                }))
                              }
                              className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-red-600 shadow-xs"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Proposal Preview Summary */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Proposal Review Summary
                    </h3>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F43F5E] hover:underline"
                    >
                      <Pencil className="h-3 w-3" /> Edit Business Info
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Proposal Title</p>
                      <p className="font-semibold text-[#0F172A]">{form.title || "Not Provided"}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Business / Venture</p>
                      <p className="font-semibold text-[#0F172A]">
                        {form.businessName || "—"} · {resolvedCategory} ({form.stage})
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Funding Required</p>
                      <p className="font-bold text-[#F43F5E]">
                        ₹{Number(form.fundingInr || 0).toLocaleString("en-IN")} ({form.investmentApproach})
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Pitch Deck</p>
                      <p className="font-semibold text-[#0F172A]">
                        {form.pitchDeckFileId ? "Uploaded & Attached" : "Required — Missing"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center gap-2">
                {step > 1 ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setStep((s) => Math.max(1, s - 1));
                      setError(null);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => saveOrSubmit(false)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <Save className="h-3.5 w-3.5" /> {pending ? "Saving..." : "Save Draft"}
                </button>
              </div>

              <div>
                {step < 4 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const msg = validateStep(step);
                      if (msg) {
                        setError(msg);
                        return;
                      }
                      setError(null);
                      setStep((s) => Math.min(4, s + 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
                  >
                    Continue <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => saveOrSubmit(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" /> {pending ? "Submitting..." : "Submit Proposal for Review"}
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

      {/* Proposal Submitted Success Popup */}
      {submittedSuccess ? (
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
              <h3 className="text-lg font-bold text-[#0F172A]">Proposal Submitted!</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your business proposal has been submitted for administrator review. You will be notified once it is approved.
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/entrepreneur/proposals")}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              View My Proposals
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
