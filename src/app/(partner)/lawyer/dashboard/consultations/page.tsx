import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { providerConsultations } from "@/server/services/lawyer-service";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Consultations | Fight D Fear",
};

export default async function LawyerConsultationsPage() {
  const user = await requirePageUser(["LAWYER"]);
  const consultations = await providerConsultations(user.id);

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
    >
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Client Management</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Legal Consultations</h1>
          <p className="mt-2 text-sm text-muted">
            Overview of all scheduled, completed, and pending legal consultation appointments.
          </p>
        </div>

        <div className="surface rounded-2xl border border-line overflow-hidden">
          {consultations.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No consultations recorded. Consultations appear here once booked by platform members.
            </div>
          ) : (
            <div className="divide-y divide-line text-xs">
              {consultations.map((c) => (
                <div key={c.id} className="p-4 sm:flex sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition">
                  <div>
                    <p className="font-bold text-sm text-[var(--navy)]">{c.member.name}</p>
                    <p className="text-muted text-xs mt-0.5">
                      {formatWhen(c.startsAt)} · {c.mode} · Fee: {formatPaise(c.amountMinor)}
                    </p>
                    {c.legalMatter && (
                      <p className="text-[11px] font-mono text-[var(--primary-button)] mt-1">
                        Matter: {c.legalMatter.matterNumber} ({c.legalMatter.title})
                      </p>
                    )}
                  </div>
                  <div className="mt-2 sm:mt-0 flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-700 text-[11px]">
                      {c.status}
                    </span>
                    <Link
                      href={`/messages?with=${c.member.id}`}
                      className="rounded-lg border border-line bg-white px-3 py-1 font-semibold text-[var(--navy)] hover:bg-slate-50"
                    >
                      Message
                    </Link>
                    {c.legalMatter && (
                      <Link
                        href={`/lawyer/dashboard/legal-matters/${c.legalMatter.id}`}
                        className="rounded-lg bg-[var(--rose-soft)] px-3 py-1 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                      >
                        Matter File
                      </Link>
                    )}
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
