import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { CheckInButton } from "@/components/forms/check-in-button";
import {
  Users,
  ArrowLeft,
} from "lucide-react";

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
  const host = await prisma.eventHostProfile.findUnique({ where: { userId: user.id } });
  const eventId = (await searchParams).eventId;

  const rows = host
    ? await prisma.eventRegistration.findMany({
        where: {
          event: { hostId: host.id, ...(eventId ? { id: eventId } : {}) },
        },
        include: {
          member: { select: { id: true, name: true, email: true, phone: true } },
          event: true,
          ticketType: true,
          attendance: true,
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const checkedInCount = rows.filter((r) => r.attendance !== null).length;

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      {/* Top Header */}
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
          <div>
            <Link
              href="/women-events/organizer/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Host Dashboard
            </Link>
            <h1 className="text-2xl font-black text-[var(--navy)] sm:text-3xl">
              Attendee Directory & Check-in Console
            </h1>
            <p className="mt-1 text-xs text-muted">
              Verify digital passes, view attendee details, and mark door attendance in real time.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-xl border border-line bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700">
              Attendance: {checkedInCount} / {rows.length} Checked In
            </span>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="surface rounded-2xl border border-line p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-line pb-4 mb-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Registered Attendees</h2>
            <span className="text-xs font-bold text-muted">{rows.length} Total Passes</span>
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
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[10px] font-bold uppercase tracking-wider text-muted">
                    <th className="pb-3">Attendee Name</th>
                    <th className="pb-3">Event Name</th>
                    <th className="pb-3">Pass Category</th>
                    <th className="pb-3">Quantity & Amount</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Door Check-in</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-3 pr-4 font-bold text-[var(--navy)]">
                        {row.member.name}
                        <span className="block text-[11px] font-normal text-muted">
                          {row.member.email} {row.member.phone ? `· ${row.member.phone}` : ""}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-800">
                        {row.event.title}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {row.ticketType.name}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-bold">{row.quantity} pass(es)</span>
                        <span className="block text-muted">{formatPaise(row.amountMinor)}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800"
                              : row.status === "PENDING_PAYMENT"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <CheckInButton
                          registrationId={row.id}
                          isCheckedIn={row.attendance !== null}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
