import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  ExternalLink,
  Info,
  Mail,
  MapPin,
  Phone,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  User,
  XCircle,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen, localDateParts } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { buildEventTicketToken, formatTicketCode } from "@/server/services/event-service";
import { EventCancelButton } from "@/components/forms/event-cancel-button";
import { CopyValueButton } from "@/components/women-events/copy-value-button";
import { DigitalEventTicket } from "@/components/women-events/digital-event-ticket";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Booking & Ticket Details | Fight D Fear",
};

function formatEventDateRange(startsAt: Date, endsAt: Date): { dateLabel: string; timeLabel: string } {
  const tz = "Asia/Kolkata";
  const startParts = localDateParts(startsAt);
  const endParts = localDateParts(endsAt);
  const sameDay =
    startParts.year === endParts.year &&
    startParts.month === endParts.month &&
    startParts.day === endParts.day;

  const dateFmt = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: tz,
  });

  const timeFmt = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  });

  const dateLabel = sameDay
    ? dateFmt.format(startsAt)
    : `${dateFmt.format(startsAt)} – ${dateFmt.format(endsAt)}`;

  const timeLabel = `${timeFmt.format(startsAt)} – ${timeFmt.format(endsAt)} IST`;

  return { dateLabel, timeLabel };
}

function getBookingStatusStyle(status: string) {
  switch (status) {
    case "CONFIRMED":
      return {
        label: "Confirmed",
        pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
        Icon: CheckCircle2,
      };
    case "PENDING":
    case "PENDING_PAYMENT":
      return {
        label: status === "PENDING_PAYMENT" ? "Payment Pending" : "Pending",
        pillClass: "border-amber-200 bg-amber-50 text-amber-700",
        Icon: Clock3,
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        pillClass: "border-red-200 bg-red-50 text-red-700",
        Icon: XCircle,
      };
    case "REJECTED":
    case "REFUNDED":
      return {
        label: status === "REFUNDED" ? "Refunded" : "Rejected",
        pillClass: "border-red-200 bg-red-50 text-red-700",
        Icon: ShieldAlert,
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        pillClass: "border-[#E2E8F0] bg-slate-100 text-[#334155]",
        Icon: Ticket,
      };
  }
}

