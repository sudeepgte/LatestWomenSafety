import Link from "next/link";
import { redirect } from "next/navigation";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { formatTicketCode } from "@/server/services/event-service";
import { CheckInButton } from "@/components/forms/check-in-button";
import { EventHostShell } from "@/components/women-events/event-host-shell";
import { Users, ArrowLeft, QrCode } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Attendee Directory & Check-in | Fight D Fear",
};

export default async function OrganizerRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const user = await requirePageUser(["EVENT_HOST"]);
  const [host, verification] = await Promise.all([
    prisma.eventHostProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "EVENTS" } } }),
  ]);
  if (!host || verification?.status !== "APPROVED") {
    redirect("/women-events/organizer/profile-completion");
  }
  const eventId = (await searchParams).eventId;

  const rows = await prisma.eventRegistration.findMany({
    where: {
      event: { hostId: host.id, ...(eventId ? { id: eventId } : {}) },
    },
    include: {
      member: { select: { id: true, name: true, email: true, phone: true } },
      event: true,
      ticketType: true,
      attendance: true,
      paymentOrder: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const checkedInCount = rows.filter((r) => r.attendance !== null).length;

  return (
    <EventHostShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-line bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              href="/women-events/organizer/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Host Dashboard
            </Link>
            <h1 className="text-2xl font-black text-[var(--navy)] sm:text-3xl">
              Attendee Directory &amp; Check-in Console
            </h1>
            <p className="mt-1 text-xs text-muted">
              View registered attendees, ticket IDs, payment status, and door check-in status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-xl border border-line bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700">
              Checked In: {checkedInCount} / {rows.length}
            </span>
            <Link
              href={`/women-events/organizer/scanner${eventId ? `?eventId=${eventId}` : ""}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
            >
              <QrCode className="h-4 w-4" /> Open QR Scanner
            </Link>
          </div>
        </div>

        <div className="surface rounded-2xl border border-line p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-line pb-4 mb-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Registered Attendees</h2>
            <span className="text-xs font-bold text-muted">{rows.length} Total Registrations</span>
          </div>

          {rows.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Users className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="text-sm font-bold text-[var(--navy)]">No Attendee Registrations</h3>
              <p className="text-xs text-muted max-w-sm mx-auto">
                No tickets have been booked for your events yet. Published events will display confirmed attendees here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead>
                  <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-muted">
                    <th className="pb-3">Attendee Name</th>
                    <th className="pb-3">Booking &amp; Ticket ID</th>
                    <th className="pb-3">Event &amp; Ticket Type</th>
                    <th className="pb-3">Payment Status</th>
                    <th className="pb-3">Registration Date</th>
                    <th className="pb-3 text-right">Check-in Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => {
                    const payStatus =
                      row.amountMinor === 0
                        ? "FREE"
                        : row.paymentOrder?.status || (row.status === "CONFIRMED" ? "PAID" : "PENDING");

                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-3">
                          <p className="font-bold text-[var(--navy)]">{row.member.name}</p>
                          <p className="text-[11px] text-muted">{row.member.email}</p>
                        </td>
                        <td className="py-3 font-mono text-[11px]">
                          <p className="font-bold text-[var(--navy)]">{formatTicketCode(row.id)}</p>
                          <p className="text-[10px] text-muted">{row.id}</p>
                        </td>
                        <td className="py-3">
                          <p className="font-semibold text-[var(--navy)]">{row.event.title}</p>
                          <p className="text-[11px] text-muted">
                            {row.ticketType.name} × {row.quantity} · {row.amountMinor === 0 ? "FREE" : formatPaise(row.amountMinor)}
                          </p>
                        </td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              row.status === "CONFIRMED"
                                ? "bg-emerald-100 text-emerald-800"
                                : row.status === "PENDING_PAYMENT"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {payStatus}
                          </span>
                        </td>
                        <td className="py-3 text-[11px] text-muted">{formatWhen(row.createdAt)}</td>
                        <td className="py-3 text-right">
                          <CheckInButton registrationId={row.id} isCheckedIn={row.attendance !== null} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </EventHostShell>
  );
}
