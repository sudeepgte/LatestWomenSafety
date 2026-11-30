import Link from "next/link";
import { requireCompletedLawyerProfile } from "@/server/auth/page-guard";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { prisma } from "@/server/database/prisma";
import { formatWhen } from "@/lib/time";
import { FileText, Download } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confidential Legal Documents | Fight D Fear",
};

export default async function LawyerDocumentsPage() {
  const user = await requireCompletedLawyerProfile();
  const docs = await prisma.legalMatterDocument.findMany({
    where: { matter: { lawyerUserId: user.id } },
    include: {
      file: true,
      matter: { select: { id: true, matterNumber: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });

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
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Vault Storage</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Confidential Case Documents</h1>
          <p className="mt-2 text-sm text-muted">
            Secure client evidence, pleadings, notices, and agreements exchanged within confidential legal matters.
          </p>
        </div>

        <div className="surface rounded-2xl border border-line overflow-hidden">
          {docs.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted">
              <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              No case documents uploaded yet. Documents uploaded into legal matters appear here.
            </div>
          ) : (
            <div className="divide-y divide-line text-xs">
              {docs.map((d) => (
                <div key={d.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-muted shrink-0" />
                    <div>
                      <p className="font-bold text-sm text-[var(--navy)]">{d.file.fileName}</p>
                      <p className="text-muted text-[11px]">
                        Category: {d.category} · Matter: {d.matter.matterNumber} ({d.matter.title}) · Uploaded: {formatWhen(d.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/api/files/${d.fileId}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--rose-soft)] px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                  >
                    <Download className="h-3.5 w-3.5" /> View / Download
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
