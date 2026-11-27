import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { getLegalMatterDetails } from "@/server/services/lawyer-service";
import { formatWhen } from "@/lib/time";
import { FileText, ArrowLeft, ShieldCheck, AlertTriangle, MessageSquare } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Legal Case Dossier | Fight D Fear",
};

export default async function MemberMatterDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser(["MEMBER"]);
  const { id } = await params;

  let matter: Awaited<ReturnType<typeof getLegalMatterDetails>>;
  try {
    matter = await getLegalMatterDetails(id, user.id);
  } catch {
    notFound();
  }

  // Ensure this member actually owns the matter
  if (matter.clientUserId !== user.id) {
    notFound();
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div>
        <Link
          href="/lawyers/consultations"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Consultations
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
              <AlertTriangle className="h-3 w-3" /> In Conflict Review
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
          {/* MATTER SUMMARY & SCOPE */}
          <article className="surface rounded-2xl border border-line p-6 space-y-4 text-xs">
            <h2 className="text-base font-bold text-[var(--navy)]">Matter Scope & Narrative</h2>
            <div className="rounded-xl bg-slate-50 p-4 leading-relaxed text-slate-700 border border-line">
              {matter.description || "No specific matter description recorded."}
            </div>

            {matter.sharedUpdates ? (
              <div className="space-y-2">
                <span className="font-bold text-[var(--navy)] block">Advocate Case Updates:</span>
                <div className="rounded-xl bg-emerald-50/60 p-4 text-emerald-900 border border-emerald-200">
                  {matter.sharedUpdates}
                </div>
              </div>
            ) : (
              <p className="text-muted text-[11px] italic">No public status updates posted yet by your advocate.</p>
            )}
          </article>

          {/* CONFIDENTIAL CASE DOCUMENTS */}
          <article className="surface rounded-2xl border border-line p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-bold text-[var(--navy)]">Shared Case Documents</h2>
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
          {/* ADVOCATE CONTACT & CONSULTATION INFORMATION */}
          <article className="surface rounded-2xl border border-line p-5 space-y-4 text-xs">
            <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">Assigned Advocate</h3>
            <div className="space-y-2 border-t border-line pt-3">
              <div>
                <p className="font-bold text-base text-[var(--navy)]">{matter.lawyerUser.name}</p>
                <p className="text-xs text-[var(--primary-button)] font-semibold">
                  {matter.lawyerUser.lawyerProfile?.practiceAreas || "Advocate"}
                </p>
                <p className="text-muted mt-1">{matter.lawyerUser.lawyerProfile?.officeAddress}</p>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href={`/messages?with=${matter.lawyerUserId}`}
                className="flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition"
              >
                <MessageSquare className="h-4 w-4" /> Message Advocate
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
