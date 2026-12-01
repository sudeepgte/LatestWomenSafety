import { redirect } from "next/navigation";
import { EntrepreneurShell } from "@/components/entrepreneur/entrepreneur-shell";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { getEntrepreneurWorkspace } from "@/server/services/entrepreneur-service";
import { listInvestorsForFounder } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const workspace = await getEntrepreneurWorkspace(user.id);
  if (workspace.verification.status !== "APPROVED") {
    redirect("/entrepreneur/profile-completion");
  }

  const result = await listInvestorsForFounder(new URLSearchParams());
  return (
    <EntrepreneurShell>
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
          <h1 className="text-xl font-bold text-[#172033]">Explore Investors</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Browse verified investors supporting women entrepreneurs.
          </p>
        </div>
        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-[#E8EAF0] bg-white p-8 text-center text-xs text-[#64748B]">
            No approved investors are listed yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {result.items.map((investor) => (
              <article
                key={investor.id}
                className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-1.5 text-sm"
              >
                <p className="font-bold text-[#172033]">
                  {investor.user.name}
                  {investor.user.isDemo ? " · Demo" : ""}
                </p>
                <p className="text-xs text-[#64748B]">{investor.industries}</p>
                <p className="text-xs font-semibold text-[#E91E63]">
                  {formatPaise(investor.minMinor)} – {formatPaise(investor.maxMinor)}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </EntrepreneurShell>
  );
}
