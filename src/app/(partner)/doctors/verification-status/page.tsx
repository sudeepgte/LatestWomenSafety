import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { ROLE_LABELS, verificationCopy } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { VerificationBanner } from "@/components/common/status-badge";
import { DOCTOR_LOCKED_WHEN_NOT_APPROVED, doctorNav, doctorNavGroups } from "@/features/doctors/nav";
import { isDoctorProfileComplete } from "@/lib/doctor-profile";

export const dynamic = "force-dynamic";

export default async function VerificationStatusPage() {
  const user = await requirePageUser(["DOCTOR"]);
  const [verification, profile] = await Promise.all([
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "DOCTORS" } },
      include: { documents: true, history: { orderBy: { createdAt: "asc" } } },
    }),
    prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
  ]);
  if (verification?.status === "APPROVED" && user.status === "ACTIVE") redirect("/doctors/dashboard");
  const complete = isDoctorProfileComplete(profile);
  const steps = [
    ["Account created", true],
    ["Email verified", user.emailVerified],
    ["Professional profile", complete],
    ["Document uploaded", (verification?.documents.length ?? 0) > 0],
    ["Submitted for review", Boolean(verification?.submittedAt)],
  ] as const;
  const unlocked = complete && verification?.status === "APPROVED" && user.status === "ACTIVE";
  return (
    <DashboardShell
      homeHref="/doctors/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.DOCTOR}
      brandSubtitle="Doctor Portal"
      links={doctorNav}
      groups={doctorNavGroups}
      lockedHrefs={unlocked ? [] : DOCTOR_LOCKED_WHEN_NOT_APPROVED}
    >
      <section>
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">ACCOUNT</p>
        <h1 className="page-title mt-1">Verification</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{user.name}. Approval is a manual review. Submitting an application does not guarantee listing.</p>
        <div className="mt-6"><VerificationBanner status={verification?.status} note={verification?.reviewNote} /></div>
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="surface p-5">
            <h2 className="text-lg font-semibold">Application checklist</h2>
            <ol className="mt-4 grid gap-3">
              {steps.map(([label, done]) => (
                <li key={label} className="flex items-center gap-3 text-sm">
                  <CircleCheck className={`h-4 w-4 ${done ? "text-[var(--success)]" : "text-[var(--text-muted)]"}`} aria-hidden="true" />
                  <span>{label}</span>
                  <span className="text-muted">{done ? "Done" : "Still needed"}</span>
                </li>
              ))}
            </ol>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link className="bg-brand" href="/doctors/profile-completion">Edit profile</Link>
              <Link className="btn-secondary" href="/support">Contact support</Link>
            </div>
          </article>
          <article className="surface p-5 text-sm">
            <h2 className="text-lg font-semibold">Submitted information</h2>
            {profile ? (
              <dl className="mt-3 grid gap-2">
                <div>{profile.specialization}</div>
                <div>{profile.qualifications}</div>
                <div>Registration {profile.registrationNumber}</div>
                <div>{profile.clinicName}, {profile.city}</div>
              </dl>
            ) : <p className="mt-3 text-muted">No professional profile saved yet.</p>}
            <p className="mt-4 text-muted">Documents on file: {verification?.documents.length || 0}. Private files are not shown on the public profile.</p>
            <p className="mt-2 text-muted">Submitted: {verification?.submittedAt ? verification.submittedAt.toLocaleString("en-IN") : "Not yet"}</p>
            <p className="mt-1 text-muted">Last updated: {verification?.updatedAt ? verification.updatedAt.toLocaleString("en-IN") : "Not yet"}</p>
            {verification?.status === "APPROVED" && verification.reviewedAt ? (
              <p className="mt-1 text-emerald-700 font-semibold">Approved on: {verification.reviewedAt.toLocaleString("en-IN")}</p>
            ) : null}
            {verification?.reviewNote ? (
              <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                <strong>Admin Feedback:</strong> {verification.reviewNote}
              </p>
            ) : null}
          </article>
        </div>
        <h2 className="mt-8 text-lg font-semibold">Timeline</h2>
        {verification?.history.length ? (
          <ol className="mt-3 grid gap-3">
            {verification.history.map((item) => (
              <li key={item.id} className="surface p-4 text-sm">
                <p className="font-semibold">{verificationCopy(item.toStatus).label}</p>
                <p className="mt-1 text-muted">{item.createdAt.toLocaleString("en-IN")}{item.note ? ` · ${item.note}` : ""}</p>
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-sm text-muted">No review history yet.</p>}
      </section>
    </DashboardShell>
  );
}
