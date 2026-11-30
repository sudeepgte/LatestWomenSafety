import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { getLawyerLegalMatters } from "@/server/services/lawyer-service";
import { formatWhen } from "@/lib/time";
import { Briefcase } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal Matters | Fight D Fear",
};

export default async function LawyerLegalMattersPage() {
  const user = await requireCompletedLawyerProfile();
  let matters: Awaited<ReturnType<typeof getLawyerLegalMatters>> = [];
  try {
    matters = await getLawyerLegalMatters(user.id);
  } catch {
    matters = [];
  }

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Practice Management</p>
            <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Confidential Legal Matters</h1>
            <p className="mt-2 text-sm text-muted">
              Secure case files, client documents, conflict-of-interest screening, and case updates.
            </p>
          </div>
        </div>

        <div className="surface rounded-2xl border border-line overflow-hidden">
          {matters.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              <Briefcase className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              No active legal matters. Confidential matters are automatically initiated when a consultation is requested.
            </div>
          ) : (
            <div className="divide-y divide-line text-xs">
              {matters.map((m) => (
                <div key={m.id} className="p-5 sm:flex sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[var(--primary-button)]">{m.matterNumber}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">{m.status}</span>
                      {m.conflictStatus === "POTENTIAL_CONFLICT" && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Conflict Screening Required
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-sm text-[var(--navy)]">{m.title}</p>
                    <p className="text-muted text-xs">
                      Client: {m.clientUser.name} · Jurisdiction: {m.jurisdiction || "State Wide"} · Category: {m.category}
                    </p>
                    {m.description && <p className="text-muted text-[11px] line-clamp-1">{m.description}</p>}
                  </div>

                  <div className="mt-3 sm:mt-0 flex items-center gap-3">
                    <div className="text-right text-[11px] text-muted hidden md:block">
                      <p>{m.documents.length} confidential docs</p>
                      <p>Updated: {formatWhen(m.updatedAt)}</p>
                    </div>
                    <Link
                      href={`/lawyer/dashboard/legal-matters/${m.id}`}
                      className="rounded-xl bg-[var(--primary-button)] px-4 py-2 font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
                    >
                      Open Case File →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
