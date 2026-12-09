import Link from "next/link";
import { redirect } from "next/navigation";
import { BriefcaseBusiness, CheckCircle2, GraduationCap, MapPin, Search } from "lucide-react";
import { InvestorShell } from "@/components/investor/investor-shell";
import { ENTREPRENEUR_CATEGORIES, PROPOSAL_BUSINESS_STAGES } from "@/lib/entrepreneur-profile";
import { INVESTMENT_APPROACHES } from "@/lib/investor-profile";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { exploreOpportunities } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore Approved Opportunities",
};

export default async function InvestorMarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/investor/complete-profile");
  }

  const query = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v) sp.set(k, v);
  }
  const result = await exploreOpportunities(user.id, sp);

  return (
    <InvestorShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">Explore Approved Opportunities</h1>
              <p className="mt-1 text-xs text-[#64748B]">
                Browse approved women-led business proposals. Express interest to coordinate an introduction via Admin.
              </p>
            </div>
            {(query.q || query.category || query.stage || query.location || query.approach) ? (
              <Link
                href="/investor/marketplace"
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-100"
              >
                Clear Filters
              </Link>
            ) : null}
          </div>

          <form className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                name="q"
                defaultValue={query.q || ""}
                placeholder="Search venture..."
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              />
            </div>
            <select
              name="category"
              defaultValue={query.category || ""}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="">All Categories</option>
              {ENTREPRENEUR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              name="location"
              defaultValue={query.location || ""}
              placeholder="Location (city/state)"
              className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            />
            <select
              name="stage"
              defaultValue={query.stage || ""}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="">All Stages</option>
              {PROPOSAL_BUSINESS_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              name="approach"
              defaultValue={query.approach || ""}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
            >
              <option value="">All Approaches</option>
              {INVESTMENT_APPROACHES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              Filter
            </button>
          </form>
        </div>

        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
            No approved proposals match your current filters.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#FECDD3]"
              >
                <div>
                  {/* Entrepreneur Summary */}
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    {item.portraitFileId ? (
                      <img
                        src={`/api/files/${item.portraitFileId}`}
                        alt={item.entrepreneurName}
                        className="h-10 w-10 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                      />
                    ) : (
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-bold text-[#F43F5E]">
                        {item.entrepreneurName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0F172A]">{item.entrepreneurName}</p>
                      <p className="truncate text-[11px] text-[#64748B] flex items-center gap-1">
                        {item.educationSummary ? (
                          <>
                            <GraduationCap className="h-3 w-3 shrink-0" /> {item.educationSummary}
                          </>
                        ) : null}
                        {item.experienceYears !== null ? ` · ${item.experienceYears} yrs exp` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                      {item.category}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-2.5 w-2.5" /> {item.stage}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-base font-bold text-[#0F172A]">{item.title}</h2>
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#64748B]">
                    <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" /> {item.businessName}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                    <MapPin className="h-3 w-3 shrink-0" /> {item.location}
                  </p>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#334155]">{item.summary}</p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Funding Requested</span>
                    <strong className="text-sm text-[#0F172A]">{formatPaise(item.fundingMinor)}</strong>
                  </div>
                  <Link
                    href={`/investor/proposal/${item.id}`}
                    className="mt-3 block w-full rounded-xl bg-[#F43F5E] px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                  >
                    View Business Proposal
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </InvestorShell>
  );
}
