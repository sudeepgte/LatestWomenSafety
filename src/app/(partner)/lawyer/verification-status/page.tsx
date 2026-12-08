import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, FileText, ShieldAlert } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { ROLE_LABELS } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { VerificationBanner } from "@/components/common/status-badge";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { isLawyerProfileComplete, isLawyerWorkspaceUnlocked, type LawyerProfileInput } from "@/lib/lawyer-profile";
import { LawyerVerificationSync } from "@/components/lawyers/lawyer-verification-sync";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Verification Status | Fight D Fear",
};

export default async function LawyerVerificationStatusPage() {
  const user = await requirePageUser(["LAWYER"]);
  const [verification, profile] = await Promise.all([
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "LAWYERS" } },
      include: { documents: { include: { file: true } }, history: { orderBy: { createdAt: "asc" } } },
    }),
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
  ]);

  if (verification?.status === "APPROVED" && user.status === "ACTIVE") {
    redirect("/lawyer/dashboard");
  }

  const pData = (profile?.professionalData && typeof profile.professionalData === "object"
    ? profile.professionalData
    : {}) as { personal?: { avatarFileId?: string } };

  const avatarUrl = pData?.personal?.avatarFileId ? `/api/files/${pData.personal.avatarFileId}` : undefined;

  const { complete, missing } = isLawyerProfileComplete(profile as LawyerProfileInput | null);
  const unlocked = isLawyerWorkspaceUnlocked({
    profile: profile as LawyerProfileInput | null,
    verificationStatus: verification?.status,
    userStatus: user.status,
  });

  const steps = [
    ["Advocate account registered", true],
    ["Email & phone verified", user.emailVerified],
    ["Bar Council credentials submitted", complete],
    ["Verification documents uploaded", (verification?.documents.length ?? 0) > 0],
    ["Submitted for administrative review", Boolean(verification?.submittedAt)],
  ] as const;

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      brandSubtitle="Lawyer Portal"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <LawyerVerificationSync unlocked={unlocked} />
      <section className="space-y-6">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Credential Review</p>
          <h1 className="mt-1 text-3xl font-black text-[var(--navy)]">Verification Status</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {user.name}. All legal advocates undergo rigorous manual verification of State Bar Council credentials and certificates of practice.
          </p>
        </div>

        <VerificationBanner status={verification?.status} note={verification?.reviewNote} />

        {verification?.status === "CHANGES_REQUESTED" && (
          <div className="surface rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-amber-900">Administrator Feedback / Changes Requested</h3>
                <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                  {verification.reviewNote || "Please review your Bar Council enrollment certificate or qualification documents and resubmit."}
                </p>
                <Link
                  href="/lawyer/profile-completion"
                  className="mt-3 inline-block rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700 transition"
                >
                  Update & Resubmit Application →
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="surface rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Application Checklist</h2>
            <ol className="space-y-3">
              {steps.map(([label, done]) => (
                <li key={label} className="flex items-center justify-between text-xs border-b border-line pb-2.5 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2.5">
                    <CircleCheck className={`h-4 w-4 ${done ? "text-emerald-600" : "text-slate-300"}`} />
                    <span className="font-medium text-[var(--navy)]">{label}</span>
                  </div>
                  <span className={`font-bold ${done ? "text-emerald-700" : "text-amber-600"}`}>{done ? "Completed" : "Pending"}</span>
                </li>
              ))}
            </ol>

            {!complete && missing.length > 0 && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-xs space-y-1">
                <span className="font-bold text-rose-800">Missing Mandatory Information:</span>
                <ul className="list-disc pl-4 text-rose-700 space-y-0.5">
                  {missing.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
                <div className="pt-2">
                  <Link href="/lawyer/profile-completion" className="font-bold text-[var(--primary-button)] hover:underline">
                    Edit profile to fix missing items →
                  </Link>
                </div>
              </div>
            )}
          </article>

          <article className="surface rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Submitted Documents</h2>
            {(!verification?.documents || verification.documents.length === 0) ? (
              <div className="text-xs text-muted space-y-2">
                <p>No credential documents attached yet.</p>
                <Link href="/lawyer/profile-completion" className="font-bold text-[var(--primary-button)] hover:underline block">
                  Upload Bar Council certificate in Step 9 →
                </Link>
              </div>
            ) : (
              <ul className="space-y-2 text-xs">
                {verification.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 rounded-xl border border-line p-3">
                    <FileText className="h-4 w-4 text-muted shrink-0" />
                    <div className="truncate">
                      <p className="font-bold text-[var(--navy)] truncate">{doc.file.fileName}</p>
                      <p className="text-muted text-[10px]">{doc.kind}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </section>
    </DashboardShell>
  );
}
