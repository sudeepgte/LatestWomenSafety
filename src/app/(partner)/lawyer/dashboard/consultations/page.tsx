import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { providerConsultations } from "@/server/services/lawyer-service";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Consultations | Fight D Fear",
};

function modeDisplay(mode: string | null) {
  if (mode === "ONLINE") return "Video";
  if (mode === "IN_PERSON") return "In-Person";
  return mode || "Video";
}

export default async function LawyerConsultationsPage() {
  const user = await requireCompletedLawyerProfile();
  const consultations = await providerConsultations(user.id);

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      brandSubtitle="Lawyer Portal"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Workspace</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Consultation History</h1>
          <p className="mt-2 text-sm text-muted">
            Verified record of all scheduled, active, and completed legal consultations.
          </p>
        </div>

        <div className="surface rounded-2xl border border-line overflow-x-auto">
          {consultations.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              No consultations recorded yet. Consultations appear here once booked by users.
            </div>
          ) : (
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Client Notes</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {consultations.map((c) => {
                  const notesText = c.notes || c.legalMatter?.description || "No additional notes";
                  const typeLabel = c.legalMatter?.category || "Consultation";
                  return (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap text-xs font-medium text-[var(--navy)]">
                        {formatWhen(c.startsAt)}
                      </td>
                      <td className="whitespace-nowrap text-xs font-bold text-[var(--navy)]">
                        {c.amountMinor > 0 ? formatPaise(c.amountMinor) : "Free (₹0)"}
                      </td>
                      <td className="text-xs text-[var(--text-dark)] max-w-md">
                        <span className="font-semibold text-[var(--navy)]">
                          [Mode: {modeDisplay(c.mode)}] [Type: {typeLabel}]
                        </span>{" "}
                        – {notesText}
                        <p className="text-[11px] text-muted mt-0.5">Client: {c.member.name}</p>
                      </td>
                      <td>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700 whitespace-nowrap">
                          {c.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-2 text-xs">
                          <Link
                            href={c.legalMatter ? `/lawyer/dashboard/legal-matters/${c.legalMatter.id}` : `/lawyer/dashboard/appointments?q=${encodeURIComponent(c.id)}`}
                            className="rounded-lg bg-[var(--rose-soft)] px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                          >
                            View Details
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
