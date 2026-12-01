import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Armchair,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Eye,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Ticket,
  Users,
} from "lucide-react";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Events | Women Events | Fight D Fear",
};

export default async function MyEventsPage() {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);

  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }

  const events = await prisma.event.findMany({
    where: { hostId: host.id },
    include: {
      tickets: true,
      registrations: {
        where: { status: "CONFIRMED" },
        select: { quantity: true, amountMinor: true, attendance: { select: { id: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <EventHostShell>
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] sm:text-2xl">My Events</h1>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B] sm:text-sm">
              Track all events created by your organization, ticket bookings, available seats, and checked-in attendees.
            </p>
          </div>
          <Link
            href="/women-events/host/create-event"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#E91E63] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d81b60]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-[#E8EAF0] bg-white p-12 text-center shadow-[var(--shadow-card)]">
            <CalendarDays className="mx-auto h-12 w-12 text-slate-300" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#172033]">No Events Yet</h2>
            <p className="mx-auto max-w-sm text-xs text-[#64748B]">
              Create your first women safety workshop, summit, or community event.
            </p>
            <Link
              href="/women-events/host/create-event"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#d81b60]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Event
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {events.map((ev) => {
              const totalRegs = ev.registrations.reduce((sum, r) => sum + r.quantity, 0);
              const paidBookings = ev.registrations
                .filter((r) => r.amountMinor > 0)
                .reduce((s, r) => s + r.quantity, 0);
              const freeRegistrations = ev.registrations
                .filter((r) => r.amountMinor === 0)
                .reduce((s, r) => s + r.quantity, 0);
              const checkedInCount = ev.registrations.filter((r) => r.attendance !== null).length;
              const minPrice = ev.tickets.length ? Math.min(...ev.tickets.map((t) => t.priceMinor)) : 0;
              const totalCapacity = ev.tickets.reduce((sum, t) => sum + t.capacity, 0);
              const totalSold = ev.tickets.reduce((sum, t) => sum + t.soldCount, 0);
              const isUnlimited = totalCapacity >= 999999;
              const availableSeats = isUnlimited ? "Unlimited" : String(Math.max(0, totalCapacity - totalSold));
              const canEdit = ev.status === "DRAFT" || ev.status === "REJECTED" || ev.status === "CHANGES_REQUESTED";

              const eventStats = [
                {
                  label: "Total Registrations",
                  value: totalRegs,
                  icon: Users,
                  iconColor: "text-[#E91E63]",
                  valueColor: "text-[#172033]",
                },
                {
                  label: "Paid Bookings",
                  value: paidBookings,
                  icon: CreditCard,
                  iconColor: "text-[#E91E63]",
                  valueColor: "text-[#172033]",
                },
                {
                  label: "Free Registrations",
                  value: freeRegistrations,
                  icon: Ticket,
                  iconColor: "text-[#F43F5E]",
                  valueColor: "text-[#172033]",
                },
                {
                  label: "Available Seats",
                  value: availableSeats,
                  icon: Armchair,
                  iconColor: "text-[#64748B]",
                  valueColor: "text-[#172033]",
                },
                {
                  label: "Checked-in Attendees",
                  value: checkedInCount,
                  icon: CheckCircle2,
                  iconColor: "text-[#16A36A]",
                  valueColor: "text-[#16A36A]",
                },
              ];

              return (
                <article
                  key={ev.id}
                  className="space-y-4 rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
                      {ev.coverImage ? (
                        <img
                          src={ev.coverImage}
                          alt={ev.title}
                          className="h-24 w-full shrink-0 rounded-xl border border-[#E8EAF0] object-cover sm:w-40"
                        />
                      ) : (
                        <div className="grid h-24 w-full shrink-0 place-items-center rounded-xl border border-[#fecdd3] bg-[#FFF1F5] text-xs font-semibold text-[#E91E63] sm:w-40">
                          No Banner
                        </div>
                      )}
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#E91E63]">
                            {ev.category}
                          </span>
                          <StatusBadge status={ev.status} />
                          <span className="rounded-full border border-[#E8EAF0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#172033]">
                            {minPrice === 0 ? "FREE" : formatPaise(minPrice)}
                          </span>
                        </div>
                        <h2 className="truncate text-base font-bold text-[#172033] sm:text-lg">{ev.title}</h2>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3.5 w-3.5 text-[#E91E63]" aria-hidden="true" />
                            {formatWhen(ev.startsAt)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                            {ev.mode}
                          </span>
                        </div>
                        {ev.status === "REJECTED" && ev.reviewNote ? (
                          <p className="text-xs font-medium text-rose-700">
                            Rejection Reason: {ev.reviewNote}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {ev.status === "PUBLISHED" ? (
                        <>
                          <Link
                            href={`/women-events/${ev.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#172033] transition hover:bg-[#F8FAFC]"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                            View Details
                          </Link>
                          <Link
                            href={`/women-events/organizer/scanner?eventId=${ev.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#d81b60]"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            Scan Tickets
                          </Link>
                        </>
                      ) : null}
                      <Link
                        href={`/women-events/organizer/registrations?eventId=${ev.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#172033] transition hover:bg-[#F8FAFC]"
                      >
                        <Users className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                        Attendees ({totalRegs})
                      </Link>
                      {canEdit ? (
                        <Link
                          href={`/women-events/host/create-event?draftId=${ev.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#172033] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 border-t border-[#E8EAF0] pt-3.5 sm:grid-cols-3 lg:grid-cols-5">
                    {eventStats.map((stat) => {
                      const StatIcon = stat.icon;
                      return (
                        <div
                          key={stat.label}
                          className="flex items-center gap-2.5 rounded-xl border border-[#E8EAF0]/70 bg-[#F8FAFC] px-3 py-2.5"
                        >
                          <StatIcon className={`h-4 w-4 shrink-0 ${stat.iconColor}`} aria-hidden="true" />
                          <div className="min-w-0">
                            <span className="block truncate text-[11px] font-medium text-[#64748B]">
                              {stat.label}
                            </span>
                            <span className={`block text-sm font-bold ${stat.valueColor}`}>{stat.value}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </EventHostShell>
  );
}
