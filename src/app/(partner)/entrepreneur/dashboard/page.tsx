import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  IndianRupee,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrepreneur Dashboard | Fight D Fear",
};

function PinkStatusBadge({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  const isPositive = ["APPROVED", "PUBLISHED", "FUNDED", "SETTLED"].includes(status);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        isPositive
          ? "border-[#F5DCE6] bg-[#FFF1F5] text-[#E91E63]"
          : "border-[#FCE4EC] bg-[#FFF9FB] text-[#B76E8A]"
      }`}
    >
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      {label}
    </span>
  );
}

export default async function EntrepreneurDashboardPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);

  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const dashboard = await getEntrepreneurDashboardData(user.id);
  const { profile, assessment, verification } = workspace;
  const { stats, proposals } = dashboard;

  const cards = [
    {
      label: "Profile Verification",
      value: verification.status,
      icon: ShieldCheck,
      accentIcon: CheckCircle2,
      iconBg: "from-[#F43F85] to-[#E91E63]",
      waveFill: "#FCE4EC",
    },
    {
      label: "Total Proposals",
      value: String(stats.totalProposals),
      icon: FileText,
      accentIcon: TrendingUp,
      iconBg: "from-[#F43F85] to-[#E91E63]",
      waveFill: "#FCE4EC",
    },
    {
      label: "Approved Proposals",
      value: String(stats.approvedProposals),
      icon: CheckCircle2,
      accentIcon: CheckCircle2,
      iconBg: "from-[#EC4899] to-[#F43F85]",
      waveFill: "#FFF1F5",
    },
    {
      label: "Pending Proposals",
      value: String(stats.pendingProposals),
      icon: Clock3,
      accentIcon: Clock3,
      iconBg: "from-[#F9A8D4] to-[#F472B6]",
      waveFill: "#FFF1F5",
    },
    {
      label: "Total Funding Required",
      value: formatPaise(stats.totalFundingRequiredMinor),
      icon: IndianRupee,
      accentIcon: IndianRupee,
      iconBg: "from-[#FCE4EC] to-[#F8BBD0]",
      iconText: "text-[#E91E63]",
      waveFill: "#FCE4EC",
    },
    {
      label: "Verified Funding Received",
      value: formatPaise(stats.totalVerifiedFundingMinor),
      icon: IndianRupee,
      accentIcon: IndianRupee,
      iconBg: "from-[#FCE4EC] to-[#F8BBD0]",
      iconText: "text-[#E91E63]",
      waveFill: "#FFF1F5",
    },
    {
      label: "Pending Funding",
      value: formatPaise(stats.pendingFundingMinor),
      icon: IndianRupee,
      accentIcon: Clock3,
      iconBg: "from-[#FCE4EC] to-[#F8BBD0]",
      iconText: "text-[#E91E63]",
      waveFill: "#FFF1F5",
    },
    {
      label: "Completed Transactions",
      value: String(stats.completedTransactions),
      icon: CheckCircle2,
      accentIcon: CheckCircle2,
      iconBg: "from-[#F43F85] to-[#E91E63]",
      waveFill: "#FCE4EC",
    },
  ];

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        {/* Blush-Pink Business Profile Banner */}
        <section className="relative overflow-hidden rounded-[20px] border border-[#F5DCE6] bg-gradient-to-r from-[#FFF1F5] via-[#FCE4EC] to-[#F9D5E5] p-6 shadow-[0_8px_28px_rgba(233,30,99,0.08)]">
          {/* Subtle decorative women-focused silhouette & botanical SVG on right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 160"
            className="pointer-events-none absolute right-16 top-0 hidden h-full w-80 opacity-45 md:block"
          >
            <circle cx="235" cy="72" r="56" fill="#F8BBD0" opacity="0.45" />
            <path
              d="M210,160 C212,126 220,108 232,100 C222,90 220,72 228,58 C236,44 256,42 268,54 C280,66 284,88 274,108 C286,120 292,138 292,160 Z"
              fill="#F43F85"
              opacity="0.35"
            />
            <path
              d="M175,160 C182,136 196,120 212,114 C205,134 202,148 202,160 Z"
              fill="#E91E63"
              opacity="0.22"
            />
            <path
              d="M286,142 C298,128 312,122 325,124 C316,136 304,146 286,148 Z"
              fill="#E91E63"
              opacity="0.2"
            />
          </svg>

          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-[#F5DCE6] bg-white/90 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E91E63]">
                  WOMEN ENTREPRENEURS
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#F5DCE6] bg-white/90 px-3 py-0.5 text-[11px] font-semibold text-[#E91E63]">
                  <CheckCircle2 className="h-3 w-3" />
                  Profile Verified
                </span>
              </div>

              <h2 className="mt-3 truncate text-2xl font-extrabold tracking-tight text-[#5C1634] sm:text-3xl">
                {profile.business.businessName || user.name}
              </h2>
              <p className="mt-1.5 text-xs font-medium text-[#8E4463] sm:text-sm">
                {profile.business.category || "Women-Led Venture"} · Manage proposals, admin-mediated introductions, and
                verified funding.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/entrepreneur/profile"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5DCE6] bg-white px-4 py-2.5 text-xs font-semibold text-[#5C1634] shadow-xs transition hover:bg-[#FFF9FB]"
              >
                <UserRound className="h-3.5 w-3.5 text-[#E91E63]" />
                Profile ({assessment.percentage}%)
              </Link>
              <Link
                href="/entrepreneur/proposal/create"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F43F85] to-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(233,30,99,0.28)] transition hover:opacity-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Proposal
              </Link>
            </div>
          </div>
        </section>

        {/* 8 Metric Cards (4 columns × 2 rows) */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            const Accent = card.accentIcon;
            return (
              <article
                key={card.label}
                className="relative overflow-hidden rounded-2xl border border-[#F5DCE6] bg-white p-4 shadow-[0_4px_18px_rgba(233,30,99,0.05)] transition hover:border-[#F43F85]/50"
              >
                {/* Decorative soft wave at bottom right */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 44"
                  className="pointer-events-none absolute bottom-0 right-0 h-11 w-44 opacity-80"
                >
                  <path
                    d="M0,38 C45,14 95,40 135,20 C155,10 168,18 180,8 L180,44 L0,44 Z"
                    fill={card.waveFill}
                  />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${card.iconBg} ${card.iconText || "text-white"} shadow-xs`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#B76E8A]">{card.label}</p>
                      <p className="mt-1 truncate text-xl font-extrabold tracking-tight text-[#5C1634]">
                        {card.value}
                      </p>
                    </div>
                  </div>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF1F5] text-[#E91E63]">
                    <Accent className="h-3 w-3" />
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        {/* My Business Proposals Card */}
        <section className="rounded-[20px] border border-[#F5DCE6] bg-white p-5 shadow-[0_6px_22px_rgba(233,30,99,0.05)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FCE4EC] text-[#E91E63]">
                <BriefcaseBusiness className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-[#5C1634]">My Business Proposals</h2>
            </div>
            <Link
              href="/entrepreneur/proposals"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E91E63] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {proposals.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#F5DCE6] bg-[#FFF9FB] p-6 text-center text-sm text-[#B76E8A]">
              No proposals yet. Click <strong className="text-[#E91E63]">Create Proposal</strong> above to submit your
              first business pitch.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="rounded-xl bg-[#FFF9FB] text-[#B76E8A]">
                    <th className="rounded-l-xl px-3 py-3 font-semibold">Proposal Title</th>
                    <th className="px-3 py-3 font-semibold">Category</th>
                    <th className="px-3 py-3 font-semibold">Funding Required</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Interests</th>
                    <th className="px-3 py-3 font-semibold">Funding Progress</th>
                    <th className="rounded-r-xl px-3 py-3 font-semibold">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5DCE6]">
                  {proposals.map((p) => {
                    const pct =
                      p.fundingMinor > 0 ? Math.min(100, Math.round((p.fundedMinor / p.fundingMinor) * 100)) : 0;
                    return (
                      <tr key={p.id} className="transition hover:bg-[#FFF9FB]">
                        <td className="px-3 py-3.5 font-bold text-[#5C1634]">{p.title}</td>
                        <td className="px-3 py-3.5 text-[#8E4463]">
                          {p.category || profile.business.category}
                        </td>
                        <td className="px-3 py-3.5 font-semibold text-[#5C1634]">
                          {formatPaise(p.fundingMinor)}
                        </td>
                        <td className="px-3 py-3.5">
                          <PinkStatusBadge status={p.status} />
                        </td>
                        <td className="px-3 py-3.5 font-semibold text-[#5C1634]">{p._count.interests}</td>
                        <td className="px-3 py-3.5">
                          <div className="w-32">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FCE4EC]">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#F43F85] to-[#E91E63]"
                                style={{ width: `${Math.max(pct, p.fundedMinor > 0 ? 4 : 0)}%` }}
                              />
                            </div>
                            <span className="mt-1 block text-[11px] font-medium text-[#B76E8A]">
                              {formatPaise(p.fundedMinor)} ({pct}%)
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-[#8E4463]">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 text-[#E91E63]" />
                            {formatWhen(p.updatedAt)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </EntrepreneurShell>
  );
}
