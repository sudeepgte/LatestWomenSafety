import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberSummary } from "@/server/services/member-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser(["MEMBER"]);
  const summary = await memberSummary(user.id);
  return (
    <section>
      <h1 className="text-3xl font-bold">Welcome back, {user.name}</h1>
      <p className="mt-2 text-sm text-muted">{summary.notifications} unread notifications. Records below come from your account.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="surface p-5"><p className="text-3xl font-bold text-[var(--navy)]">{summary.upcoming.length}</p><p className="text-sm text-muted">Upcoming bookings</p></div>
        <div className="surface p-5"><p className="text-3xl font-bold text-[var(--navy)]">{summary.enrollments.length}</p><p className="text-sm text-muted">Martial arts enrollments</p></div>
        <div className="surface p-5"><p className="text-3xl font-bold text-[var(--navy)]">{summary.registrations.length}</p><p className="text-sm text-muted">Event registrations</p></div>
      </div>
      <h2 className="mt-8 font-semibold">Upcoming</h2>
      <div className="mt-3 grid gap-2">
        {summary.upcoming.length === 0 ? <p className="text-sm text-muted">No upcoming bookings.</p> : summary.upcoming.map((item) => (
          <p key={item.id} className="rounded-xl bg-white px-3 py-2 text-sm">{item.module} with {item.provider.name} · {formatWhen(item.startsAt)} · {item.status} · {formatPaise(item.amountMinor)}</p>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">Recent payments</h2>
      {summary.payments.length === 0 ? <p className="mt-2 text-sm text-muted">No payments yet.</p> : summary.payments.map((payment) => (
        <p key={payment.id} className="mt-2 text-sm">{payment.module} · {payment.status} · {formatPaise(payment.amountMinor)}</p>
      ))}
      <Link className="mt-6 inline-block text-sm text-brand" href="/doctors">Explore services</Link>
    </section>
  );
}
