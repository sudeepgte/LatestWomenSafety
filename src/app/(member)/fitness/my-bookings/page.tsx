import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberFitnessHome } from "@/server/services/fitness-ops-service";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { CheckInForm, MemberBookingActions, ReviewComposer } from "@/components/fitness/ops-client";
import { MemberMembershipsClient } from "@/components/fitness/member-memberships-client";

export const dynamic = "force-dynamic";

export default async function MemberFitnessPage() {
  const user = await requirePageUser(["MEMBER"]);
  const home = await memberFitnessHome(user.id);

  const memberships = home.packages.map((purchase) => ({
    id: purchase.id,
    packageId: purchase.package.id,
    packageName: purchase.package.name,
    category: purchase.package.category,
    trainerName: purchase.package.trainer.user.name,
    trainerUserId: purchase.package.trainer.user.id,
    sessionsTotal: purchase.sessionsTotal,
    sessionsUsed: purchase.sessionsUsed,
    status: purchase.status,
    startsAt: purchase.startsAt?.toISOString() || null,
    expiresAt: purchase.expiresAt?.toISOString() || null,
    reference: purchase.package.reference || `PKG-${purchase.package.id.slice(0, 8).toUpperCase()}`,
    qrEnabled: purchase.package.qrEnabled,
    priceMinor: purchase.package.priceMinor,
  }));

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="page-title">My Fitness Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your active memberships, package QR passes, class bookings, and check-in history.
          </p>
        </div>
        <Link
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
          href="/fitness"
        >
          Find a Fitness Coach
        </Link>
      </div>

      {/* Memberships & Package QR passes */}
      <div>
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900">My Fitness Memberships</h2>
          <p className="text-xs text-slate-500">
            Show your membership QR code or provide the package code at the studio desk.
          </p>
        </div>
        <MemberMembershipsClient memberships={memberships} />
      </div>

      {/* Bookings & Sessions */}
      <div>
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900">Session & Class Bookings</h2>
          <p className="text-xs text-slate-500">
            Upcoming and past individual training sessions and group classes.
          </p>
        </div>
        {home.bookings.length === 0 ? (
          <p className="surface p-6 text-xs text-muted rounded-2xl">No fitness bookings found.</p>
        ) : (
          <div className="grid gap-3">
            {home.bookings.map((booking) => (
              <article key={booking.id} className="surface p-4 text-xs rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm">
                    {booking.resourceType === "FITNESS_PACKAGE" ? "Package Enrolment" : booking.resourceType} with {booking.provider.name}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {booking.status}
                  </span>
                </div>
                <p className="mt-1 text-slate-500">
                  {formatWhen(booking.startsAt)} · {formatPaise(booking.amountMinor)} · Payment: {booking.paymentOrder?.status || "Pending"}
                </p>
                {booking.meetingLink && booking.status === "CONFIRMED" ? (
                  <p className="mt-2 text-rose-600 font-medium">Online access: {booking.meetingLink}</p>
                ) : null}
                {booking.proposedStartsAt ? (
                  <p className="mt-1 text-amber-800">Coach proposed {formatWhen(booking.proposedStartsAt)}</p>
                ) : null}
                <div className="mt-3 flex items-center gap-2">
                  <MemberBookingActions bookingId={booking.id} proposed={Boolean(booking.proposedStartsAt)} />
                  {booking.status === "COMPLETED" ? <ReviewComposer bookingId={booking.id} /> : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Attendance & Check-in */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="surface p-5 rounded-2xl border border-slate-200/80">
          <h2 className="text-base font-bold text-slate-900">QR & Code Check-In</h2>
          <p className="mt-1 text-xs text-slate-500">
            Scan the coach&apos;s dynamic screen QR or enter your package code (e.g. PKG-FIT-XXXXXX).
          </p>
          <div className="mt-4">
            <CheckInForm />
          </div>
        </div>

        <div className="surface p-5 rounded-2xl border border-slate-200/80">
          <h2 className="text-base font-bold text-slate-900">Attendance Log</h2>
          <p className="mt-1 text-xs text-slate-500">
            Recent verified attendances and session credit deductions.
          </p>
          <div className="mt-4 space-y-2 max-h-64 overflow-y-auto pr-1">
            {home.attendance.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No attendance records yet.</p>
            ) : (
              home.attendance.map((mark) => (
                <div key={mark.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 text-xs border border-slate-100">
                  <div>
                    <span className="font-semibold text-slate-800 block">
                      {mark.status} ({mark.method})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {mark.createdAt.toISOString().slice(0, 10)}
                    </span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${mark.creditApplied ? "bg-rose-50 text-[var(--primary-button)]" : "bg-slate-100 text-slate-500"}`}>
                    {mark.creditApplied ? "1 Credit Used" : "No credit used"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Measurements */}
      <div>
        <h2 className="text-base font-bold text-slate-900">Your Fitness Measurements</h2>
        <p className="text-xs text-slate-500">Only you and your verified coach can review these stats.</p>
        {home.metrics.length === 0 ? (
          <p className="surface mt-2 p-6 text-xs text-muted rounded-2xl">No measurements recorded yet.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {home.metrics.map((metric) => (
              <div key={metric.id} className="surface p-4 rounded-2xl border border-slate-200/80 text-xs">
                <span className="font-bold text-slate-800 block mb-2">
                  Assessed: {metric.assessedAt.toISOString().slice(0, 10)}
                </span>
                <div className="space-y-1 text-slate-600">
                  {metric.weightGrams ? <p>Weight: {(metric.weightGrams / 1000).toFixed(1)} kg</p> : null}
                  {metric.bodyFatBps ? <p>Body Fat: {(metric.bodyFatBps / 100).toFixed(1)}%</p> : null}
                  {metric.muscleMassGrams ? <p>Muscle Mass: {(metric.muscleMassGrams / 1000).toFixed(1)} kg</p> : null}
                  {metric.chestMm ? <p>Chest: {(metric.chestMm / 10).toFixed(1)} cm</p> : null}
                  {metric.waistMm ? <p>Waist: {(metric.waistMm / 10).toFixed(1)} cm</p> : null}
                  {metric.hipMm ? <p>Hip: {(metric.hipMm / 10).toFixed(1)} cm</p> : null}
                </div>
                {metric.notes ? <p className="mt-2 text-[11px] text-slate-500 italic">&ldquo;{metric.notes}&rdquo;</p> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
