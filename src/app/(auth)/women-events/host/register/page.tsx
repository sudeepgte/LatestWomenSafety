import Link from "next/link";
import { CalendarHeart, CheckCircle2, QrCode, ShieldCheck } from "lucide-react";
import { EventHostRegisterForm } from "@/components/forms/event-host-register-form";

export const metadata = {
  title: "Women Event Registration | Fight D Fear",
};

export default function EventHostRegisterPage() {
  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
          <CalendarHeart className="h-3.5 w-3.5" />
          Women Event Registration
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-black text-[var(--navy)] tracking-tight">
          Register for Women Events
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          For NGOs, Corporate Partners, Self-Defense Academies &amp; Event Organizers. Create your organizer account to publish safety events &amp; community workshops.
        </p>
      </div>

      {/* Distinct Registration Visual Feature Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-2xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-3.5">
        <div className="flex items-start gap-2.5 rounded-xl bg-white p-2.5 shadow-2xs">
          <ShieldCheck className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--navy)]">Verified Organizers</p>
            <p className="text-[11px] text-muted">One-time profile approval</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl bg-white p-2.5 shadow-2xs">
          <CheckCircle2 className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--navy)]">Direct Publishing</p>
            <p className="text-[11px] text-muted">Launch free &amp; paid events</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl bg-white p-2.5 shadow-2xs">
          <QrCode className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[var(--navy)]">QR Check-In</p>
            <p className="text-[11px] text-muted">Instant attendee scanning</p>
          </div>
        </div>
      </div>

      <EventHostRegisterForm />

      <p className="text-xs text-muted border-t border-line pt-4">
        Already registered?{" "}
        <Link className="font-bold text-[var(--primary-button)] hover:underline" href="/women-events/host/login">
          Sign in to Women Event Login
        </Link>
      </p>
    </div>
  );
}
