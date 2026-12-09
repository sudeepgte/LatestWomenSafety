"use client";

import Link from "next/link";
import {
  Award,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  FileText,
  FolderKanban,
  Handshake,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  MapPin,
  Receipt,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { formatWhen } from "@/lib/time";

type VerificationStatusViewProps = {
  portraitFileId: string;
  fullName: string;
  designation: string;
  businessName: string;
  category: string;
  experienceYears: string;
  locationSummary: string;
  completionPercentage: number;
  documentsCount: number;
  galleryCount: number;
  verificationStatus: string;
  submittedAt: string | Date | null;
  onViewSubmittedProfile: () => void;
};

const UPCOMING_FEATURES = [
  {
    title: "Entrepreneur Dashboard",
    desc: "Track venture readiness, proposals, and investor activity.",
    icon: LayoutDashboard,
  },
  {
    title: "Create Proposal",
    desc: "Publish structured funding pitches for verified investors.",
    icon: FilePlus2,
  },
  {
    title: "My Proposals",
    desc: "Manage draft, under-review, and approved pitch proposals.",
    icon: FolderKanban,
  },
  {
    title: "Investor Interests",
    desc: "Review admin-mediated investor expressions and consents.",
    icon: Handshake,
  },
  {
    title: "Funding Progress",
    desc: "Monitor committed funding milestones and agreements.",
    icon: TrendingUp,
  },
  {
    title: "Transactions",
    desc: "View audit-ready disbursement and settlement records.",
    icon: Receipt,
  },
];

export function EntrepreneurVerificationStatusView({
  portraitFileId,
  fullName,
  designation,
  businessName,
  category,
  experienceYears,
  locationSummary,
  completionPercentage,
  documentsCount,
  galleryCount,
  verificationStatus,
  submittedAt,
  onViewSubmittedProfile,
}: VerificationStatusViewProps) {
  const initials = (fullName || businessName || "E").slice(0, 2).toUpperCase();

  const stages = [
    {
      step: 1,
      title: "Account Registration",
      statusText: "Completed",
      state: "done" as const,
    },
    {
      step: 2,
      title: "Profile Submission",
      statusText: "Completed",
      state: "done" as const,
    },
    {
      step: 3,
      title: "Administrator Verification",
      statusText: "Pending Review",
      state: "current" as const,
    },
    {
      step: 4,
      title: "Account Activation",
      statusText: "Awaiting Approval",
      state: "upcoming" as const,
    },
  ];

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {/* 1. Premium Submission Success Section */}
      <section className="rounded-3xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2] via-white to-[#FFF5F7] p-5 shadow-xs sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-emerald-200 bg-emerald-50 text-[#059669] shadow-2xs">
              <CheckCircle2 className="h-6 w-6" />
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-bold text-amber-800">
                  <Clock className="h-3.5 w-3.5" />
                  Pending Admin Verification
                </span>
                <span className="rounded-full border border-[#FECDD3] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                  Status: {verificationStatus.replaceAll("_", " ")}
                </span>
              </div>

              <h1 className="text-xl font-black tracking-tight text-[#0F172A] sm:text-2xl">
                Profile Submitted Successfully!
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-[#334155] sm:text-sm">
                Your Entrepreneur profile has been successfully submitted to the Fight D Fear verification team.
              </p>

              {submittedAt ? (
                <p className="text-xs font-semibold text-[#64748B]">
                  Submitted on: <span className="text-[#0F172A]">{formatWhen(submittedAt)}</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onViewSubmittedProfile}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#E11D48] transition"
            >
              <Eye className="h-4 w-4" />
              View Submitted Profile
            </button>
            <Link
              href="/support"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              <HelpCircle className="h-4 w-4 text-[#64748B]" />
              Contact Support
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Application Verification Journey */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Application Verification Journey</h2>
            <p className="text-xs text-[#64748B]">Live progress of your Fight D Fear Entrepreneur verification.</p>
          </div>
          <span className="rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#E11D48]">
            Stage 3 of 4
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-4">
          {stages.map((st, idx) => (
            <div key={st.step} className="relative flex md:flex-col items-start gap-3">
              {idx < stages.length - 1 ? (
                <div
                  aria-hidden="true"
                  className={`hidden md:block absolute top-4 left-9 right-0 h-0.5 ${
                    st.state === "done" ? "bg-emerald-300" : "bg-slate-200"
                  }`}
                />
              ) : null}

              <div
                className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-black ${
                  st.state === "done"
                    ? "border-emerald-200 bg-emerald-50 text-[#059669]"
                    : st.state === "current"
                      ? "border-amber-300 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-slate-50 text-[#94A3B8]"
                }`}
              >
                {st.state === "done" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : st.state === "current" ? (
                  <Clock className="h-4 w-4" />
                ) : (
                  st.step
                )}
              </div>

              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0F172A]">{st.title}</p>
                <p
                  className={`mt-0.5 text-[11px] font-semibold ${
                    st.state === "done"
                      ? "text-[#059669]"
                      : st.state === "current"
                        ? "text-amber-700"
                        : "text-[#64748B]"
                  }`}
                >
                  {st.statusText}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Business Profile Summary & What Happens Next (Balanced 2-Column Layout) */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">Entrepreneur Business Profile Summary</h2>
            <button
              type="button"
              onClick={onViewSubmittedProfile}
              className="text-xs font-bold text-[#E11D48] hover:underline"
            >
              View Full Profile →
            </button>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {portraitFileId ? (
              <img
                src={`/api/files/${portraitFileId}`}
                alt={fullName || "Entrepreneur portrait"}
                className="h-16 w-16 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
              />
            ) : (
              <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-lg font-black text-[#E11D48]">
                {initials}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <h3 className="text-base font-extrabold text-[#0F172A] [overflow-wrap:anywhere]">
                {businessName || fullName || "Entrepreneur Venture"}
              </h3>
              <p className="text-xs font-semibold text-[#E11D48]">
                {fullName}
                {designation ? ` · ${designation}` : ""}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                {category ? (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {category}
                  </span>
                ) : null}
                {experienceYears !== "" ? (
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {experienceYears} yrs experience
                  </span>
                ) : null}
                {locationSummary ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                    {locationSummary}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-[#F8FAFC] p-3.5 border border-[#E2E8F0] text-center">
            <div>
              <p className="text-[11px] font-semibold text-[#64748B]">Readiness</p>
              <p className="mt-0.5 text-sm font-black text-[#0F172A]">{completionPercentage}%</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#64748B]">Documents</p>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-black text-[#0F172A]">
                <FileText className="h-3.5 w-3.5 text-[#F43F5E]" />
                {documentsCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#64748B]">Showcase</p>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-black text-[#0F172A]">
                <ImageIcon className="h-3.5 w-3.5 text-[#F43F5E]" />
                {galleryCount}/5
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
              <span>Profile Completion</span>
              <span className="font-bold text-[#E11D48]">{completionPercentage}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FFE4E6]">
              <div
                className="h-full rounded-full bg-[#F43F5E]"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-[#0F172A]">What Happens Next?</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-[#0F172A]">Application Review</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                  Our verification team reviews your professional information, business details, and submitted documents.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-[#0F172A]">Verification Update</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                  You will receive a notification when your application status changes or additional information is required.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                <LayoutDashboard className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-[#0F172A]">Workspace Activation</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                  Once approved, you can access your Entrepreneur workspace, create proposals, and explore eligible investor opportunities.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Upcoming Workspace Features */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Upcoming Workspace Features</h2>
            <p className="text-xs text-[#64748B]">These tools unlock automatically after administrator approval.</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-bold text-[#64748B]">
            <Lock className="h-3 w-3" />
            Locked Until Approval
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {UPCOMING_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white border border-[#E2E8F0] text-[#E11D48]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs font-bold text-[#0F172A]">{feat.title}</h3>
                    <Lock className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
