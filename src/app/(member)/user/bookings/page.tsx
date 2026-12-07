import Link from "next/link";
import { CalendarCheck, CheckCircle2, Package, Sparkles } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { memberGlowBookings } from "@/server/services/glow-dashboard-service";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { MemberGlowActions } from "@/components/glow/member-glow-actions";
import { EmptyNote, GlowPageHeader, GlowStatusPill, Kpi } from "@/components/glow/glow-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Glow Space Bookings | Fight D Fear" };

export default async function Page() {
  const user = await requirePageUser(["MEMBER"]);
  const { bookings, packages } = await memberGlowBookings(user.id);
  const upcoming = bookings.filter((item) => ["PENDING", "CONFIRMED", "PENDING_PAYMENT"].includes(item.status) && item.startsAt > new Date());
  const completedCount = bookings.filter((item) => item.status === "COMPLETED").length;
  const activePkgCount = packages.filter((item) => item.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <GlowPageHeader
        eyebrow="GLOW SPACE"
        title="My Glow Space Bookings"
        description="Manage your upcoming beauty and wellness appointments, download receipts, or leave verified reviews."
        actions={
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#e11d48]"
            href="/user/salons"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Explore Services
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total Bookings" value={String(bookings.length)} hint="All Glow Space appointments" icon={<CalendarCheck className="h-4 w-4" />} accent="rose" />
        <Kpi label="Upcoming" value={String(upcoming.length)} hint="Scheduled future visits" icon={<Sparkles className="h-4 w-4" />} accent="plum" />
        <Kpi label="Completed" value={String(completedCount)} hint="Fulfilled beauty services" icon={<CheckCircle2 className="h-4 w-4" />} accent="emerald" />
        <Kpi label="Active Packages" value={String(activePkgCount)} hint="Purchased studio packages" icon={<Package className="h-4 w-4" />} accent="champagne" />
      </div>

      {upcoming[0] ? (
        <article className="rounded-3xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] to-[#fffbf8] p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#e11d48] uppercase">Next Appointment</p>
              <p className="mt-1 text-lg font-black text-[#0f172a]">{upcoming[0].notes || "Glow Space Appointment"}</p>
              <p className="mt-0.5 text-sm text-[#475569]">
                {upcoming[0].provider.name} · {formatWhen(upcoming[0].startsAt)}
              </p>
            </div>
            <GlowStatusPill status={upcoming[0].status} />
          </div>
        </article>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-black text-[#0f172a]">Appointment History</h2>
        {bookings.length === 0 ? (
          <EmptyNote
            title="No Glow Space bookings yet"
            body="Browse verified salons and independent stylists to book your first beauty or wellness appointment."
            actionLabel="Explore Studios"
            actionHref="/user/salons"
          />
        ) : (
          <div className="grid gap-3">
            {bookings.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#fecdd3]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-[#0f172a]">{item.notes || "Glow Space appointment"}</h3>
                      <GlowStatusPill status={item.status} />
                      <GlowStatusPill status={item.paymentOrder?.status || "NO_PAYMENT"} />
                    </div>
                    <p className="mt-1 text-sm text-[#475569]">
                      {item.provider.name} · {formatWhen(item.startsAt)}
                    </p>
                    <p className="mt-1 text-xs font-bold text-[#0f172a]">{formatPaise(item.amountMinor)}</p>
                  </div>
                  <MemberGlowActions
                    bookingId={item.id}
                    status={item.status}
                    canReview={item.status === "COMPLETED" && !item.review}
                    paymentOrderId={item.paymentOrder?.status === "PAID" ? item.paymentOrder.id : null}
                    providerName={item.provider.name}
                    serviceName={item.notes || "Service"}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-black text-[#0f172a]">Purchased Packages</h2>
        {packages.length === 0 ? (
          <EmptyNote title="No packages purchased" body="Purchased beauty packages and redemption counts appear here after payment." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {packages.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4 text-sm shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#0f172a]">{item.package.name}</p>
                  <GlowStatusPill status={item.status} />
                </div>
                <p className="mt-1 text-xs text-[#64748b]">
                  {item.salon.name} · {item.expiresAt ? `Valid until ${item.expiresAt.toLocaleDateString("en-IN")}` : "Validity starts after payment"}
                </p>
                <p className="mt-2 text-xs font-semibold text-[#334155]">{item.redemptions.length} redemption(s) recorded</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
