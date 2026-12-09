import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Compass,
  FileText,
  Handshake,
  ShieldCheck,
} from "lucide-react";
import { InvestorShell } from "@/components/investor/investor-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getInvestorDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Investor Dashboard",
};

export default async function InvestorDashboardPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/investor/complete-profile");
  }

  const data = await getInvestorDashboardData(user.id);
  const { stats, interests, recentPublished } = data;
  const { profile, notifications } = workspace;

  const cards = [
    {
      label: "Available Approved Proposals",
      value: String(stats.availableProposals),
      sub: "Verified women-led ventures",
      icon: FileText,
      iconBg: "bg-[#FFF1F2] text-[#F43F5E]",
      href: "/investor/marketplace",
    },
    {
      label: "Saved Opportunities",
      value: String(stats.savedOpportunities),
      sub: "Bookmarked proposals",
      icon: Bookmark,
      iconBg: "bg-slate-100 text-[#334155]",
      href: "/investor/shortlisted",
    },
    {
      label: "Interests Expressed",
      value: String(stats.interestsSubmitted),
      sub: "Non-binding inquiries",
      icon: Handshake,
      iconBg: "bg-emerald-50 text-emerald-600",
      href: "/investor/interests",
    },
    {
      label: "Interests Under Admin Review",
      value: String(stats.interestsUnderReview),
      sub: "Admin-coordinated review",
      icon: Clock3,
      iconBg: "bg-amber-50 text-amber-600",
      href: "/investor/interests",
    },
  ];

  return (
    <InvestorShell>
      <div className="space-y-6">
        {/* 1. Header */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" /> Private Verified Investor
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">
                  {profile.organization.investorType || "Investor"}
                  {profile.organization.organizationName ? ` · ${profile.organization.organizationName}` : ""}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-bold text-[#0F172A] sm:text-2xl">
                Investment Opportunities
              </h1>
              <p className="mt-1 text-xs text-[#64748B] sm:text-sm">
                Discover verified Entrepreneurs and explore approved business proposals aligned with your interests.
              </p>
            </div>
            <Link
              href="/investor/marketplace"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Compass className="h-4 w-4" /> Explore Opportunities
            </Link>
          </div>
        </section>

        {/* 2. KPI Statistics */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                href={c.href}
                className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3] hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${c.iconBg}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#94A3B8] transition group-hover:translate-x-0.5 group-hover:text-[#F43F5E]" />
                </div>
                <p className="mt-4 text-2xl font-bold text-[#0F172A]">{c.value}</p>
                <p className="mt-0.5 text-xs font-semibold text-[#334155]">{c.label}</p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">{c.sub}</p>
              </Link>
            );
          })}
        </section>

        {/* 3. Approved Opportunities & Admin Updates */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="lg:col-span-8 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Approved Business Proposals</h2>
                <p className="text-[11px] text-[#64748B]">
                  Proposals reviewed and approved by the Fight D Fear administration team
                </p>
              </div>
              <Link href="/investor/marketplace" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                View All →
              </Link>
            </div>

            {recentPublished.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
                <BriefcaseBusiness className="mx-auto h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 text-xs font-bold text-[#0F172A]">No approved proposals available right now</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  New women-led ventures will appear here once approved by Admin.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {recentPublished.map((p) => (
                  <Link
                    key={p.id}
                    href={`/investor/proposal/${p.id}`}
                    className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] p-4 transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]/20"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48] border border-[#FECDD3]">
                          {p.category || p.entrepreneur.category}
                        </span>
                        <span className="text-[11px] text-[#64748B]">{p.stage}</span>
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-[#0F172A] group-hover:text-[#F43F5E]">
                        {p.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {p.businessName || p.entrepreneur.businessName} · By {p.entrepreneur.user.name}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                      <span className="text-[#64748B]">Requested</span>
                      <span className="font-bold text-[#0F172A]">{formatPaise(p.fundingMinor)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <div className="lg:col-span-4 space-y-6">
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                  <Bell className="h-4 w-4 text-[#F43F5E]" /> Administrator Updates
                </h2>
                <Link href="/investor/notifications" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                  All →
                </Link>
              </div>
              {notifications.length === 0 ? (
                <p className="mt-4 text-xs text-[#64748B]">No recent administrator updates.</p>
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

            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <h2 className="text-sm font-bold text-[#0F172A]">My Recent Interests</h2>
                <Link href="/investor/interests" className="text-xs font-semibold text-[#F43F5E] hover:underline">
                  View All →
                </Link>
              </div>
              {interests.length === 0 ? (
                <p className="mt-4 text-xs text-[#64748B]">You have not expressed interest in any proposal yet.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {interests.slice(0, 3).map((item) => (
                    <div key={item.id} className="rounded-xl border border-[#E2E8F0] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A] truncate">{item.proposal.title}</span>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">{formatWhen(item.updatedAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </InvestorShell>
  );
}
