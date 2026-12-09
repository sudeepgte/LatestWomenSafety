import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FilePlus2,
  FileText,
  Handshake,
  IndianRupee,
  Layers,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrepreneur Dashboard",
};

export default async function EntrepreneurDashboardPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);

  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const dashboard = await getEntrepreneurDashboardData(user.id);
  const { profile, assessment, notifications } = workspace;
  const { stats, proposals, interests } = dashboard;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const initials = (profile.personal.fullName || user.name || "E").slice(0, 2).toUpperCase();
  const remainingFundingMinor = Math.max(0, stats.totalFundingRequiredMinor - stats.totalVerifiedFundingMinor);

  const primaryKpis = [
    {
      label: "Total Proposals",
      value: String(stats.totalProposals),
      sub: "All created pitches",
      icon: FileText,
      iconBg: "bg-[#FFF1F2] text-[#F43F5E]",
      href: "/entrepreneur/proposals",
    },
    {
      label: "Under Admin Review",
      value: String(stats.pendingProposals),
      sub: "Awaiting verification",
      icon: Clock3,
      iconBg: "bg-amber-50 text-amber-600",
      href: "/entrepreneur/proposals",
    },
    {
      label: "Approved Proposals",
      value: String(stats.approvedProposals),
      sub: "Eligible for investors",
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
      href: "/entrepreneur/proposals",
    },
    {
      label: "Investor Interests",
      value: String(interests.length),
      sub: "Admin-mediated inquiries",
      icon: Handshake,
      iconBg: "bg-slate-100 text-[#334155]",
      href: "/entrepreneur/interests",
    },
  ];

  const secondaryFinancials = [
    {
      label: "Total Funding Requested",
      value: formatPaise(stats.totalFundingRequiredMinor),
      icon: IndianRupee,
    },
    {
      label: "Confirmed Funding",
      value: formatPaise(stats.totalVerifiedFundingMinor),
      icon: TrendingUp,
    },
    {
      label: "Remaining Requirement",
      value: formatPaise(remainingFundingMinor),
      icon: Layers,
    },
    {
      label: "Recorded Transactions",
      value: String(stats.completedTransactions),
      icon: BriefcaseBusiness,
    },
  ];

  return (
    <EntrepreneurShell>
      <div className="space-y-6">
        {/* 1. Compact Premium Welcome Header */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              {profile.personal.portraitFileId ? (
                <img
                  src={`/api/files/${profile.personal.portraitFileId}`}
                  alt={profile.personal.fullName || user.name}
                  className="h-16 w-16 shrink-0 rounded-2xl border border-[#E2E8F0] object-cover"
                />
              ) : (
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-lg font-bold text-[#F43F5E]">
                  {initials}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" /> Verified Entrepreneur
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                    <CalendarDays className="h-3 w-3" /> {todayLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                    Profile {assessment.percentage}% Ready
                  </span>
                </div>

                <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                  {greeting}, {profile.personal.fullName || user.name}
                </h1>
                <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
                  {profile.personal.designation ? `${profile.personal.designation} · ` : ""}
                  Manage your business proposals, track verification progress, and coordinate funding opportunities.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/entrepreneur/profile"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] transition"
              >
                <UserRound className="h-3.5 w-3.5" /> My Profile
              </Link>
              <Link
                href="/entrepreneur/proposal/create"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#E11D48] transition"
              >
                <Plus className="h-4 w-4" /> Create Proposal
              </Link>
            </div>
          </div>
        </section>

        {/* 2. Primary KPI Statistics Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {primaryKpis.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3] hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${card.iconBg}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#94A3B8] transition group-hover:translate-x-0.5 group-hover:text-[#F43F5E]" />
                </div>
                <p className="mt-4 text-2xl font-bold text-[#0F172A]">{card.value}</p>
                <p className="mt-0.5 text-xs font-semibold text-[#334155]">{card.label}</p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">{card.sub}</p>
              </Link>
            );
          })}
        </section>

        {/* 3. Getting Started Card (when no proposals exist yet) */}
        {proposals.length === 0 ? (
          <section className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/50 p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#E11D48] border border-[#FECDD3]">
                  <FilePlus2 className="h-3.5 w-3.5" /> Getting Started
                </span>
                <h2 className="mt-2.5 text-lg font-bold text-[#0F172A]">
                  Create Your First Business Proposal
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Your personal identity is verified. Follow these steps to submit a proposal for private Investor discovery:
                </p>
              </div>
              <Link
                href="/entrepreneur/proposal/create"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
              >
                <Plus className="h-4 w-4" /> Start Proposal Wizard
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-5">
              {[
                "1. Create your business proposal",
                "2. Upload your pitch deck",
                "3. Submit for Admin review",
                "4. Receive approval updates",
                "5. Eligible for Investor discovery",
              ].map((stepText) => (
                <div
                  key={stepText}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#334155]"
                >
                  {stepText}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* 4. Middle Grid: My Business Proposals + Proposal Status & Funding Overview */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* My Business Proposals */}
          <section className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">My Business Proposals</h2>
                <p className="text-[11px] text-[#64748B]">Recent venture pitches and verification states</p>
              </div>
              <Link href="/entrepreneur/proposals" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                View All →
              </Link>
            </div>

            {proposals.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 text-xs font-bold text-[#0F172A]">No business proposals yet</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Create a structured 4-step proposal with your pitch deck to request funding.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {proposals.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3.5 hover:border-[#FECDD3] transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-xs font-bold text-[#0F172A]">{p.title}</p>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {p.businessName || "Venture"} · {p.category || "General"} · {p.stage}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-[#0F172A]">{formatPaise(p.fundingMinor)}</p>
                      <p className="text-[10px] text-[#64748B]">{formatWhen(p.updatedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Funding Overview & Recent Notifications */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <h2 className="text-sm font-bold text-[#0F172A]">Funding Overview</h2>
                <Link href="/entrepreneur/funding" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                  Details →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {secondaryFinancials.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                        <Icon className="h-3.5 w-3.5 text-[#F43F5E]" />
                        <span>{item.label}</span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[#0F172A]">{item.value}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                  <Bell className="h-4 w-4 text-[#F43F5E]" /> Recent Notifications
                </h2>
                <Link href="/entrepreneur/notifications" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                  View All →
                </Link>
              </div>
              {notifications.length === 0 ? (
                <p className="mt-4 text-xs text-[#64748B]">No recent notifications.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B] line-clamp-2">{n.body}</p>
                      <p className="mt-1 text-[10px] text-[#94A3B8]">{formatWhen(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </EntrepreneurShell>
  );
}
