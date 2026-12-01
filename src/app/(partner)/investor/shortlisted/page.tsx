import Link from "next/link";
import { redirect } from "next/navigation";
import { InvestorShell } from "@/components/investor/investor-shell";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getInvestorWorkspace } from "@/server/services/investor-service";
import { exploreOpportunities } from "@/server/services/funding-service";

export const dynamic = "force-dynamic";

export default async function InvestorShortlistedPage() {
  const user = await requirePageUser(["INVESTOR"]);
  const workspace = await getInvestorWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") redirect("/investor/complete-profile");

  const { items } = await exploreOpportunities(user.id, new URLSearchParams());
  const shortlisted = items.filter((i) => i.isShortlisted);

  return (
    <InvestorShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Shortlisted Proposals</h1>
          <p className="mt-1 text-xs text-[#64748B]">Saved women-led ventures you are evaluating.</p>
        </div>

        {shortlisted.length === 0 ? (
          <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
            No shortlisted proposals yet. Browse{" "}
            <Link href="/investor/marketplace" className="font-semibold text-[#E91E63] underline">
              Explore Opportunities
            </Link>
            .
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shortlisted.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
                <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[10px] font-bold text-[#E91E63]">
                  {item.category}
                </span>
                <h2 className="mt-2 font-bold text-[#172033]">{item.title}</h2>
                <p className="text-xs text-[#64748B]">{item.businessName} · {item.location}</p>
                <p className="mt-2 text-sm font-bold text-[#172033]">{formatPaise(item.fundingMinor)}</p>
                <Link
                  href={`/investor/proposal/${item.id}`}
                  className="mt-3 block w-full rounded-full bg-[#E91E63] px-4 py-2 text-center text-xs font-semibold text-white"
                >
                  Open Proposal
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </InvestorShell>
  );
}
