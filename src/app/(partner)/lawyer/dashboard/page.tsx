import Link from "next/link";
import {
  Calendar,
  Clock,
  Users,
  Briefcase,
  Activity,
  Scale,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { lawyerPracticeSummary, lawyerVerification } from "@/server/services/lawyer-service";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ROLE_LABELS } from "@/config/status";
import { LAWYER_LOCKED_WHEN_NOT_APPROVED, lawyerNav, lawyerNavGroups } from "@/features/lawyers/nav";
import { VerificationBanner } from "@/components/common/status-badge";
import { LawyerStatusPopups } from "@/components/lawyers/lawyer-status-popups";
import { prisma } from "@/server/database/prisma";
import { isLawyerProfileComplete } from "@/lib/lawyer-profile";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lawyer Practice Workspace | Fight D Fear",
};

export default async function LawyerDashboard() {
  const user = await requirePageUser(["LAWYER"]);
  const [summary, verification, profile] = await Promise.all([
    lawyerPracticeSummary(user.id),
    lawyerVerification(user.id),
    prisma.lawyerProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const check = isLawyerProfileComplete(profile as Parameters<typeof isLawyerProfileComplete>[0]);
  const pd = (profile?.professionalData as Record<string, unknown> | null) || {};
  const personal = (pd.personal as Record<string, unknown> | undefined) || {};
  const avatarUrl = typeof personal.avatarFileId === "string" && personal.avatarFileId ? `/api/files/${personal.avatarFileId}` : null;
  const approvalPopupSeen = Boolean(pd.approvalPopupSeen);

  const first = user.name.replace(/^Adv\.?\s*/i, "").split(" ")[0];
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const isApproved = verification?.status === "APPROVED";
  const unlocked = check.complete && isApproved;

  return (
    <DashboardShell
      homeHref="/lawyer/dashboard"
      name={user.name}
      roleLabel={ROLE_LABELS.LAWYER || "Lawyer Partner"}
      brandSubtitle="Lawyer Portal"
      avatarUrl={avatarUrl}
      links={lawyerNav}
      groups={lawyerNavGroups}
      lockedHrefs={unlocked ? [] : LAWYER_LOCKED_WHEN_NOT_APPROVED}
    >
      <LawyerStatusPopups
        profileComplete={check.complete}
        verificationStatus={verification?.status}
        reviewNote={verification?.reviewNote}
        approvalPopupSeen={approvalPopupSeen}
      />
      <div className="space-y-8 pb-12">
        {/* 1. PRACTICE WORKSPACE HEADER */}
        <div className="surface rounded-3xl border border-[var(--rose-border)] bg-gradient-to-r from-white via-white to-[var(--rose-soft)]/60 p-6 md:p-8 shadow-xs">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
                  Legal Practice Workspace
                </span>
                <span className="text-muted">·</span>
                <span className="text-xs font-medium text-[var(--text-gray)]">{todayLabel}</span>
              </div>
              <h1 className="mt-2 text-2xl font-black text-[var(--navy)] sm:text-3xl md:text-4xl">
                Advocate {first}
              </h1>
              <p className="mt-2 max-w-2xl text-xs md:text-sm text-[var(--text-gray)]">
                Manage your legal consultations, confidential client matters, court filings, and availability calendar.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/lawyer/dashboard/availability"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] shadow-xs hover:bg-slate-50 transition"
              >
                <Clock className="h-4 w-4 text-[var(--primary-button)]" />
                Manage Availability
              </Link>
              <Link
                href="/lawyer/dashboard/legal-matters"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
              >
                <Briefcase className="h-4 w-4" />
                Active Legal Matters
              </Link>
            </div>
          </div>
        </div>

        {/* 2. VERIFICATION NOTICE */}
        {!isApproved && (
          <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
        )}

        {/* 3. CORE PRACTICE METRICS */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="surface rounded-2xl p-5 border border-line">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Today&apos;s Consults</span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-[var(--primary-button)]">
                <Calendar className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.today.length}</p>
            <p className="mt-1 text-xs text-muted">Scheduled for {todayLabel.split(",")[0]}</p>
          </div>

          <div className="surface rounded-2xl p-5 border border-line">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Active Matters</span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                <Briefcase className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.matters.length}</p>
            <p className="mt-1 text-xs text-muted">Confidential legal cases</p>
          </div>

          <div className="surface rounded-2xl p-5 border border-line">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Authorized Clients</span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.clients.length}</p>
            <p className="mt-1 text-xs text-muted">Verified consultation clients</p>
          </div>

          <div className="surface rounded-2xl p-5 border border-line">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Total Consults</span>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-purple-50 text-purple-600">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-black text-[var(--navy)]">{summary.consultations.length}</p>
            <p className="mt-1 text-xs text-muted">{summary.completed.length} completed</p>
          </div>
        </div>

        {/* 4. TODAY'S CONSULTATIONS & ACTIVE MATTERS */}
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="surface rounded-2xl p-6 border border-line space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--navy)]">Consultations Scheduled</h2>
                <p className="text-xs text-muted">Upcoming client meetings and confidential consultations.</p>
              </div>
              <Link href="/lawyer/dashboard/consultations" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                View all ({summary.consultations.length}) →
              </Link>
            </div>

            {summary.consultations.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                <Scale className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                No consultations booked yet. Once approved, clients can schedule slots from your public calendar.
              </div>
            ) : (
              <div className="space-y-3">
                {summary.consultations.slice(0, 5).map((consult) => (
                  <div key={consult.id} className="flex items-center justify-between rounded-xl border border-line p-3.5 text-xs hover:border-slate-300 transition">
                    <div>
                      <p className="font-bold text-[var(--navy)]">{consult.member.name}</p>
                      <p className="text-muted text-[11px] mt-0.5">
                        {formatWhen(consult.startsAt)} · {consult.mode} · Status: <span className="font-semibold text-[var(--primary-button)]">{consult.status}</span>
                      </p>
                      {consult.legalMatter && (
                        <p className="text-[10px] text-slate-500 mt-1 font-mono">Matter: {consult.legalMatter.matterNumber} ({consult.legalMatter.category})</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/messages?with=${consult.member.id}`}
                        className="rounded-lg border border-line px-2.5 py-1 font-semibold text-[var(--navy)] hover:bg-slate-50"
                      >
                        Message
                      </Link>
                      {consult.legalMatter && (
                        <Link
                          href={`/lawyer/dashboard/legal-matters/${consult.legalMatter.id}`}
                          className="rounded-lg bg-[var(--rose-soft)] px-2.5 py-1 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                        >
                          Matter File
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface rounded-2xl p-6 border border-line space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--navy)]">Confidential Matters</h2>
                <p className="text-xs text-muted">Case dossiers and legal proceedings.</p>
              </div>
              <Link href="/lawyer/dashboard/legal-matters" className="text-xs font-bold text-[var(--primary-button)] hover:underline">
                All matters →
              </Link>
            </div>

            {summary.matters.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                <Briefcase className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                No active matters. Legal matters are automatically created upon consultation booking.
              </div>
            ) : (
              <div className="space-y-3">
                {summary.matters.slice(0, 4).map((m) => (
                  <Link
                    key={m.id}
                    href={`/lawyer/dashboard/legal-matters/${m.id}`}
                    className="block rounded-xl border border-line p-3 text-xs hover:border-[var(--primary-button)] transition group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[11px] text-[var(--primary-button)]">{m.matterNumber}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">{m.status}</span>
                    </div>
                    <p className="mt-1 font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)]">{m.title}</p>
                    <p className="mt-0.5 text-muted text-[11px]">Client: {m.clientUser.name} · {m.documents.length} docs</p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </DashboardShell>
  );
}
