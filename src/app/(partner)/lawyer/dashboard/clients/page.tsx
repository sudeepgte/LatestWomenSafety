import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { lawyerPracticeSummary } from "@/server/services/lawyer-service";
import { Users } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Clients | Fight D Fear",
};

export default async function LawyerClientsPage() {
  const user = await requirePageUser(["LAWYER"]);
  const summary = await lawyerPracticeSummary(user.id);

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
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Practice Directory</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Authorized Clients</h1>
          <p className="mt-2 text-sm text-muted">
            Directory of clients with authorized consultations and active legal representation files.
          </p>
        </div>

        <div className="surface rounded-2xl border border-line overflow-hidden">
          {summary.clients.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              No authorized clients yet. Clients appear here once a consultation is scheduled.
            </div>
          ) : (
            <div className="divide-y divide-line text-xs">
              {summary.clients.map((c) => (
                <div key={c.id} className="p-4 sm:flex sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition">
                  <div>
                    <p className="font-bold text-sm text-[var(--navy)]">{c.name}</p>
                    <p className="text-muted text-xs mt-0.5">{c.email} · Phone: {c.phone || "Not provided"}</p>
                  </div>
                  <div className="mt-2 sm:mt-0 flex items-center gap-2">
                    <Link
                      href={`/messages?with=${c.id}`}
                      className="rounded-lg bg-[var(--rose-soft)] px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                    >
                      Message Client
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
