import Link from "next/link";
import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { ENTREPRENEUR_CATEGORIES } from "@/lib/entrepreneur-profile";
import { INVESTMENT_APPROACHES, INVESTOR_BUSINESS_STAGES } from "@/lib/investor-profile";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { exploreOpportunities } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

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
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Explore Approved Opportunities</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Browse verified women-led business proposals approved and published by Admin.
          </p>

          <form className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <input name="q" defaultValue={query.q || ""} placeholder="Search venture or title" className="text-xs" />
            <select name="category" defaultValue={query.category || ""} className="text-xs">
              <option value="">All Categories</option>
              {ENTREPRENEUR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input name="location" defaultValue={query.location || ""} placeholder="Location (city/state)" className="text-xs" />
            <select name="stage" defaultValue={query.stage || ""} className="text-xs">
              <option value="">All Stages</option>
              {INVESTOR_BUSINESS_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select name="approach" defaultValue={query.approach || ""} className="text-xs">
              <option value="">All Approaches</option>
              {INVESTMENT_APPROACHES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white hover:bg-[#d81b60]"
            >
              Filter
            </button>
          </form>
        </div>

        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
            No published proposals match your current filters.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[10px] font-bold text-[#E91E63]">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-[#64748B]">{item.stage}</span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-[#172033]">{item.title}</h2>
                  <p className="text-xs font-medium text-[#64748B]">
                    {item.businessName} · {item.location}
                  </p>
                  <p className="mt-2 line-clamp-3 text-xs text-[#64748B]">{item.summary}</p>
                </div>

                <div className="mt-4 border-t border-[#E8EAF0] pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Funding Required</span>
                    <strong className="text-sm text-[#172033]">{formatPaise(item.fundingMinor)}</strong>
                  </div>
                  {item.expectedMonthlyRevenueMinor > 0 && (
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-[#64748B]">Expected Monthly Rev.</span>
                      <strong className="text-[#16A36A]">{formatPaise(item.expectedMonthlyRevenueMinor)}</strong>
                    </div>
                  )}
                  <Link
                    href={`/investor/proposal/${item.id}`}
                    className="mt-3 block w-full rounded-full bg-[#E91E63] px-4 py-2 text-center text-xs font-semibold text-white hover:bg-[#d81b60]"
                  >
                    View Details &amp; Express Interest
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
