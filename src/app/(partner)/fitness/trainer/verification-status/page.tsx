import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck, Dumbbell, Clock } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { verificationCopy } from "@/config/status";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { VerificationBanner } from "@/components/common/status-badge";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trainer Verification Status | Coach Studio",
};

export default async function TrainerVerificationStatusPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);

  const [verification, profile] = await Promise.all([
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "FITNESS" } },
      include: { documents: true, history: { orderBy: { createdAt: "asc" } } },
    }),
    prisma.fitnessTrainerProfile.findUnique({ where: { userId: user.id } }),
  ]);

  if (verification?.status === "APPROVED" && user.status === "ACTIVE") {
    redirect("/fitness/trainer/dashboard");
  }

  const hasProfile = Boolean(profile && profile.specializations && profile.city);

  const steps = [
    ["Trainer account registered", true],
    ["Email contact verified", user.emailVerified],
    ["Professional coaching profile", hasProfile],
    ["Certification documents uploaded", (verification?.documents.length ?? 0) > 0],
    ["Submitted for administrative review", Boolean(verification?.submittedAt)],
  ] as const;

  const trainerLinks = [
    { href: "/fitness/trainer/dashboard", label: "Dashboard" },
    { href: "/fitness/trainer/profile-completion", label: "My Profile" },
    { href: "/fitness/trainer/verification-status", label: "Verification" },
    { href: "/notifications", label: "Notifications" },
    { href: "/support", label: "Help & Support" },
  ];

  return (
    <DashboardShell
      homeHref="/fitness/trainer/dashboard"
      name={user.name}
      roleLabel="Fitness Trainer"
      links={trainerLinks}
    >
      <section className="space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Dumbbell className="h-3.5 w-3.5" />
            <span>COACH STUDIO CREDENTIAL VERIFICATION</span>
          </div>
          <h1 className="page-title mt-2">Verification & Accreditation Status</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Coach: <span className="font-semibold text-[var(--navy)]">{user.name}</span>. Review is conducted by platform administrators to ensure certified safety standards.
          </p>
        </div>

        <div>
          <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="surface p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--navy)] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--primary-button)]" />
              Onboarding Checklist
            </h2>
            <ol className="grid gap-3">
              {steps.map(([label, done]) => (
                <li key={label} className="flex items-center justify-between text-sm py-1 border-b border-line last:border-0">
                  <div className="flex items-center gap-2.5">
                    <CircleCheck className={`h-4 w-4 ${done ? "text-[var(--success)]" : "text-muted"}`} />
                    <span className={done ? "text-[var(--navy)] font-medium" : "text-muted"}>{label}</span>
                  </div>
                  <span className={`text-xs font-semibold ${done ? "text-emerald-600" : "text-muted"}`}>
                    {done ? "Complete" : "Pending"}
                  </span>
                </li>
              ))}
            </ol>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link className="bg-brand text-xs px-4 py-2" href="/fitness/trainer/profile-completion">
                Complete / Edit Profile
              </Link>
              <Link className="btn-secondary text-xs px-4 py-2" href="/support">
                Contact Verification Support
              </Link>
            </div>
          </article>

          <article className="surface p-6 text-sm space-y-3">
            <h2 className="text-base font-bold text-[var(--navy)]">Profile Snapshot</h2>
            {profile ? (
              <dl className="grid gap-2 text-xs">
                <div>
                  <dt className="text-muted">Specializations</dt>
                  <dd className="font-semibold text-[var(--navy)]">{profile.specializations}</dd>
                </div>
                <div>
                  <dt className="text-muted">Experience</dt>
                  <dd className="font-semibold text-[var(--navy)]">{profile.experienceYears} Years</dd>
                </div>
                <div>
                  <dt className="text-muted">Location</dt>
                  <dd className="font-semibold text-[var(--navy)]">{profile.city}</dd>
                </div>
                <div>
                  <dt className="text-muted">Training Modes</dt>
                  <dd className="font-semibold text-[var(--navy)]">{profile.modes}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-muted">No professional profile saved yet. Complete Phase 02 onboarding when available.</p>
            )}
            <div className="pt-3 border-t border-line text-xs text-muted space-y-1">
              <p>Submitted: {verification?.submittedAt ? verification.submittedAt.toLocaleString("en-IN") : "Not yet submitted"}</p>
              <p>Review state: {verificationCopy(verification?.status).label}</p>
            </div>
          </article>
        </div>

        {/* Audit timeline */}
        <div className="surface p-6 space-y-3">
          <h2 className="text-base font-bold text-[var(--navy)]">Verification Timeline</h2>
          {verification?.history.length ? (
            <ol className="grid gap-2">
              {verification.history.map((item) => (
                <li key={item.id} className="rounded-xl border border-line bg-slate-50 p-3 text-xs">
                  <p className="font-bold text-[var(--navy)]">{verificationCopy(item.toStatus).label}</p>
                  <p className="text-muted mt-0.5">
                    {item.createdAt.toLocaleString("en-IN")}
                    {item.note ? ` · ${item.note}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-muted">No previous review actions logged.</p>
          )}
        </div>
      </section>
    </DashboardShell>
  );
}
