import Image from "next/image";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  User,
  XCircle,
} from "lucide-react";
import { formatWhen } from "@/lib/time";

export interface DigitalEventTicketProps {
  eventTitle: string;
  eventDateLabel: string;
  eventTimeLabel: string;
  venueLabel: string;
  organizerName: string;
  attendeeName: string;
  ticketTypeName: string;
  quantity: number;
  ticketCode: string;
  status: string;
  qrDataUrl: string | null;
  checkedInAt: Date | null;
}

function getTicketStatusMeta(status: string) {
  switch (status) {
    case "CONFIRMED":
      return {
        label: "Confirmed",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Icon: CheckCircle2,
      };
    case "PENDING":
    case "PENDING_PAYMENT":
      return {
        label: status === "PENDING_PAYMENT" ? "Payment Pending" : "Pending",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        Icon: Clock3,
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        badgeClass: "bg-red-50 text-red-700 border-red-200",
        Icon: XCircle,
      };
    case "REJECTED":
    case "REFUNDED":
      return {
        label: status === "REFUNDED" ? "Refunded" : "Invalid",
        badgeClass: "bg-red-50 text-red-700 border-red-200",
        Icon: ShieldAlert,
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        badgeClass: "bg-slate-100 text-[#334155] border-[#E2E8F0]",
        Icon: Ticket,
      };
  }
}

export function DigitalEventTicket({
  eventTitle,
  eventDateLabel,
  eventTimeLabel,
  venueLabel,
  organizerName,
  attendeeName,
  ticketTypeName,
  quantity,
  ticketCode,
  status,
  qrDataUrl,
  checkedInAt,
}: DigitalEventTicketProps) {
  const statusMeta = getTicketStatusMeta(status);
  const StatusIcon = statusMeta.Icon;

  return (
    <aside
      aria-label="Digital Event Ticket"
      className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.08)]"
    >
      {/* Top Rose Brand Accent Strip */}
      <div className="h-1.5 w-full bg-[#F43F5E]" />

      {/* Ticket Header */}
      <div className="border-b border-[#F1F5F9] bg-[#FFF1F2]/60 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FECDD3] bg-white p-1.5">
              <Image
                src="/brand/fight-d-fear-logo.png"
                alt="Fight D Fear"
                width={22}
                height={30}
                className="object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-tight text-[#0F172A] truncate">
                Fight D Fear
              </p>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#E11D48] uppercase">
                Digital Event Ticket
              </p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMeta.badgeClass}`}
          >
            <StatusIcon className="h-3 w-3" />
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Event Details */}
      <div className="px-5 pt-4 pb-3 space-y-3">
        <div>
          <p className="text-[11px] font-medium text-[#64748B]">Event</p>
          <h3 className="mt-0.5 text-base font-bold leading-snug text-[#0F172A] break-words">
            {eventTitle}
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B]">
            By <span className="font-semibold text-[#334155]">{organizerName}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
            <div className="min-w-0">
              <span className="font-semibold text-[#0F172A]">{eventDateLabel}</span>
              <span className="block text-[11px] text-[#64748B]">{eventTimeLabel}</span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
            <span className="font-medium text-[#334155] break-words">{venueLabel}</span>
          </div>
        </div>

        {/* Ticket Holder */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 pt-1">
          <div className="col-span-2">
            <p className="text-[11px] font-medium text-[#64748B]">Ticket Holder</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] break-words">
              <User className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
              <span>{attendeeName}</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Pass Category</p>
            <p className="mt-0.5 text-xs font-semibold text-[#0F172A] break-words">
              {ticketTypeName}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#64748B]">Tickets</p>
            <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
              {quantity} {quantity === 1 ? "Pass" : "Passes"}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-[11px] font-medium text-[#64748B]">Ticket Reference</p>
            <p className="mt-0.5 font-mono text-xs font-bold tracking-wide text-[#0F172A]">
              {ticketCode}
            </p>
          </div>
        </div>
      </div>

      {/* Perforated Ticket Separator */}
      <div className="relative my-1 flex items-center py-2">
        <span
          aria-hidden="true"
          className="absolute -left-3.5 h-7 w-7 rounded-full border border-[#E2E8F0] bg-[#F8FAFC]"
        />
        <div className="w-full border-t-2 border-dashed border-[#E2E8F0]" />
        <span
          aria-hidden="true"
          className="absolute -right-3.5 h-7 w-7 rounded-full border border-[#E2E8F0] bg-[#F8FAFC]"
        />
      </div>

      {/* QR Code Section */}
      <div className="px-5 pt-2 pb-5">
        {qrDataUrl ? (
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
              <img
                src={qrDataUrl}
                alt={`QR Ticket ${ticketCode}`}
                className="block h-44 w-44 sm:h-48 sm:w-48 select-none"
              />
            </div>

            <p className="mt-3 text-xs font-semibold text-[#0F172A]">
              Present this QR code at the event entrance.
            </p>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 font-mono text-[11px] font-bold text-[#0F172A]">
                {ticketCode}
              </span>

              {checkedInAt ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Checked In
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
                  <Clock3 className="h-3 w-3" />
                  Not Checked In
                </span>
              )}
            </div>

            {checkedInAt ? (
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Checked in on {formatWhen(checkedInAt)}
              </p>
            ) : null}

            {/* Ticket Footer Action */}
            <div className="mt-4 w-full">
              <a
                href={qrDataUrl}
                download={`${ticketCode}.png`}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E11D48]"
              >
                <Download className="h-4 w-4" />
                Download QR Ticket
              </a>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center space-y-2">
            {status === "CANCELLED" ? (
              <>
                <XCircle className="mx-auto h-8 w-8 text-[#DC2626]" />
                <p className="text-xs font-semibold text-[#0F172A]">Ticket Cancelled</p>
                <p className="text-xs text-[#64748B]">
                  This booking was cancelled, so the QR pass is no longer active.
                </p>
              </>
            ) : status === "REJECTED" || status === "REFUNDED" ? (
              <>
                <ShieldAlert className="mx-auto h-8 w-8 text-[#DC2626]" />
                <p className="text-xs font-semibold text-[#0F172A]">Ticket Unavailable</p>
                <p className="text-xs text-[#64748B]">
                  This registration is not valid for event entry.
                </p>
              </>
            ) : (
              <>
                <ShieldCheck className="mx-auto h-8 w-8 text-[#D97706]" />
                <p className="text-xs font-semibold text-[#0F172A]">QR Ticket Pending</p>
                <p className="text-xs text-[#64748B]">
                  Your QR ticket will be generated once registration and payment are confirmed.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
