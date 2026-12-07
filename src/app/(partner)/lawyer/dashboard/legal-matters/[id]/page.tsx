import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { getLegalMatterDetails } from "@/server/services/lawyer-service";
import { LawyerMatterActions } from "@/components/forms/lawyer-matter-actions";
import { formatWhen } from "@/lib/time";
import { FileText, ArrowLeft, ShieldCheck, AlertTriangle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LegalMatterDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCompletedLawyerProfile();
  const { id } = await params;

  let matter: Awaited<ReturnType<typeof getLegalMatterDetails>>;
  try {
    matter = await getLegalMatterDetails(id, user.id);
  } catch {
    notFound();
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
        <div>
          <Link
            href="/lawyer/dashboard/legal-matters"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Matters
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono font-bold text-xs text-[var(--primary-button)] bg-[var(--rose-soft)] px-2.5 py-1 rounded-full border border-[var(--rose-border)]">
              {matter.matterNumber}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              {matter.status}
            </span>
            {matter.conflictStatus === "CLEARED" ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Conflict Cleared
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 inline-flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Potential Conflict Review
              </span>
            )}
          </div>
          <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">{matter.title}</h1>
          <p className="mt-1 text-xs text-muted">
            Initiated on {formatWhen(matter.createdAt)} · Jurisdiction: {matter.jurisdiction || "Not specified"}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="space-y-6">
            {/* INTAKE & MATTER SUMMARY */}
            <article className="surface rounded-2xl border border-line p-6 space-y-4 text-xs">
              <h2 className="text-base font-bold text-[var(--navy)]">Matter Summary & Scope</h2>
              <div className="rounded-xl bg-slate-50 p-4 leading-relaxed text-slate-700 border border-line">
                {matter.description || "No specific matter description recorded."}
              </div>

              {matter.opposingParty && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <span className="font-bold text-amber-900 block">Opposing Party Specified:</span>
                  <p className="mt-0.5 text-amber-800">{matter.opposingParty}</p>
                  {matter.conflictNotes && <p className="mt-1 text-[11px] text-amber-700">Notes: {matter.conflictNotes}</p>}
                </div>
              )}

              {matter.sharedUpdates && (
                <div className="space-y-2">
                  <span className="font-bold text-[var(--navy)] block">Advocate Case Updates:</span>
                  <div className="rounded-xl bg-emerald-50/60 p-4 text-emerald-900 border border-emerald-200">
                    {matter.sharedUpdates}
                  </div>
                </div>
              )}
            </article>

            {/* CONFIDENTIAL MATTER DOCUMENTS */}
            <article className="surface rounded-2xl border border-line p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="text-base font-bold text-[var(--navy)]">Confidential Case Documents</h2>
                <span className="text-xs text-muted">{matter.documents.length} attached</span>
              </div>

              {matter.documents.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center">No documents uploaded to this matter dossier.</p>
              ) : (
                <div className="space-y-2">
                  {matter.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                      <div className="flex items-center gap-2.5 truncate">
                        <FileText className="h-4 w-4 text-muted shrink-0" />
                        <div className="truncate">
                          <p className="font-bold text-[var(--navy)] truncate">{doc.file.fileName}</p>
                          <p className="text-[10px] text-muted">{doc.category} · {formatWhen(doc.createdAt)}</p>
                        </div>
                      </div>
                      <Link
                        href={`/api/files/${doc.fileId}`}
                        target="_blank"
                        className="rounded-lg bg-[var(--rose-soft)] px-3 py-1 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                      >
                        View File
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>

          <div className="space-y-6">
            {/* PARTICIPANTS & CHAMBER */}
            <article className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
              <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">Matter Participants</h3>
              <div className="space-y-2 border-t border-line pt-3">
                <div>
                  <span className="text-muted block text-[10px] uppercase">Advocate</span>
                  <p className="font-bold text-sm text-[var(--navy)]">{matter.lawyerUser.name}</p>
                </div>
                <div>
                  <span className="text-muted block text-[10px] uppercase">Client</span>
                  <p className="font-bold text-sm text-[var(--navy)]">{matter.clientUser.name}</p>
                  <p className="text-muted">{matter.clientUser.email} · {matter.clientUser.phone || "No phone"}</p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href={`/messages?with=${matter.clientUserId}`}
                  className="block text-center rounded-xl bg-[var(--primary-button)] py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition"
                >
                  Open Confidential Chat
                </Link>
              </div>
            </article>

            {/* INTERACTIVE LAWYER MATTER ACTIONS & CONFLICT CLEARANCE */}
            <LawyerMatterActions
              matterId={matter.id}
              initialStatus={matter.status}
              initialConflictStatus={matter.conflictStatus}
              initialConflictNotes={matter.conflictNotes}
              initialNotes={matter.notes}
              initialSharedUpdates={matter.sharedUpdates}
            />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
