import { redirect } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  IndianRupee,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { getEntrepreneurDashboardData } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Funding Progress | Fight D Fear",
};

export default async function EntrepreneurFundingPage() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/entrepreneur/profile-completion");

  const { proposals, transactions } = await getEntrepreneurDashboardData(user.id);

  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        {/* 1. Funding Progress Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-[#F0E5E9] bg-white p-5 shadow-[0_4px_18px_rgba(233,30,99,0.04)] sm:p-6">
          {/* Subtle blush accent + financial growth illustration on right */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 110"
            className="pointer-events-none absolute right-0 top-0 hidden h-full w-64 sm:block"
          >
            <path d="M40,110 C95,45 160,85 260,15 L260,110 Z" fill="#FFF1F5" />
            <path d="M95,110 C150,70 205,95 260,48 L260,110 Z" fill="#FCE4EC" opacity="0.7" />
            {/* Coin stacks */}
            <rect x="130" y="76" width="22" height="20" rx="4" fill="#F8BBD0" />
            <rect x="156" y="64" width="22" height="32" rx="4" fill="#F43F85" opacity="0.75" />
            {/* Money bag */}
            <path
              d="M196,42 C196,35 220,35 220,42 L224,48 C234,56 236,78 228,90 C222,98 194,98 188,90 C180,78 182,56 192,48 Z"
              fill="url(#fdfMoneyBag)"
            />
            <text x="208" y="80" textAnchor="middle" fill="#FFFFFF" fontSize="20" fontWeight="700">
              ₹
            </text>
            <defs>
              <linearGradient id="fdfMoneyBag" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F43F85" />
                <stop offset="100%" stopColor="#E91E63" />
              </linearGradient>
            </defs>
          </svg>

          <div className="relative z-10 flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FFF1F5] text-[#E91E63] ring-1 ring-[#F0E5E9]">
              <TrendingUp className="h-6 w-6" />
            </span>
            <div className="max-w-xl">
              <h2 className="text-lg font-bold text-[#48243A] sm:text-xl">Funding Progress</h2>
              <p className="mt-0.5 text-xs text-[#8A7880] sm:text-sm">
                Only independently verified escrow and settled funds are counted toward received funding.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Business Funding Summary Cards */}
        {proposals.length === 0 ? (
          <section className="rounded-2xl border border-[#F0E5E9] bg-white p-6 text-center text-sm text-[#8A7880] shadow-[0_4px_18px_rgba(233,30,99,0.04)]">
            No business proposals created yet. Create and submit a proposal to track funding progress.
          </section>
        ) : (
          <div className="space-y-4">
            {proposals.map((p) => {
              const pct =
                p.fundingMinor > 0 ? Math.min(100, Math.round((p.fundedMinor / p.fundingMinor) * 100)) : 0;
              const remaining = Math.max(0, p.fundingMinor - p.fundedMinor);

              return (
                <article
                  key={p.id}
                  className="relative overflow-hidden rounded-2xl border border-[#F0E5E9] bg-white p-5 shadow-[0_4px_18px_rgba(233,30,99,0.04)] sm:p-6"
                >
                  {/* Subtle bottom-left growth watermark */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 140 70"
                    className="pointer-events-none absolute bottom-0 left-0 h-16 w-36 opacity-50"
                  >
                    <path d="M0,70 L0,40 C35,45 65,15 140,10 L140,70 Z" fill="#FFF1F5" />
                  </svg>

                  <div className="relative z-10 space-y-5">
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F5] text-[#E91E63]">
                          <BarChart3 className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-[#48243A]">{p.title}</h3>
                          <p className="text-xs text-[#8A7880]">
                            {p.businessName || workspace.profile.business.businessName} · {p.stage}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-1 text-xs font-semibold text-[#16A36A]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {p.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    {/* Horizontal 3 Financial Metrics */}
                    <div className="grid gap-4 divide-y divide-[#F0E5E9] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="pt-2 sm:pt-0 sm:pr-4">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#8A7880]">
                          <IndianRupee className="h-3.5 w-3.5 text-[#E91E63]" />
                          Required Funding
                        </span>
                        <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#48243A]">
                          {formatPaise(p.fundingMinor)}
                        </p>
                      </div>

                      <div className="pt-3 sm:px-6 sm:pt-0">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#8A7880]">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#16A36A]" />
                          Verified Received
                        </span>
                        <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#16A36A]">
                          {formatPaise(p.fundedMinor)}
                        </p>
                      </div>

                      <div className="pt-3 sm:pl-6 sm:pt-0">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-[#8A7880]">
                          <Clock3 className="h-3.5 w-3.5 text-[#F43F85]" />
                          Remaining Funding
                        </span>
                        <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#48243A]">
                          {formatPaise(remaining)}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#8A7880]">Funding Completion</span>
                        <span className="font-bold text-[#E91E63]">{pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#FFF1F5]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#F43F85] to-[#E91E63] transition-all"
                          style={{ width: `${Math.max(pct, p.fundedMinor > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* 3. Funding & Settlement Milestones */}
        <section className="relative overflow-hidden rounded-2xl border border-[#F0E5E9] bg-white p-5 shadow-[0_4px_18px_rgba(233,30,99,0.04)] sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F5] text-[#E91E63]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <h2 className="text-base font-bold text-[#48243A]">Funding &amp; Settlement Milestones</h2>
          </div>

          {transactions.length === 0 ? (
            <div className="relative mt-4 flex items-center justify-between rounded-xl border border-[#F0E5E9] bg-[#FFF9FB] px-4 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1F5] text-[#E91E63]">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <p className="text-xs font-medium text-[#8A7880] sm:text-sm">
                  No funding transactions recorded yet.
                </p>
              </div>

              <svg
                aria-hidden="true"
                viewBox="0 0 110 64"
                className="pointer-events-none hidden h-14 w-24 shrink-0 sm:block"
              >
                <rect x="26" y="8" width="54" height="48" rx="8" fill="#FFFFFF" stroke="#F0E5E9" />
                <line x1="36" y1="22" x2="68" y2="22" stroke="#FCE4EC" strokeWidth="4" strokeLinecap="round" />
                <line x1="36" y1="32" x2="64" y2="32" stroke="#FCE4EC" strokeWidth="4" strokeLinecap="round" />
                <line x1="36" y1="42" x2="58" y2="42" stroke="#FCE4EC" strokeWidth="4" strokeLinecap="round" />
                <circle cx="80" cy="46" r="11" fill="#E91E63" />
                <path d="M75,46 L78.5,49.5 L85,43" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {transactions.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#F0E5E9] bg-white p-4 transition hover:bg-[#FFF9FB]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#E91E63]">
                        {t.fundingRef}
                      </span>
                      <span className="text-xs font-bold text-[#48243A]">{t.proposal.title}</span>
                    </div>
                    <p className="text-xs text-[#8A7880]">
                      Txn Ref: {t.transactionRef} · Agreement: {t.agreement.referenceCode} ·{" "}
                      {t.settledAt ? `Settled ${formatWhen(t.settledAt)}` : `Created ${formatWhen(t.createdAt)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-[#48243A]">{formatPaise(t.amountMinor)}</p>
                      <p className="text-[11px] text-[#8A7880]">
                        {t.settlementRef ? `Ref: ${t.settlementRef}` : "Settlement Pending"}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        t.status === "SETTLED" || t.status === "ESCROW_FUNDED"
                          ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#16A36A]"
                          : "border-[#F0E5E9] bg-[#FFF1F5] text-[#E91E63]"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {t.status.replaceAll("_", " ")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </EntrepreneurShell>
  );
}
