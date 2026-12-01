import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Download, MapPin, ShieldCheck, Ticket } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { buildEventTicketToken, formatTicketCode } from "@/server/services/event-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Booking & Ticket Details | Fight D Fear",
};

export default async function RegistrationBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const { id } = await params;

  const reg = await prisma.eventRegistration.findFirst({
    where: { id, memberId: user.id },
    include: {
      event: { include: { host: { include: { user: { select: { name: true } } } } } },
      ticketType: true,
      attendance: true,
      paymentOrder: true,
    },
  });

  if (!reg) notFound();

  const ticketCode = formatTicketCode(reg.id);
  const ticketToken = reg.status === "CONFIRMED" ? buildEventTicketToken(reg.id, user.id) : null;
  const qrDataUrl = ticketToken ? await QRCode.toDataURL(ticketToken, { margin: 1, width: 240 }) : null;
  const paymentLabel =
    reg.amountMinor === 0 ? "FREE" : reg.paymentOrder?.status || (reg.status === "CONFIRMED" ? "PAID" : "PENDING");

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--navy)] pb-16">
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
          <Link
            href="/women-events/my-registrations"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Event Tickets
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-black text-[var(--navy)]">Booking &amp; Ticket Details</h1>
              <p className="mt-1 text-xs text-muted font-mono">
                Ticket {ticketCode} · Booking ID {reg.id}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                reg.status === "CONFIRMED"
                  ? "bg-emerald-100 text-emerald-800"
                  : reg.status === "CANCELLED"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {reg.status}
            </span>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        {/* Event Information */}
        <section className="surface rounded-2xl border border-line p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--primary-button)]">Event Information</h2>
          <div className="flex flex-col sm:flex-row gap-4">
            {reg.event.coverImage ? (
              <img
                src={reg.event.coverImage}
                alt={reg.event.title}
                className="h-32 w-full sm:w-52 rounded-xl border border-line object-cover shrink-0"
              />
            ) : null}
            <div className="space-y-2 text-xs">
              <h3 className="text-lg font-black text-[var(--navy)]">{reg.event.title}</h3>
              <p className="text-muted">
                <strong>Organizer:</strong> {reg.event.organizerName} · <strong>Category:</strong> {reg.event.category}
              </p>
              <p className="flex items-center gap-1.5 text-slate-700">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                {formatWhen(reg.event.startsAt)} – {formatWhen(reg.event.endsAt)}
              </p>
              <p className="flex items-center gap-1.5 text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {reg.event.venue || reg.event.mode}
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Attendee Information */}
          <section className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
            <h2 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">Attendee Information</h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2"><dt className="text-muted">Name</dt><dd className="font-bold">{user.name}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">Email</dt><dd className="font-semibold">{user.email}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">Phone</dt><dd className="font-semibold">{user.phone || "Not provided"}</dd></div>
            </dl>
          </section>

          {/* Booking Information */}
          <section className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
            <h2 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">Booking Information</h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2"><dt className="text-muted">Booking ID</dt><dd className="font-mono font-bold">{reg.id}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">Ticket ID</dt><dd className="font-mono font-bold">{ticketCode}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">Booking Date</dt><dd className="font-semibold">{formatWhen(reg.createdAt)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted">Pass &amp; Quantity</dt><dd className="font-semibold">{reg.ticketType.name} × {reg.quantity}</dd></div>
            </dl>
          </section>

          {/* Payment Information */}
          <section className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
            <h2 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">Payment Information</h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Payment Method</dt>
                <dd className="font-semibold">{reg.amountMinor === 0 ? "Free Event" : reg.paymentOrder?.provider || "RAZORPAY"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Payment / Order ID</dt>
                <dd className="font-mono text-[11px]">
                  {reg.paymentOrder?.providerPaymentId || reg.paymentOrder?.providerOrderId || reg.paymentOrder?.id || "N/A"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Amount</dt>
                <dd className="font-black text-[var(--navy)]">{reg.amountMinor === 0 ? "FREE" : formatPaise(reg.amountMinor)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Payment Status</dt>
                <dd className="font-bold text-emerald-700">{paymentLabel}</dd>
              </div>
            </dl>
          </section>

          {/* Ticket & QR Information */}
          <section className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
            <h2 className="font-bold uppercase tracking-wider text-[var(--primary-button)]">Ticket &amp; Check-in Information</h2>
            <div className="flex items-center justify-between">
              <span className="text-muted">Ticket Status</span>
              <span className="font-bold">{reg.status}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Check-in Status</span>
              {reg.attendance ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Checked In ({formatWhen(reg.attendance.checkedInAt)})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <Clock3 className="h-3.5 w-3.5" /> Not Checked In
                </span>
              )}
            </div>
            {qrDataUrl ? (
              <div className="pt-2 flex flex-col items-center gap-2 rounded-xl border border-line bg-slate-50 p-4">
                <img src={qrDataUrl} alt={`QR ${ticketCode}`} className="h-40 w-40 rounded-xl bg-white p-2 border border-line" />
                <a
                  href={qrDataUrl}
                  download={`${ticketCode}.png`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
                >
                  <Download className="h-3.5 w-3.5" /> Download QR Ticket
                </a>
              </div>
            ) : (
              <p className="text-muted flex items-center gap-1.5 pt-2">
                <ShieldCheck className="h-4 w-4 text-amber-600" /> QR ticket will be generated once registration/payment is confirmed.
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
