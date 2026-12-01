import Link from "next/link";
import { LockKeyhole, Sparkles, ArrowRight } from "lucide-react";
import { EventHostLoginForm } from "@/components/forms/event-host-login-form";

export const metadata = {
  title: "Women Event Login | Fight D Fear",
};

export default function EventHostLoginPage() {
  return (
    <div className="space-y-6">
      {/* Distinct Dark-Navy & Rose Header Composition */}
      <div className="rounded-2xl bg-gradient-to-br from-[var(--navy)] via-[#2D142C] to-[#4A1836] p-5 text-white shadow-sm">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200">
          <Sparkles className="h-3.5 w-3.5 text-[#F43F5E]" />
          Women Events Dashboard
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight !text-white">
          Women Event Login
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-rose-100/90">
          Welcome back, organizer. Sign in to manage your women safety events, attendees, QR check-ins &amp; profile.
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-xs">
        <EventHostLoginForm />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-line bg-slate-50 px-4 py-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <LockKeyhole className="h-3.5 w-3.5 text-[var(--primary-button)]" />
          New organizer?
        </span>
        <Link
          className="inline-flex items-center gap-1 font-bold text-[var(--primary-button)] hover:underline"
          href="/women-events/host/register"
        >
          Go to Women Event Registration <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
