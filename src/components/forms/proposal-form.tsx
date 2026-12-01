"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, FileText, Save, Send, UploadCloud, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { ENTREPRENEUR_CATEGORIES } from "@/lib/entrepreneur-profile";
import { INVESTMENT_APPROACHES, INVESTOR_BUSINESS_STAGES } from "@/lib/investor-profile";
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

function SectionHeader({ letter, title }: { letter: string; title: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-[#F1F1F1] pb-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E91E63] text-xs font-bold text-white">
        {letter}
      </span>
      <h3 className="text-sm font-bold text-[#1F2937]">{title}</h3>
    </div>
  );
}

function CharCount({ current, max }: { current: number; max: number }) {
  return (
    <span className="text-[11px] font-medium text-[#9CA3AF]">
      {current}/{max}
    </span>
  );
}

const inputCls =
  "w-full min-h-[40px] rounded-xl border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15";
const textareaCls =
  "w-full rounded-xl border border-[#EAEAEA] bg-white px-3.5 py-2.5 text-xs text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#E91E63] focus:outline-none focus:ring-2 focus:ring-[#E91E63]/15";
const labelCls = "mb-1 flex items-center justify-between text-xs font-semibold text-[#374151]";

export function ProposalForm({
  initial,
  defaultBusinessName = "",
  defaultCategory = "",
}: {
  initial?: ProposalInitial;
  defaultBusinessName?: string;
  defaultCategory?: string;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const [form, setForm] = useState({
    id: initial?.id,
    title: initial?.title || "",
    businessName: initial?.businessName || defaultBusinessName,
    category: initial?.category || defaultCategory || ENTREPRENEUR_CATEGORIES[0],
    summary: initial?.summary || "",
    overview: initial?.overview || "",
    problem: initial?.problem || "",
    solution: initial?.solution || "",
    productService: initial?.productService || "",
    targetMarket: initial?.targetMarket || "",
    businessModel: initial?.businessModel || "",
    stage: initial?.stage || "Startup",
    fundingInr: initial?.fundingMinor ? String(Math.round(initial.fundingMinor / 100)) : "",
    currentRevenueInr: initial?.currentRevenueMinor ? String(Math.round(initial.currentRevenueMinor / 100)) : "0",
    expectedMonthlyRevenueInr: initial?.expectedMonthlyRevenueMinor
      ? String(Math.round(initial.expectedMonthlyRevenueMinor / 100))
      : "",
    useOfFunds: initial?.useOfFunds || "",
    projections: initial?.projections || "",
    revenueModel: initial?.revenueModel || "",
    investmentApproach: initial?.investmentApproach || "Equity",
    allowMultipleInvestors: initial?.allowMultipleInvestors ?? true,
    team: initial?.team || "",
    pitchDeckFileId: initial?.pitchDeckFileId || "",
    supportingDocIds: initial?.supportingDocIds || [],
    imageFileIds: initial?.imageFileIds || [],
    videoUrl: initial?.videoUrl || "",
    visibility: initial?.visibility || ("PUBLIC" as "PUBLIC" | "RESTRICTED"),
  });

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
    fd.append("kind", `PROPOSAL_${target.toUpperCase()}`);
    fd.append("visibility", "PRIVATE");
    const res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "x-fdf-requested-with": "fdf" },
      body: fd,
    });
    const data = await res.json();
    if (!res.ok || data.success === false) throw new Error(data.error || "Upload failed.");
    return (data.data?.id ?? data.id) as string;
  }

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "pitchDeck" | "supporting" | "image",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(target);
    setError(null);
    try {
      const id = await uploadFile(file, target);
      if (target === "pitchDeck") setForm((f) => ({ ...f, pitchDeckFileId: id }));
      if (target === "supporting") setForm((f) => ({ ...f, supportingDocIds: [...f.supportingDocIds, id].slice(0, 10) }));
      if (target === "image") setForm((f) => ({ ...f, imageFileIds: [...f.imageFileIds, id].slice(0, 8) }));
      push("File uploaded.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setError(msg);
      push(msg, "err");
    } finally {
      setUploading(null);
      e.target.value = "";
    }
  }

  async function submitProposal(submitForReview: boolean) {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await api("/api/entrepreneur/proposals", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          fundingInr: Number(form.fundingInr),
          currentRevenueInr: Number(form.currentRevenueInr || 0),
          expectedMonthlyRevenueInr: Number(form.expectedMonthlyRevenueInr),
          submit: submitForReview,
        }),
      });
      push(submitForReview ? "Proposal submitted for Admin review!" : "Proposal draft saved.");
      router.push("/entrepreneur/proposals");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save proposal.";
      setError(msg);
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Section A: Basic Information */}
        <section className="space-y-3.5 rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <SectionHeader letter="A" title="Basic Information" />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>
                <span>
                  Proposal Title <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.title.length} max={150} />
              </label>
              <input
                maxLength={150}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Expansion of Artisanal Bakery & Cloud Kitchen"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Business Name <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <input
                maxLength={150}
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                placeholder="Enter business name"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Business Category <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputCls}
              >
                {ENTREPRENEUR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Current Business Stage <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value })}
                className={inputCls}
              >
                {INVESTOR_BUSINESS_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Business Description <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.summary.length} max={3000} />
              </label>
              <textarea
                rows={3}
                maxLength={3000}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Tell us about your business..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Business Overview <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.overview.length} max={3000} />
              </label>
              <textarea
                rows={3}
                maxLength={3000}
                value={form.overview}
                onChange={(e) => setForm({ ...form, overview: e.target.value })}
                placeholder="Provide a brief overview of your business..."
                className={textareaCls}
              />
            </div>
          </div>
        </section>

        {/* Section B: Business Details */}
        <section className="space-y-3.5 rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <SectionHeader letter="B" title="Business Details" />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>
                <span>
                  Problem Statement <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.problem.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.problem}
                onChange={(e) => setForm({ ...form, problem: e.target.value })}
                placeholder="Describe the problem you are solving..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Proposed Solution <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.solution.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.solution}
                onChange={(e) => setForm({ ...form, solution: e.target.value })}
                placeholder="Explain your solution..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Product / Service Details <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.productService.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.productService}
                onChange={(e) => setForm({ ...form, productService: e.target.value })}
                placeholder="Details about your product or service..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Target Market <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.targetMarket.length} max={1500} />
              </label>
              <textarea
                rows={2}
                maxLength={1500}
                value={form.targetMarket}
                onChange={(e) => setForm({ ...form, targetMarket: e.target.value })}
                placeholder="Describe your target market..."
                className={textareaCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>
                <span>
                  Business Model <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <input
                maxLength={1000}
                value={form.businessModel}
                onChange={(e) => setForm({ ...form, businessModel: e.target.value })}
                placeholder="e.g. D2C retail + B2B corporate subscriptions"
                className={inputCls}
              />
            </div>
          </div>
        </section>

        {/* Section C: Financial Details */}
        <section className="space-y-3.5 rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <SectionHeader letter="C" title="Financial Details" />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>
                <span>
                  Funding Required (₹) <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#E91E63]">
                  ₹
                </span>
                <input
                  type="number"
                  min={1000}
                  value={form.fundingInr}
                  onChange={(e) => setForm({ ...form, fundingInr: e.target.value })}
                  placeholder="Enter amount"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                <span>Current Monthly Revenue (₹)</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#9CA3AF]">
                  ₹
                </span>
                <input
                  type="number"
                  min={0}
                  value={form.currentRevenueInr}
                  onChange={(e) => setForm({ ...form, currentRevenueInr: e.target.value })}
                  placeholder="Enter current revenue"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                <span>
                  Expected Monthly Revenue (₹) <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#E91E63]">
                  ₹
                </span>
                <input
                  type="number"
                  min={100}
                  value={form.expectedMonthlyRevenueInr}
                  onChange={(e) => setForm({ ...form, expectedMonthlyRevenueInr: e.target.value })}
                  placeholder="Enter expected revenue"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                <span>
                  Investment Approach <span className="text-[#E91E63]">*</span>
                </span>
              </label>
              <select
                value={form.investmentApproach}
                onChange={(e) => setForm({ ...form, investmentApproach: e.target.value })}
                className={inputCls}
              >
                {INVESTMENT_APPROACHES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151]">
            <input
              type="checkbox"
              checked={form.allowMultipleInvestors}
              onChange={(e) => setForm({ ...form, allowMultipleInvestors: e.target.checked })}
              className="h-4 w-4 rounded accent-[#E91E63]"
            />
            Allow partial funding from multiple verified investors.
          </label>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>
                <span>
                  Use of Funds <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.useOfFunds.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.useOfFunds}
                onChange={(e) => setForm({ ...form, useOfFunds: e.target.value })}
                placeholder="Explain how the funds will be allocated..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Expected Growth <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.projections.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.projections}
                onChange={(e) => setForm({ ...form, projections: e.target.value })}
                placeholder="Describe expected revenue and customer growth..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Proposed Investment Terms <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.revenueModel.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.revenueModel}
                onChange={(e) => setForm({ ...form, revenueModel: e.target.value })}
                placeholder="Outline equity/debt/revenue-sharing terms (no guaranteed returns)..."
                className={textareaCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span>
                  Founder / Team Experience <span className="text-[#E91E63]">*</span>
                </span>
                <CharCount current={form.team.length} max={2000} />
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.team}
                onChange={(e) => setForm({ ...form, team: e.target.value })}
                placeholder="Tell us about your team experience..."
                className={textareaCls}
              />
            </div>
          </div>
        </section>

        {/* Section D: Documents & Media */}
        <section className="space-y-3.5 rounded-2xl border border-[#EAEAEA] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <SectionHeader letter="D" title="Documents & Media" />
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5">
              <label className="block text-xs font-semibold text-[#374151]">
                Pitch Deck <span className="text-[#E91E63]">*</span> (PDF, PPT, PPTX up to 50MB)
              </label>
              <input
                type="file"
                accept=".pdf,.ppt,.pptx"
                disabled={uploading === "pitchDeck"}
                onChange={(e) => handleUpload(e, "pitchDeck")}
                className="mt-2 w-full text-xs text-[#6B7280] file:mr-2 file:rounded-full file:border-0 file:bg-[#FFF1F5] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#E91E63]"
              />
              {form.pitchDeckFileId && (
                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-[#16A36A]">
                  <FileText className="h-3.5 w-3.5" /> Pitch Deck uploaded
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5">
              <label className="block text-xs font-semibold text-[#374151]">Supporting Documents (Optional)</label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                disabled={uploading === "supporting"}
                onChange={(e) => handleUpload(e, "supporting")}
                className="mt-2 w-full text-xs text-[#6B7280] file:mr-2 file:rounded-full file:border-0 file:bg-[#FFF1F5] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#E91E63]"
              />
              {form.supportingDocIds.length > 0 && (
                <p className="mt-2 text-xs text-[#6B7280]">{form.supportingDocIds.length} document(s) attached</p>
              )}
            </div>

            <div className="rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-3.5">
              <label className="block text-xs font-semibold text-[#374151]">Business Images (Optional)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading === "image"}
                onChange={(e) => handleUpload(e, "image")}
                className="mt-2 w-full text-xs text-[#6B7280] file:mr-2 file:rounded-full file:border-0 file:bg-[#FFF1F5] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#E91E63]"
              />
              {form.imageFileIds.length > 0 && (
                <p className="mt-2 flex items-center gap-1 text-xs font-medium text-[#16A36A]">
                  <UploadCloud className="h-3.5 w-3.5" /> {form.imageFileIds.length} image(s) uploaded
                </p>
              )}
            </div>
          </div>

          <div>
            <label className={labelCls}>Optional Video Presentation URL</label>
            <input
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              placeholder="https://youtube.com/... or https://vimeo.com/..."
              className={inputCls}
            />
          </div>
        </section>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 rounded-2xl border border-[#EAEAEA] bg-white px-5 py-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            disabled={pending}
            onClick={() => submitProposal(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-4 py-2 text-xs font-semibold text-[#374151] transition hover:border-[#E91E63] hover:text-[#E91E63] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5 text-[#E91E63]" />
            Save as Draft
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F5DCE6] bg-white px-4 py-2 text-xs font-semibold text-[#E91E63] transition hover:bg-[#FFF1F5] disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview Proposal
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => submitProposal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F43F85] to-[#E91E63] px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(233,30,99,0.25)] transition hover:opacity-95 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {pending ? "Submitting..." : "Submit Proposal"}
          </button>
        </div>
      </div>

      {/* Proposal Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
              <div>
                <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#E91E63]">
                  PROPOSAL PREVIEW
                </span>
                <h3 className="mt-1 text-lg font-bold text-[#1F2937]">{form.title || "Untitled Proposal"}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] text-[#6B7280] hover:text-[#E91E63]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#EAEAEA] p-3">
                <span className="text-[#6B7280]">Business Name</span>
                <p className="font-semibold text-[#1F2937]">{form.businessName || "—"}</p>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] p-3">
                <span className="text-[#6B7280]">Category &amp; Stage</span>
                <p className="font-semibold text-[#1F2937]">
                  {form.category} · {form.stage}
                </p>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] p-3">
                <span className="text-[#6B7280]">Funding Required</span>
                <p className="font-semibold text-[#E91E63]">₹{form.fundingInr || "0"}</p>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] p-3">
                <span className="text-[#6B7280]">Investment Approach</span>
                <p className="font-semibold text-[#1F2937]">{form.investmentApproach}</p>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] p-3 sm:col-span-2">
                <span className="text-[#6B7280]">Business Description</span>
                <p className="mt-0.5 text-[#374151]">{form.summary || "—"}</p>
              </div>
              <div className="rounded-xl border border-[#EAEAEA] p-3 sm:col-span-2">
                <span className="text-[#6B7280]">Use of Funds</span>
                <p className="mt-0.5 text-[#374151]">{form.useOfFunds || "—"}</p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="rounded-full border border-[#EAEAEA] px-4 py-2 text-xs font-semibold text-[#374151]"
              >
                Back to Edit
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setShowPreview(false);
                  submitProposal(true);
                }}
                className="rounded-full bg-[#E91E63] px-5 py-2 text-xs font-semibold text-white"
              >
                Submit Proposal
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
