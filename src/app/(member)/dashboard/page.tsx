import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberSummary } from "@/server/services/member-service";
import { prisma } from "@/server/database/prisma";
import { DashboardProfilePopup } from "@/components/member/dashboard-profile-popup";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser(["MEMBER"]);
  const [summary, mp] = await Promise.all([
    memberSummary(user.id),
    prisma.memberProfile.findUnique({ where: { userId: user.id } }),
  ]);

  const checks = [
    Boolean(user.name?.trim()),
    Boolean(user.phone?.trim()),
    Boolean(mp?.city?.trim()),
    Boolean(mp?.gender),
    Boolean(mp?.emergencyName?.trim()),
    Boolean(mp?.emergencyPhone?.trim()),
    Boolean(mp?.emergencyLocation?.trim()),
    Boolean(mp?.emergencyRelationship),
  ];
  const completionPct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const isComplete = Boolean(mp?.profileCompleted && completionPct === 100);

  return (
    <section className="space-y-6">
      <DashboardProfilePopup isComplete={isComplete} />

      <div>
        <h1 className="text-3xl font-bold text-[var(--navy)]">Welcome back, {user.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {summary.notifications} unread notifications. Records below come from your account.
        </p>
      </div>

      {/* Profile Completion Status Card */}
      <div className="surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--navy)]">Profile Completion</span>
            <span className={isComplete ? "text-emerald-700" : "text-[var(--primary-button)]"}>
              {completionPct}% {isComplete ? "(Complete)" : "(Incomplete)"}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                isComplete ? "bg-emerald-500" : "bg-[var(--primary-button)]"
              }`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
        <Link href="/profile" className={isComplete ? "btn-secondary text-xs font-semibold" : "bg-brand text-xs font-bold"}>
          {isComplete ? "View My Profile" : "Complete Profile"}
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="surface p-5">
          <p className="text-3xl font-bold text-[var(--navy)]">{summary.upcoming.length}</p>
          <p className="text-sm text-muted">Upcoming bookings</p>
        </div>
        <div className="surface p-5">
          <p className="text-3xl font-bold text-[var(--navy)]">{summary.enrollments.length}</p>
          <p className="text-sm text-muted">Martial arts enrollments</p>
        </div>
        <div className="surface p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--navy)]">Legal Assistance</p>
            <p className="mt-1 text-xs text-muted">Search verified women lawyers &amp; book consultations</p>
          </div>
          <Link href="/lawyers" className="bg-brand shrink-0 text-xs font-bold">
            Find Lawyers
          </Link>
        </div>
      </div>

      <div>
        <h2 className="font-semibold text-[var(--navy)]">Upcoming</h2>
        <div className="mt-3 grid gap-2">
          {summary.upcoming.length === 0 ? (
            <p className="text-sm text-muted">No upcoming bookings.</p>
          ) : (
            summary.upcoming.map((item) => (
              <p key={item.id} className="rounded-xl bg-white px-3 py-2 text-sm border border-line">
                {item.module} with {item.provider.name} · {formatWhen(item.startsAt)} · {item.status} ·{" "}
                {formatPaise(item.amountMinor)}
              </p>
            ))
          )}
        </div>
      </div>

      <div>
        <h2 className="font-semibold text-[var(--navy)]">Recent payments</h2>
        {summary.payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No payments yet.</p>
        ) : (
          summary.payments.map((payment) => (
            <p key={payment.id} className="mt-2 text-sm">
              {payment.module} · {payment.status} · {formatPaise(payment.amountMinor)}
            </p>
          ))
        )}
        <Link className="mt-4 inline-block text-sm font-semibold text-[var(--primary-button)] hover:underline" href="/doctors">
          Explore services →
        </Link>
      </div>
    </section>
  );
}
