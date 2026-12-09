"use client";

import Link from "next/link";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  FileText,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  Lock,
  MapPin,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { formatWhen } from "@/lib/time";

type InvestorVerificationStatusProps = {
  portraitFileId: string;
  fullName: string;
  designation: string;
  investorType: string;
  organizationName: string;
  locationSummary: string;
  completionPercentage: number;
  documentsCount: number;
  verificationStatus: string;
  submittedAt: string | Date | null;
  onViewSubmittedProfile: () => void;
};

const UPCOMING_FEATURES = [
  {
    title: "Investor Dashboard",
    desc: "Monitor verified women-led opportunities and track your active interests.",
    icon: LayoutDashboard,
  },
  {
    title: "Explore Opportunities",
    desc: "Discover admin-approved business proposals aligned with your preferences.",
    icon: Compass,
  },
  {
    title: "Shortlisted Proposals",
    desc: "Bookmark promising ventures and review pitch decks anytime.",
    icon: Bookmark,
  },
  {
    title: "My Interests",
    desc: "Track administrator-mediated introductions and discussion requests.",
    icon: Handshake,
  },
  {
    title: "My Investments",
    desc: "View recorded agreements and milestone tracking once coordinated.",
    icon: TrendingUp,
  },
];

export function InvestorVerificationStatusView({
  portraitFileId,
  fullName,
  designation,
  investorType,
  organizationName,
  locationSummary,
  completionPercentage,
  documentsCount,
  verificationStatus,
  submittedAt,
  onViewSubmittedProfile,
}: InvestorVerificationStatusProps) {
  const initials = (fullName || "I").slice(0, 2).toUpperCase();

  const stages = [
    { step: 1, title: "Account Registration", statusText: "Completed", state: "done" as const },
    { step: 2, title: "Profile Completion", statusText: "Completed", state: "done" as const },
    {
      step: 3,
      title: "Administrator Verification",
      statusText: verificationStatus === "APPROVED" ? "Approved" : "Pending Admin Review",
      state: verificationStatus === "APPROVED" ? ("done" as const) : ("active" as const),
    },
    {
      step: 4,
      title: "Account Activation",
      statusText: verificationStatus === "APPROVED" ? "Activated" : "Awaiting Approval",
      state: verificationStatus === "APPROVED" ? ("done" as const) : ("upcoming" as const),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Confirmation Header */}
      <section className="rounded-2xl border border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] via-white to-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-bold text-amber-800">
                <Clock className="h-3 w-3" /> Pending Admin Verification
              </span>
              <h1 className="mt-2 text-xl font-bold text-[#0F172A] sm:text-2xl">
                Profile Submitted Successfully
              </h1>
              <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
                Your Investor profile has been submitted for administrator verification.
                {submittedAt ? ` Submitted on ${formatWhen(submittedAt)}.` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onViewSubmittedProfile}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Eye className="h-3.5 w-3.5" /> View Submitted Profile
            </button>
            <Link
              href="/support"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] transition"
            >
              <HelpCircle className="h-3.5 w-3.5" /> Contact Support
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Verification Journey Timeline */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-sm font-bold text-[#0F172A]">Verification Journey</h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Our administration team reviews your credentials and documents before unlocking private proposal discovery.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {stages.map((s) => (
            <div
              key={s.step}
              className={`rounded-xl border p-4 ${
                s.state === "done"
                  ? "border-emerald-200 bg-emerald-50/50"
                  : s.state === "active"
                    ? "border-amber-200 bg-amber-50/60"
                    : "border-[#E2E8F0] bg-[#F8FAFC]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#64748B]">STEP {s.step}</span>
                {s.state === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : s.state === "active" ? (
                  <Clock className="h-4 w-4 text-amber-600" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[#94A3B8]" />
                )}
              </div>
              <p className="mt-2 text-xs font-bold text-[#0F172A]">{s.title}</p>
              <p
                className={`mt-0.5 text-[11px] font-semibold ${
                  s.state === "done"
                    ? "text-emerald-700"
                    : s.state === "active"
                      ? "text-amber-800"
                      : "text-[#64748B]"
                }`}
              >
                {s.statusText}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Profile & Documents Summary + What Unlocks Next */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-[#0F172A]">
            Submitted Profile Summary
          </h2>
          <div className="flex items-center gap-3.5">
            {portraitFileId ? (
              <img
                src={`/api/files/${portraitFileId}`}
                alt={fullName}
                className="h-14 w-14 rounded-2xl border border-[#E2E8F0] object-cover"
              />
            ) : (
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF1F2] text-base font-bold text-[#F43F5E]">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0F172A]">{fullName}</p>
              <p className="truncate text-xs text-[#64748B]">
                {designation || investorType}
                {organizationName ? ` · ${organizationName}` : ""}
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Location
              </span>
              <span className="font-semibold text-[#0F172A]">{locationSummary || "Not Provided"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" /> Documents Attached
              </span>
              <span className="font-semibold text-[#0F172A]">{documentsCount} uploaded</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Profile Completion</span>
              <span className="font-bold text-emerald-700">{completionPercentage}%</span>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#64748B]">
            <strong>What happens next:</strong> An administrator will review your identity and Investor profile. You will receive an in-app and email notification once your account is approved.
          </p>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Features Unlocking Upon Approval</h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B]">
              <Lock className="h-3 w-3" /> Restricted until approved
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {UPCOMING_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFF1F2] text-[#F43F5E]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <p className="text-xs font-bold text-[#0F172A]">{f.title}</p>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B]">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