export default async function RegistrationBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser(["MEMBER"]);
  const { id } = await params;

  const [reg, memberProfile] = await Promise.all([
    prisma.eventRegistration.findFirst({
      where: { id, memberId: user.id },
      include: {
        event: { include: { host: { include: { user: { select: { name: true } } } } } },
        ticketType: true,
        attendance: true,
        paymentOrder: true,
      },
    }),
    prisma.memberProfile.findUnique({
      where: { userId: user.id },
      select: { avatarKey: true },
    }),
  ]);

  if (!reg) notFound();

  const ticketCode = formatTicketCode(reg.id);
  const ticketToken = reg.status === "CONFIRMED" ? buildEventTicketToken(reg.id, user.id) : null;
  const qrDataUrl = ticketToken ? await QRCode.toDataURL(ticketToken, { margin: 1, width: 240 }) : null;

  const { dateLabel, timeLabel } = formatEventDateRange(reg.event.startsAt, reg.event.endsAt);
  const venueLabel = reg.event.venue || reg.event.mode;
  const statusMeta = getBookingStatusStyle(reg.status);
  const StatusIcon = statusMeta.Icon;

  const isFreeEvent = reg.amountMinor === 0;
  const paymentRef =
    reg.paymentOrder?.providerPaymentId || reg.paymentOrder?.providerOrderId || reg.paymentOrder?.id || null;
  const paymentStatusLabel = isFreeEvent
    ? "Free Registration"
    : reg.paymentOrder?.status || (reg.status === "CONFIRMED" ? "PAID" : "PENDING");

  const memberAvatarUrl = memberProfile?.avatarKey ? `/api/files/${memberProfile.avatarKey}` : null;
  const canCancel = ["CONFIRMED", "PENDING_PAYMENT"].includes(reg.status);

  const checkInInfo = reg.attendance
    ? {
        label: "Checked In",
        detail: `Verified at entrance on ${formatWhen(reg.attendance.checkedInAt)}`,
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
        Icon: CheckCircle2,
      }
    : reg.status === "CANCELLED"
      ? {
          label: "Cancelled",
          detail: "This ticket has been cancelled and cannot be used for check-in.",
          badgeClass: "border-red-200 bg-red-50 text-red-700",
          Icon: XCircle,
        }
      : reg.status === "REJECTED" || reg.status === "REFUNDED"
        ? {
            label: "Invalid",
            detail: "This pass is no longer valid for event entry.",
            badgeClass: "border-red-200 bg-red-50 text-red-700",
            Icon: ShieldAlert,
          }
        : reg.status === "CONFIRMED"
          ? {
              label: "Not Checked In",
              detail: "Check-in is completed by the event organizer when your QR code is scanned at entry.",
              badgeClass: "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]",
              Icon: Clock3,
            }
          : {
              label: "Pending Confirmation",
              detail: "Check-in becomes available once your registration is confirmed.",
              badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
              Icon: Clock3,
            };

  const CheckInIcon = checkInInfo.Icon;

  return (
    <div className="w-full space-y-6 pb-8 text-[#334155]">
      {/* Page Header */}
      <header className="space-y-3 border-b border-[#E2E8F0] pb-5">
        <Link
          href="/women-events/my-registrations"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D48] hover:text-[#BE123C] hover:underline transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Event Tickets
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
              Booking &amp; Ticket Details
            </h1>
            <p className="text-sm text-[#64748B]">
              Review your event pass, registration summary, and entry QR ticket.
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-[#64748B]">
              <span>
                Ticket <strong className="font-mono font-semibold text-[#0F172A]">{ticketCode}</strong>
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1]">•</span>
              <span className="break-all">
                Booking ID <strong className="font-mono font-medium text-[#334155]">{reg.id}</strong>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${statusMeta.pillClass}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {statusMeta.label}
            </span>
          </div>
        </div>
      </header>

      {/* Main 65% / 35% Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(330px,1fr)] lg:items-start">
        {/* Left Column: Event Summary, Confirmation, Attendee, Booking, Payment, Check-in & Instructions */}
        <div className="min-w-0 space-y-5">
          {/* Booking Confirmation / Status Banner */}
          {reg.status === "CONFIRMED" ? (
            <section
              aria-label="Booking Confirmation"
              className="flex items-start gap-3.5 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 sm:px-5"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#16A34A]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0F172A]">You&apos;re Going!</h2>
                <p className="mt-0.5 text-sm text-[#334155]">
                  Your event registration is confirmed. Your digital ticket is ready.
                </p>
              </div>
            </section>
          ) : reg.status === "PENDING_PAYMENT" || reg.status === "PENDING" ? (
            <section
              aria-label="Booking Status"
              className="flex flex-col gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#D97706]">
                  <Clock3 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#0F172A]">
                    {reg.status === "PENDING_PAYMENT" ? "Payment Pending" : "Registration Pending"}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#334155]">
                    {reg.status === "PENDING_PAYMENT"
                      ? "Complete your payment to confirm your seat and unlock your QR ticket."
                      : "Your registration is awaiting confirmation."}
                  </p>
                </div>
              </div>
              {reg.status === "PENDING_PAYMENT" && reg.paymentOrder?.id ? (
                <Link
                  href={`/payments/checkout?orderId=${reg.paymentOrder.id}`}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white transition hover:bg-[#E11D48]"
                >
                  Complete Payment
                </Link>
              ) : null}
            </section>
          ) : (
            <section
              aria-label="Booking Status"
              className="flex items-start gap-3.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:px-5"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-[#DC2626]">
                <XCircle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#0F172A]">
                  {reg.status === "CANCELLED"
                    ? "Booking Cancelled"
                    : reg.status === "REFUNDED"
                      ? "Booking Refunded"
                      : "Booking Unavailable"}
                </h2>
                <p className="mt-0.5 text-sm text-[#334155]">
                  {reg.status === "CANCELLED"
                    ? "This event registration has been cancelled and the digital ticket is no longer valid for entry."
                    : "This registration is no longer active for event admission."}
                </p>
              </div>
            </section>
          )}

          {/* Event Summary Section */}
          <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
            <div className="flex flex-col sm:flex-row">
              {reg.event.coverImage ? (
                <div className="relative h-44 w-full shrink-0 bg-[#F8FAFC] sm:h-auto sm:w-56 md:w-64">
                  <img
                    src={reg.event.coverImage}
                    alt={reg.event.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-40 w-full shrink-0 flex-col items-center justify-center gap-2 border-b border-[#FECDD3] bg-gradient-to-br from-[#FFF1F2] to-[#FFE4E6] p-5 text-center sm:h-auto sm:w-52 sm:border-b-0 sm:border-r">
                  <Image
                    src="/brand/fight-d-fear-logo.png"
                    alt="Fight D Fear"
                    width={36}
                    height={48}
                    className="object-contain"
                  />
                  <span className="text-[11px] font-bold tracking-wider text-[#E11D48] uppercase">
                    {reg.event.category}
                  </span>
                </div>
              )}

              <div className="flex min-w-0 flex-1 flex-col justify-between p-5 sm:p-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 text-xs font-semibold text-[#E11D48]">
                      {reg.event.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.pillClass}`}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {statusMeta.label}
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-[22px] font-bold leading-snug text-[#0F172A] break-words">
                    {reg.event.title}
                  </h2>

                  <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                    <div className="flex items-start gap-2 text-sm text-[#334155]">
                      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A]">{dateLabel}</p>
                        <p className="text-xs text-[#64748B]">{timeLabel}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 text-sm text-[#334155]">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] break-words">{venueLabel}</p>
                        <p className="text-xs text-[#64748B]">{reg.event.mode} Event</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 text-sm text-[#334155] sm:col-span-2">
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                      <div className="min-w-0">
                        <span className="text-xs text-[#64748B]">Organized by </span>
                        <span className="font-semibold text-[#0F172A]">{reg.event.organizerName}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Attendee & Booking Details Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Attendee Information */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center gap-3 border-b border-[#F1F5F9] pb-3.5">
                {memberAvatarUrl ? (
                  <img
                    src={memberAvatarUrl}
                    alt={user.name}
                    className="h-10 w-10 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]">
                    <User className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#0F172A]">Attendee Information</h2>
                  <p className="text-xs text-[#64748B]">Registered pass holder</p>
                </div>
              </div>

              <dl className="space-y-3.5">
                <div>
                  <dt className="text-xs font-medium text-[#64748B]">Full Name</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#0F172A] break-words">
                    {user.name}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                    <Mail className="h-3.5 w-3.5 text-[#94A3B8]" />
                    Email Address
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#334155] break-all">
                    {user.email}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                    <Phone className="h-3.5 w-3.5 text-[#94A3B8]" />
                    Mobile Number
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#334155]">
                    {user.phone || "Not provided"}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Booking Information */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center gap-3 border-b border-[#F1F5F9] pb-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]">
                  <Ticket className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#0F172A]">Booking Information</h2>
                  <p className="text-xs text-[#64748B]">Pass &amp; reservation details</p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                <div className="col-span-2">
                  <dt className="text-xs font-medium text-[#64748B]">Booking ID</dt>
                  <dd className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 font-mono text-xs font-semibold text-[#0F172A] break-all">
                      {reg.id}
                    </span>
                    <CopyValueButton value={reg.id} label="Booking ID" />
                  </dd>
                </div>

                <div className="col-span-2">
                  <dt className="text-xs font-medium text-[#64748B]">Ticket ID</dt>
                  <dd className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="min-w-0 font-mono text-sm font-bold text-[#0F172A] break-all">
                      {ticketCode}
                    </span>
                    <CopyValueButton value={ticketCode} label="Ticket ID" />
                  </dd>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-medium text-[#64748B]">Booking Date</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#0F172A]">
                    {formatWhen(reg.createdAt)}
                  </dd>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-medium text-[#64748B]">Status</dt>
                  <dd className="mt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${statusMeta.pillClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-[#64748B]">Pass Category</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#0F172A] break-words">
                    {reg.ticketType.name}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-medium text-[#64748B]">Quantity</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                    {reg.quantity} {reg.quantity === 1 ? "Ticket" : "Tickets"}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Payment Summary & Check-In Status */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Compact Order / Payment Summary */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A]">Payment Summary</h2>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    isFreeEvent || paymentStatusLabel === "PAID"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : paymentStatusLabel === "FAILED" || paymentStatusLabel === "REFUNDED"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {isFreeEvent ? "Free Event" : paymentStatusLabel}
                </span>
              </div>

              {isFreeEvent ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#64748B]">
                      {reg.ticketType.name} × {reg.quantity}
                    </span>
                    <span className="font-semibold text-[#0F172A]">Free Event</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                    <span className="text-sm font-semibold text-[#0F172A]">Total Paid</span>
                    <span className="text-base font-bold text-[#0F172A]">₹0.00</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Ticket Price</span>
                    <span className="font-medium text-[#0F172A]">
                      {formatPaise(reg.ticketType.priceMinor)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Quantity</span>
                    <span className="font-medium text-[#0F172A]">× {reg.quantity}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#64748B]">Payment Method</span>
                    <span className="font-medium text-[#0F172A]">
                      {reg.paymentOrder?.provider || "RAZORPAY"}
                    </span>
                  </div>
                  {paymentRef ? (
                    <div className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-[#64748B]">Payment Reference</span>
                      <span className="font-mono text-xs font-medium text-[#334155] text-right break-all">
                        {paymentRef}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                    <span className="font-semibold text-[#0F172A]">Total Amount</span>
                    <span className="text-base font-bold text-[#0F172A]">
                      {formatPaise(reg.amountMinor)}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Ticket Check-In Information */}
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h2 className="text-base font-bold text-[#0F172A]">Ticket Check-In</h2>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B]">Check-in Status</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${checkInInfo.badgeClass}`}
                  >
                    <CheckInIcon className="h-3.5 w-3.5" />
                    {checkInInfo.label}
                  </span>
                </div>

                <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#334155]">
                  {checkInInfo.detail}
                </p>
              </div>
            </section>
          </div>

          {/* Event Information & Entry Instructions */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-[#F43F5E]" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Entry &amp; Event Instructions
              </h2>
            </div>

            {reg.event.safetyInfo ? (
              <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-3.5 text-sm text-[#334155]">
                <p className="text-xs font-semibold text-[#E11D48] mb-1">Organizer Note</p>
                <p className="leading-relaxed whitespace-pre-line">{reg.event.safetyInfo}</p>
              </div>
            ) : null}

            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs sm:text-sm text-[#334155]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F5E]" />
                <span>Keep your digital ticket accessible when arriving at the event.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F5E]" />
                <span>Present the QR code at the event entrance for verification.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F5E]" />
                <span>Follow the organizer&apos;s event-specific entry instructions.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F43F5E]" />
                <span>Keep your ticket QR code private to prevent unauthorized use.</span>
              </li>
            </ul>
          </section>

          {/* Action Buttons */}
          <section
            aria-label="Ticket Actions"
            className="flex flex-wrap items-center gap-3 pt-1"
          >
            {qrDataUrl ? (
              <a
                href={qrDataUrl}
                download={`${ticketCode}.png`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
              >
                <Download className="h-4 w-4" />
                Download QR Ticket
              </a>
            ) : reg.status === "PENDING_PAYMENT" && reg.paymentOrder?.id ? (
              <Link
                href={`/payments/checkout?orderId=${reg.paymentOrder.id}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
              >
                <ReceiptText className="h-4 w-4" />
                Complete Payment
              </Link>
            ) : null}

            <Link
              href={`/women-events/${reg.event.id}`}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
            >
              <ExternalLink className="h-4 w-4 text-[#64748B]" />
              View Event Details
            </Link>

            <Link
              href="/women-events/my-registrations"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155] transition hover:bg-[#F8FAFC]"
            >
              <ArrowLeft className="h-4 w-4 text-[#64748B]" />
              Back to My Event Tickets
            </Link>

            {canCancel ? (
              <EventCancelButton registrationId={reg.id} className="h-11 px-4 text-sm font-semibold" />
            ) : null}
          </section>
        </div>

        {/* Right Column: Sticky Digital Event Ticket (~35% width on desktop) */}
        <div className="lg:sticky lg:top-24">
          <DigitalEventTicket
            eventTitle={reg.event.title}
            eventDateLabel={dateLabel}
            eventTimeLabel={timeLabel}
            venueLabel={venueLabel}
            organizerName={reg.event.organizerName}
            attendeeName={user.name}
            ticketTypeName={reg.ticketType.name}
            quantity={reg.quantity}
            ticketCode={ticketCode}
            status={reg.status}
            qrDataUrl={qrDataUrl}
            checkedInAt={reg.attendance?.checkedInAt ?? null}
          />
        </div>
      </div>
    </div>
  );
}
