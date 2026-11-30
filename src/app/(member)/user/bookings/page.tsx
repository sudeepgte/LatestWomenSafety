import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { Sparkles, CalendarDays, ArrowRight, Clock, MapPin, ChevronRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Glow Space Bookings | Fight D Fear",
};

export default async function GlowSpaceBookingsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await prisma.booking.findMany({
    where: { memberId: user.id, module: "GLOW_SPACE" },
    include: { provider: true, paymentOrder: true },
    orderBy: { startsAt: "desc" },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#f43f5e]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>VERIFIED WELLNESS & SALONS</span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0f172a] tracking-tight">
            Glow Space Bookings
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#64748b]">
            Track your verified salon visits, styling sessions, and wellness reservations.
          </p>
        </div>
        <Link
          href="/user/salons"
          className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-4.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition self-start sm:self-auto"
        >
          <span>Explore Salons</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Bookings List or Empty State */}
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e]">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0f172a]">No Glow Space bookings found</h2>
          <p className="mt-1 text-xs text-[#64748b] max-w-md mx-auto leading-relaxed">
            Discover verified women-friendly beauty salons, certified stylists, and wellness studios in your area.
          </p>
          <div className="mt-6">
            <Link
              href="/user/salons"
              className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
            >
              <span>Browse Glow Space Salons</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs hover:border-[#fecdd3] hover:shadow-md transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] font-bold text-sm shrink-0">
                    {item.provider.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0f172a]">{item.provider.name}</h3>
                    <p className="text-xs text-[#64748b] mt-0.5">{item.notes || "Salon Service Appointment"}</p>
                    <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-[#475569]">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-[#f43f5e]" />
                        {formatWhen(item.startsAt)}
                      </span>
                      {item.amountMinor > 0 && (
                        <span>Amount: <strong>{formatPaise(item.amountMinor)}</strong></span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 sm:self-center shrink-0">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      item.status === "CONFIRMED"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : item.status === "COMPLETED"
                        ? "bg-slate-100 text-slate-700 border border-slate-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {item.status.replaceAll("_", " ")}
                  </span>
                  {item.paymentOrder && (
                    <span className="text-[11px] text-[#64748b]">
                      Payment: {item.paymentOrder.status}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
