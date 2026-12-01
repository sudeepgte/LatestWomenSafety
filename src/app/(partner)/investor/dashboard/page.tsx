import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock3, Compass, Handshake, IndianRupee } from "lucide-react";
import { InvestorShell } from "@/components/investor/investor-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { getInvestorDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Investor Dashboard | Fight D Fear",
};

export default async function InvestorDashboardPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/investor/complete-profile");
  }

  const data = await getInvestorDashboardData(user.id);
  const { stats, transactions, recentPublished } = data;

  const cards = [
    { label: "Profile Verification", value: "APPROVED", icon: CheckCircle2, tone: "text-[#16A36A]" },
    { label: "Interests Submitted", value: String(stats.interestsSubmitted), icon: Compass, tone: "text-[#E91E63]" },
    { label: "Interests Under Review", value: String(stats.interestsUnderReview), icon: Clock3, tone: "text-[#F59E0B]" },
    { label: "Approved Introductions", value: String(stats.approvedIntroductions), icon: Handshake, tone: "text-[#16A36A]" },
    { label: "Active Discussions", value: String(stats.activeDiscussions), icon: Clock3, tone: "text-[#2563EB]" },
    { label: "Total Investment Initiated", value: formatPaise(stats.totalInitiatedMinor), icon: IndianRupee, tone: "text-[#172033]" },
    { label: "Total Verified Investment", value: formatPaise(stats.totalVerifiedMinor), icon: IndianRupee, tone: "text-[#16A36A]" },
    { label: "Completed Investments", value: String(stats.completedInvestments), icon: CheckCircle2, tone: "text-[#16A36A]" },
  ];

  return (
    <InvestorShell>
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#fecdd3] bg-[#FFF1F5] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#fecdd3] bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#E91E63]">
                  VERIFIED INVESTOR
                </span>
                <StatusBadge status={workspace.verification.status} />
              </div>
              <h1 className="mt-2 text-xl font-bold text-[#172033] sm:text-2xl">
                {workspace.profile.organization.organizationName || user.name}
              </h1>
              <p className="mt-1 text-xs text-[#64748B]">
                {workspace.profile.organization.investorType} · Discover admin-approved women-led ventures.
              </p>
            </div>
            <Link
              href="/investor/marketplace"
              className="rounded-full bg-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
            >
              Explore Opportunities
            </Link>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="rounded-2xl border border-[#E8EAF0] bg-white p-4 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">{c.label}</span>
                  <Icon className={`h-4 w-4 ${c.tone}`} />
                </div>
                <p className="mt-2 text-xl font-bold text-[#172033]">{c.value}</p>
              </div>
            );
          })}
        </div>

        {/* My Investments Table */}
        <section className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172033]">My Investments</h2>
            <Link href="/investor/investments" className="text-xs font-semibold text-[#E91E63] hover:underline">
              View All
            </Link>
          </div>
          {transactions.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748B]">No investments initiated yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E8EAF0] text-[#64748B]">
                    <th className="py-2 pr-4">Business</th>
                    <th className="py-2 pr-4">Proposal</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Agreement</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EAF0]">
                  {transactions.slice(0, 5).map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-4 font-semibold">{t.proposal.entrepreneur.businessName}</td>
                      <td className="py-2.5 pr-4">{t.proposal.title}</td>
                      <td className="py-2.5 pr-4 font-semibold">{formatPaise(t.amountMinor)}</td>
                      <td className="py-2.5 pr-4">{t.agreement.investmentType}</td>
                      <td className="py-2.5 pr-4"><StatusBadge status={t.agreement.status} /></td>
                      <td className="py-2.5 pr-4"><StatusBadge status={t.status} /></td>
                      <td className="py-2.5 pr-4 text-[#64748B]">{formatWhen(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Latest Opportunities */}
        <section className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-base font-bold text-[#172033]">Latest Published Opportunities</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentPublished.map((p) => (
              <Link
                key={p.id}
                href={`/investor/proposal/${p.id}`}
                className="rounded-2xl border border-[#E8EAF0] p-4 transition hover:border-[#fecdd3] hover:bg-[#FFF1F5]/30"
              >
                <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[10px] font-bold text-[#E91E63]">
                  {p.category || p.entrepreneur.category}
                </span>
                <h3 className="mt-2 font-bold text-[#172033]">{p.title}</h3>
                <p className="text-xs text-[#64748B]">{p.businessName || p.entrepreneur.businessName}</p>
                <p className="mt-2 text-sm font-bold text-[#E91E63]">{formatPaise(p.fundingMinor)}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </InvestorShell>
  );
}
