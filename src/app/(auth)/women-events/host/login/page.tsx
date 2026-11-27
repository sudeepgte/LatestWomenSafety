import Link from "next/link";
import { AuthForm } from "@/components/forms/auth-form";

export const metadata = {
  title: "Event Host Login | Fight D Fear",
};

export default function EventHostLoginPage() {
  return (
    <>
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
        WOMEN EVENTS & EXPERIENCES
      </div>
      <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">Create Experiences That Empower.</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Sign in to your event management console. Verified organizers manage community gatherings, ticket categories, attendee rosters, and digital QR check-ins.
      </p>
      <div className="mt-6">
        <AuthForm mode="login" next="/women-events/organizer/dashboard" />
      </div>
      <p className="mt-6 text-xs text-muted">
        New event organizer?{" "}
        <Link className="font-bold text-[var(--primary-button)] hover:underline" href="/women-events/host/register">
          Register as an Event Host →
        </Link>
      </p>
    </>
  );
}
